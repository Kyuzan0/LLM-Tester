package main

import (
	"bufio"
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"strings"
	"time"

	"github.com/wailsapp/wails/v2/pkg/runtime"
)

// --- Streaming LLM (Compare Models) ---

// StreamChunk adalah payload yang dipancarkan ke frontend untuk tiap potongan
// token maupun sinyal akhir/error.
type StreamChunk struct {
	PanelID      string `json:"panel_id"`
	Text         string `json:"text,omitempty"`         // potongan token
	Done         bool   `json:"done"`                   // true saat streaming selesai
	Error        string `json:"error,omitempty"`        // pesan error bila ada
	Status       string `json:"status,omitempty"`       // SUCCESS | ERROR | HTTP_xxx | CANCELED
	FinishReason string `json:"finish_reason,omitempty"` // stop | length | ... dari provider
	PromptTs     int    `json:"prompt_tokens,omitempty"`
	CompTs       int    `json:"completion_tokens,omitempty"`
	TotalTs      int    `json:"total_tokens,omitempty"`
}

// sseLine mewakili satu baris event-stream yang sudah diurai.
// - kind: "data" | "event" | "comment" | "empty" | "done"
// - payload: teks setelah "data:" (berupa JSON) atau nama event.
type sseLine struct {
	kind    string
	payload string
}

// parseSSELine mengurai satu baris mentah dari aliran SSE.
// Murni & tanpa I/O agar mudah di-unit-test.
func parseSSELine(raw string) sseLine {
	trimmed := strings.TrimRight(strings.TrimSpace(raw), "\r")
	switch {
	case trimmed == "":
		return sseLine{kind: "empty"}
	case trimmed == "data: [DONE]":
		return sseLine{kind: "done"}
	case strings.HasPrefix(trimmed, ":"):
		return sseLine{kind: "comment"}
	case strings.HasPrefix(trimmed, "event:"):
		return sseLine{kind: "event", payload: strings.TrimSpace(strings.TrimPrefix(trimmed, "event:"))}
	case strings.HasPrefix(trimmed, "data:"):
		return sseLine{kind: "data", payload: strings.TrimSpace(strings.TrimPrefix(trimmed, "data:"))}
	default:
		return sseLine{kind: "comment"}
	}
}

// extractStreamToken menarik potongan teks dari satu object JSON event data
// sesuai bentuk response (OpenAI-compatible vs Anthropic).
// Argumen `isAnthropic` menentukan skema yang dipakai.
func extractStreamToken(data []byte, isAnthropic bool) (token string) {
	if len(data) == 0 {
		return ""
	}
	var obj map[string]interface{}
	if err := json.Unmarshal(data, &obj); err != nil {
		return ""
	}

	if isAnthropic {
		if delta, ok := obj["delta"].(map[string]interface{}); ok {
			if dt, ok := delta["type"].(string); ok && dt == "text_delta" {
				if t, ok := delta["text"].(string); ok {
					return t
				}
			}
		}
		return ""
	}

	// OpenAI-compatible
	if choices, ok := obj["choices"].([]interface{}); ok && len(choices) > 0 {
		if first, ok := choices[0].(map[string]interface{}); ok {
			if delta, ok := first["delta"].(map[string]interface{}); ok {
				if t, ok := delta["content"].(string); ok {
					return t
				}
			}
			if t, ok := first["text"].(string); ok {
				return t
			}
		}
	}
	return ""
}

// streamParams menampung seluruh argumen request streaming, identik dengan
// parameter SendRequest ditambah identitas panel.
type streamParams struct {
	PanelID       string
	Provider      string
	URL           string
	Token         string
	Model         string
	SystemPrompt  string
	MessagesJSON  string
	Temp          float64
	MaxTokens     int
	TopP          float64
	ToolsJSON     string
	StopSequences string
}

