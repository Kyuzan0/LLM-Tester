package main

import (
	"bufio"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"strings"
	"time"

	"github.com/wailsapp/wails/v2/pkg/runtime"
)

// --- Streaming LLM (Compare Models) ---

// StreamChunk adalah payload yang dipancarkan ke frontend untuk tiap potongan
// token maupun sinyal akhir/error.
type StreamChunk struct {
	PanelID      string   `json:"panel_id"`
	Text         string   `json:"text,omitempty"`          // potongan token
	Done         bool     `json:"done"`                    // true saat streaming selesai
	Error        string   `json:"error,omitempty"`         // pesan error bila ada
	Status       string   `json:"status,omitempty"`        // SUCCESS | ERROR | HTTP_xxx | CANCELED
	FinishReason string   `json:"finish_reason,omitempty"` // stop | length | ... dari provider
	PromptTs     int      `json:"prompt_tokens,omitempty"`
	CompTs       int      `json:"completion_tokens,omitempty"`
	TotalTs      int      `json:"total_tokens,omitempty"`
	Notes        []string `json:"notes,omitempty"` // parameter yang disesuaikan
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
	customHeaders := a.providerCustomHeaders(p.Provider) // butuh ID, bukan nama tampilan
	name := a.providerDisplayName(p.Provider)
	log.Printf("[CompareStream] %s -> %s (model=%s)", name, p.URL, p.Model)

	x, err := a.postChat(ctx, streamHTTPClient, p, name, isAnthropic, true, customHeaders)
	statusCode := 0
	// finish mencatat hasil akhir ke log & riwayat lalu memberi tahu frontend,
	// agar setiap jalur keluar selalu melakukan ketiganya.
	finish := func(final StreamChunk, respBody string) {
		latency := int(time.Since(x.start).Milliseconds())
		final.PanelID, final.Done, final.Notes = p.PanelID, true, x.notes
		final.TotalTs = final.PromptTs + final.CompTs
		if x.headers != "" { // ada request yang benar-benar dikirim
			a.insertHttpLog(name, p.Model, "POST", p.URL, statusCode, latency, x.headers, string(x.body), respBody)
			a.logHistory(name, p.Model, final.PromptTs, final.CompTs, final.TotalTs, latency, final.Status, final.Error)
		}
		emit(final)
	}
	canceled := StreamChunk{Status: "CANCELED", Error: "Streaming dibatalkan sebelum selesai"}
	if err != nil {
		if ctx.Err() != nil {
			finish(canceled, err.Error())
			return
		}
		msg := "Request stream gagal: " + err.Error()
		finish(StreamChunk{Status: "ERROR", Error: msg}, msg)
		return
	}
	resp := x.resp
	defer resp.Body.Close()
	statusCode = resp.StatusCode

	if resp.StatusCode >= 400 {
		body, _ := io.ReadAll(resp.Body)
		finish(StreamChunk{Status: fmt.Sprintf("HTTP_%d", resp.StatusCode), Error: fmt.Sprintf("HTTP Error %d: %s", resp.StatusCode, string(body))}, string(body))
		return
	}
	// Tanda hidup: server sudah menjawab walau token pertama bisa lama
	// (model penalaran), supaya frontend tidak menganggapnya macet.
	emit(StreamChunk{PanelID: p.PanelID})

	scanner := bufio.NewScanner(resp.Body)
	scanner.Buffer(make([]byte, 0, 64*1024), 1024*1024)

	promptTs, compTs := 0, 0
	finishReason := ""
	providerErr := "" // error yang dikirim provider di dalam stream
	sawEvent := false // ada event data berbentuk JSON yang dikenali
	var fullText strings.Builder
	var reasoningText strings.Builder // delta.reasoning_content (model penalaran)
	var rawLog strings.Builder        // cuplikan baris mentah untuk diagnosa log
	appendRaw := func(s string) {
		// Setelah ada teks, cuplikan cukup 64KB; sebelum itu simpan lebih banyak
		// karena bisa jadi ini satu respons JSON utuh.
		if limit := 64 * 1024; (fullText.Len() > 0 && rawLog.Len() >= limit) || rawLog.Len() >= 128*limit {
			return
		}
		rawLog.WriteString(s)
		rawLog.WriteString("\n")
	}

scan:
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
			// [DONE] tanda OpenAI selesai; jangan menunggu server menutup koneksi.
			sawEvent = true
			break scan
		case "data":
			data := []byte(line.payload)
			if line.payload == "[DONE]" { // varian tanpa spasi: "data:[DONE]"
				sawEvent = true
				break scan
			}
			var event map[string]interface{}
			if json.Unmarshal(data, &event) == nil {
				if _, whole := event["choices"].([]interface{}); whole || event["type"] != nil {
					sawEvent = true
				}
				if providerErr = streamError(event); providerErr != "" {
					break scan
				}
			}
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
							if d, ok := obj["delta"].(map[string]interface{}); ok {
								if r, ok := d["stop_reason"].(string); ok && r != "" {
									finishReason = normalizeFinishReason(r)
								}
							}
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

	// Isi log respons: teks utuh > reasoning > cuplikan raw (diagnostik),
	// sehingga kegagalan parsing tidak lagi tampak sebagai "(empty)".
	respBody := func() string {
		if fullText.Len() > 0 {
			return fullText.String()
		}
		if reasoningText.Len() > 0 {
			return reasoningText.String()
		}
		return rawLog.String()
	}

	if ctx.Err() != nil {
		canceled.PromptTs, canceled.CompTs = promptTs, compTs
		finish(canceled, respBody())
		return
	}
	if providerErr != "" {
		finish(StreamChunk{Status: "ERROR", Error: "Error dari provider: " + providerErr, PromptTs: promptTs, CompTs: compTs}, rawLog.String())
		return
	}
	if err := scanner.Err(); err != nil {
		msg := "Stream terputus: " + err.Error()
		finish(StreamChunk{Status: "ERROR", Error: msg, PromptTs: promptTs, CompTs: compTs}, msg+"\n"+respBody())
		return
	}
	if fullText.Len() == 0 {
		// Sebagian server mengabaikan stream:true dan membalas satu JSON utuh.
		if full := parseFullResponse([]byte(rawLog.String()), isAnthropic); full.ok {
			if full.err != "" {
				finish(StreamChunk{Status: "ERROR", Error: "Error dari provider: " + full.err}, rawLog.String())
				return
			}
			sawEvent = true
			if full.text != "" {
				fullText.WriteString(full.text)
				emit(StreamChunk{PanelID: p.PanelID, Text: full.text})
			}
			if full.finishReason != "" {
				finishReason = full.finishReason
			}
			promptTs, compTs = max(promptTs, full.prompt), max(compTs, full.completion)
		}
	}
	if !sawEvent {
		finish(StreamChunk{Status: "ERROR", Error: "Respons server bukan stream chat yang dikenali (lihat HTTP Logs)"}, rawLog.String())
		return
	}

	finish(StreamChunk{Status: "SUCCESS", FinishReason: finishReason, PromptTs: promptTs, CompTs: compTs}, respBody())
}