// buildStreamBody menyusun JSON request (dengan stream:true) sesuai format
// provider (Anthropic vs OpenAI-compatible). Mirip SendRequest tetapi memaksa
// streaming aktif dan menambah identitas panel.
func (a *App) buildStreamBody(p streamParams) ([]byte, bool, error) {
	actualFormat := a.resolveProviderFormat(p.Provider)

	var rawTools json.RawMessage
	if p.ToolsJSON != "" {
		rawTools = json.RawMessage(p.ToolsJSON)
	}

	var inputMessages []Message
	if p.MessagesJSON != "" {
		if err := json.Unmarshal([]byte(p.MessagesJSON), &inputMessages); err != nil {
			return nil, actualFormat == "anthropic", fmt.Errorf("Gagal memparsing messages JSON: %v", err)
		}
	}

	stopSeqs := splitStopSequences(p.StopSequences)

	if actualFormat == "anthropic" {
		type AnthropicMessage struct {
			Role    string      `json:"role"`
			Content interface{} `json:"content"`
		}
		type AnthropicRequest struct {
			Model         string             `json:"model"`
			System        string             `json:"system,omitempty"`
			Messages      []AnthropicMessage `json:"messages"`
			Temperature   float64            `json:"temperature"`
			MaxTokens     int                `json:"max_tokens"`
			TopP          float64            `json:"top_p"`
			Stream        bool               `json:"stream"`
			Tools         json.RawMessage    `json:"tools,omitempty"`
			StopSequences []string           `json:"stop_sequences,omitempty"`
		}
		var anthropicMessages []AnthropicMessage
		for _, msg := range inputMessages {
			if msg.Role == "user" {
				anthropicMessages = append(anthropicMessages, AnthropicMessage{Role: "user", Content: msg.Content})
			} else if msg.Role == "assistant" {
				anthropicMessages = append(anthropicMessages, AnthropicMessage{Role: "assistant", Content: msg.Content})
			} else if msg.Role == "tool" {
				toolResult := map[string]interface{}{
					"type":        "tool_result",
					"tool_use_id": msg.ToolCallID,
					"content":     msg.Content,
				}
				anthropicMessages = append(anthropicMessages, AnthropicMessage{Role: "user", Content: []interface{}{toolResult}})
			}
		}

		toolsPayload := rawTools
		if len(rawTools) > 0 {
			if converted, ok := convertToolsToAnthropic(rawTools); ok {
				toolsPayload = converted
			}
		}

		reqBody := AnthropicRequest{
			Model:         p.Model,
			System:        p.SystemPrompt,
			Messages:      anthropicMessages,
			Temperature:   p.Temp,
			MaxTokens:     p.MaxTokens,
			TopP:          p.TopP,
			Stream:        true,
			Tools:         toolsPayload,
			StopSequences: stopSeqs,
		}
		data, err := json.Marshal(reqBody)
		return data, true, err
	}

	// OpenAI / Google / Custom (OpenAI-compatible)
	type Request struct {
		Model       string          `json:"model"`
		Messages    []Message       `json:"messages"`
		Temperature float64         `json:"temperature"`
		MaxTokens   int             `json:"max_tokens"`
		TopP        float64         `json:"top_p"`
		Stream      bool            `json:"stream"`
		Tools       json.RawMessage `json:"tools,omitempty"`
		Stop        []string        `json:"stop,omitempty"`
	}
	var finalMessages []Message
	if p.SystemPrompt != "" {
		finalMessages = append(finalMessages, Message{Role: "system", Content: p.SystemPrompt})
	}
	finalMessages = append(finalMessages, inputMessages...)
	reqBody := Request{
		Model:       p.Model,
		Messages:    finalMessages,
		Temperature: p.Temp,
		MaxTokens:   p.MaxTokens,
		TopP:        p.TopP,
		Stream:      true,
		Tools:       rawTools,
		Stop:        stopSeqs,
	}
	data, err := json.Marshal(reqBody)
	return data, false, err
}

// splitStopSequences memecah string stop sequences yang dipisahkan koma.
func splitStopSequences(stop string) []string {
	var out []string
	for _, s := range strings.Split(stop, ",") {
		s = strings.TrimSpace(s)
		if s != "" {
			out = append(out, s)
		}
	}
	return out
}

// compareName menghasilkan nama event Wails untuk sebuah panel.
func compareName(panelID string) string {
	return "compare:" + panelID
}