// CompareStream adalah method binding Wails yang memancarkan stream via
// Wails Events (`compare:<panelID>`). Dipanggil fire-and-forget.
func (a *App) CompareStream(panelID string, provider string, url string, token string, model string, systemPrompt string, messagesJSON string, temp float64, maxTokens int, topP float64, toolsJSON string, stopSequences string) {
	p := streamParams{
		PanelID: panelID, Provider: provider, URL: url, Token: token, Model: model,
		SystemPrompt: systemPrompt, MessagesJSON: messagesJSON, Temp: temp,
		MaxTokens: maxTokens, TopP: topP, ToolsJSON: toolsJSON, StopSequences: stopSequences,
	}
	parent := a.ctx
	if parent == nil {
		parent = context.Background()
	}
	ctx, cancel := context.WithCancel(parent)
	a.streamMu.Lock()
	if a.streams == nil {
		a.streams = map[string]context.CancelFunc{}
	}
	a.streams[panelID] = cancel
	a.streamMu.Unlock()

	go func() {
		defer func() {
			a.streamMu.Lock()
			delete(a.streams, panelID)
			a.streamMu.Unlock()
			cancel()
		}()
		a.streamCompletion(ctx, p, func(chunk StreamChunk) {
			runtime.EventsEmit(a.ctx, compareName(panelID), chunk)
		})
	}()
}

// CancelStream membatalkan stream Compare yang sedang berjalan. panelID harus
// unik per pengiriman agar potongan stream lama tidak masuk ke giliran baru.
func (a *App) CancelStream(panelID string) bool {
	a.streamMu.Lock()
	defer a.streamMu.Unlock()
	cancel, ok := a.streams[panelID]
	if ok {
		cancel()
	}
	return ok
}