// streamCompletion menjalankan satu request streaming ke provider lalu
// memanggil `emit` untuk tiap potongan token dan untuk sinyal akhir.
// Fungsi ini murni (tidak bergantung sink) sehingga bisa dipakai oleh
// Wails Events maupun SSE harness.
func (a *App) streamCompletion(ctx context.Context, p streamParams, emit func(chunk StreamChunk)) {
	isAnthropic := a.resolveProviderFormat(p.Provider) == "anthropic"

	if strings.HasPrefix(p.Provider, "custom_prov_") && a.db != nil {
		var name string
		err := a.db.QueryRow(`SELECT name FROM providers WHERE id = ?`, strings.TrimPrefix(p.Provider, "custom_")).Scan(&name)
		if err == nil && name != "" {
			p.Provider = name
		}
	}

	token := strings.TrimSpace(strings.TrimPrefix(strings.TrimSpace(p.Token), "Bearer "))
	token = strings.TrimSpace(strings.TrimPrefix(token, "bearer "))

	jsonData, _, err := a.buildStreamBody(p)
	if err != nil {
		emit(StreamChunk{PanelID: p.PanelID, Done: true, Error: err.Error(), Status: "ERROR"})
		return
	}

	log.Printf("[CompareStream] %s -> %s (model=%s)", p.Provider, p.URL, p.Model)

	req, err := http.NewRequestWithContext(ctx, "POST", p.URL, bytes.NewBuffer(jsonData))
	if err != nil {
		emit(StreamChunk{PanelID: p.PanelID, Done: true, Error: "Gagal membuat request: " + err.Error(), Status: "ERROR"})
		return
	}
	req.Header.Set("Content-Type", "application/json")

	hdrs := "Content-Type: application/json\n"
	if isAnthropic {
		req.Header.Set("x-api-key", token)
		req.Header.Set("anthropic-version", "2023-06-01")
		hdrs += "x-api-key: " + maskToken(token) + "\nanthropic-version: 2023-06-01"
	} else if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
		hdrs += "Authorization: Bearer " + maskToken(token)
	} else {
		hdrs += "Authorization: (none)"
	}
	hdrs += applyCustomHeaders(req, a.providerCustomHeaders(p.Provider))

	start := time.Now()
	resp, err := streamHTTPClient.Do(req)
	latency := int(time.Since(start).Milliseconds())
	if err != nil {
		msg := "Request stream gagal: " + err.Error()
		a.insertHttpLog(p.Provider, p.Model, "POST", p.URL, 0, latency, hdrs, string(jsonData), msg)
		a.logHistory(p.Provider, p.Model, 0, 0, 0, latency, "ERROR", msg)
		emit(StreamChunk{PanelID: p.PanelID, Done: true, Error: msg, Status: "ERROR"})
		return
	}
	defer resp.Body.Close()

	if resp.StatusCode >= 400 {
		body, _ := io.ReadAll(resp.Body)
		a.insertHttpLog(p.Provider, p.Model, "POST", p.URL, resp.StatusCode, latency, hdrs, string(jsonData), string(body))
		a.logHistory(p.Provider, p.Model, 0, 0, 0, latency, fmt.Sprintf("HTTP_%d", resp.StatusCode), string(body))
		emit(StreamChunk{PanelID: p.PanelID, Done: true, Error: fmt.Sprintf("HTTP Error %d: %s", resp.StatusCode, string(body)), Status: fmt.Sprintf("HTTP_%d", resp.StatusCode)})
		return
	}

	scanner := bufio.NewScanner(resp.Body)
	scanner.Buffer(make([]byte, 0, 64*1024), 1024*1024)

	promptTs, compTs := 0, 0
	finishReason := ""
	var fullText strings.Builder
	var reasoningText strings.Builder // delta.reasoning_content (model penalaran)
	var rawLog strings.Builder        // cuplikan baris mentah untuk diagnosa log
	appendRaw := func(s string) {
		if rawLog.Len() >= 64*1024 {
			return
		}
		rawLog.WriteString(s)
		rawLog.WriteString("\n")
	}

	for scanner.Scan() {
		if ctx.Err() != nil {
			break
		}
		rawLine := scanner.Text()
		appendRaw(rawLine)
		line := parseSSELine(rawLine)
		if line.kind == "comment" && strings.HasPrefix(strings.TrimSpace(rawLine), "{") {
			// Beberapa proxy membalas satu objek JSON biasa meski stream:true;
			// tanpa ini seluruh isi respons hilang diam-diam dari log & UI.
			line.kind = "data"
			line.payload = strings.TrimSpace(rawLine)
		}
		switch line.kind {
		case "empty", "comment", "event":
			// event: baris kategorinya dipakai Anthropic; dilewati karena data JSON
			// sudah mengandung tipe yang dibutuhkan parsers.
		case "done":
			// [DONE] tanda OpenAI selesai
			continue
		case "data":
			data := []byte(line.payload)
			if isAnthropic {
				// Kumpulkan usage dari message_start / message_delta
				var obj map[string]interface{}
				if err := json.Unmarshal(data, &obj); err == nil {
					if t, ok := obj["type"].(string); ok {
						switch t {
						case "message_start":
							if m, ok := obj["message"].(map[string]interface{}); ok {
								if u, ok := m["usage"].(map[string]interface{}); ok {
									if v, ok := u["input_tokens"].(float64); ok {
										promptTs = int(v)
									}
								}
							}
						case "message_delta":
							if u, ok := obj["usage"].(map[string]interface{}); ok {
								if v, ok := u["output_tokens"].(float64); ok {
									compTs = int(v)
								}
							}
						}
					}
				}
			} else {
				// OpenAI: kumpulkan usage di chunks akhir (bila disediakan role & usage)
				var obj map[string]interface{}
				if err := json.Unmarshal(data, &obj); err == nil {
					if u, ok := obj["usage"].(map[string]interface{}); ok {
						if v, ok := u["prompt_tokens"].(float64); ok {
							promptTs = int(v)
						}
						if v, ok := u["completion_tokens"].(float64); ok {
							compTs = int(v)
						}
					}
					// Model penalaran kerap mengirim delta.reasoning_content tanpa
					// delta.content; simpan terpisah sebagai fallback isi log.
					if choices, ok := obj["choices"].([]interface{}); ok && len(choices) > 0 {
						if first, ok := choices[0].(map[string]interface{}); ok {
							// finish_reason chunk terakhir (mis. "length" = terpotong
							// batas output) diteruskan ke frontend untuk peringatan.
							if fr, ok := first["finish_reason"].(string); ok && fr != "" {
								finishReason = fr
							}
							if delta, ok := first["delta"].(map[string]interface{}); ok {
								if rc, ok := delta["reasoning_content"].(string); ok && rc != "" {
									reasoningText.WriteString(rc)
								}
							}
						}
					}
				}
			}
			if tok := extractStreamToken(data, isAnthropic); tok != "" {
				fullText.WriteString(tok)
				emit(StreamChunk{PanelID: p.PanelID, Text: tok})
			}
		}
	}

	if err := scanner.Err(); err != nil {
		msg := "Stream terputus: " + err.Error()
		a.insertHttpLog(p.Provider, p.Model, "POST", p.URL, resp.StatusCode, latency, hdrs, string(jsonData), msg)
		emit(StreamChunk{PanelID: p.PanelID, Done: true, Error: msg, Status: "ERROR"})
		return
	}

	// Isi log respons: teks utuh > reasoning > cuplikan raw (diagnostik),
	// sehingga kegagalan parsing tidak lagi tampak sebagai "(empty)".
	respBody := fullText.String()
	if respBody == "" {
		respBody = reasoningText.String()
	}
	if respBody == "" {
		respBody = rawLog.String()
	}

	finalLatency := int(time.Since(start).Milliseconds())
	if ctx.Err() != nil {
		msg := "Streaming dibatalkan sebelum selesai"
		a.insertHttpLog(p.Provider, p.Model, "POST", p.URL, resp.StatusCode, finalLatency, hdrs, string(jsonData), respBody)
		a.logHistory(p.Provider, p.Model, promptTs, compTs, promptTs+compTs, finalLatency, "CANCELED", msg)
		emit(StreamChunk{PanelID: p.PanelID, Done: true, Error: msg, Status: "CANCELED"})
		return
	}

	a.insertHttpLog(p.Provider, p.Model, "POST", p.URL, resp.StatusCode, finalLatency, hdrs, string(jsonData), respBody)
	a.logHistory(p.Provider, p.Model, promptTs, compTs, promptTs+compTs, finalLatency, "SUCCESS", "")
	emit(StreamChunk{
		PanelID: p.PanelID, Done: true, Status: "SUCCESS", FinishReason: finishReason,
		PromptTs: promptTs, CompTs: compTs, TotalTs: promptTs + compTs,
	})
}

// CompareStream adalah method binding Wails yang memancarkan stream via
// Wails Events (`compare:<panelID>`). Dipanggil fire-and-forget.
func (a *App) CompareStream(panelID string, provider string, url string, token string, model string, systemPrompt string, messagesJSON string, temp float64, maxTokens int, topP float64, toolsJSON string, stopSequences string) {
	p := streamParams{
		PanelID: panelID, Provider: provider, URL: url, Token: token, Model: model,
		SystemPrompt: systemPrompt, MessagesJSON: messagesJSON, Temp: temp,
		MaxTokens: maxTokens, TopP: topP, ToolsJSON: toolsJSON, StopSequences: stopSequences,
	}
	ctx := a.ctx
	if ctx == nil {
		ctx = context.Background()
	}
	go func() {
		a.streamCompletion(ctx, p, func(chunk StreamChunk) {
			runtime.EventsEmit(a.ctx, compareName(panelID), chunk)
		})
	}()
}
