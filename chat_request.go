package main

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"
)

// --- Penyusunan & pengiriman request chat (dipakai Tester dan Compare) ---

// paramTweaks mencatat parameter yang ditolak suatu model. Diisi dari pesan
// error provider, bukan dari daftar nama model yang cepat usang.
type paramTweaks struct {
	NoTemperature          bool
	NoTopP                 bool
	UseMaxCompletionTokens bool
	NoStreamOptions        bool
}

func tweakKey(p streamParams) string { return p.URL + "|" + p.Model }

func (a *App) tweaksFor(p streamParams) paramTweaks {
	a.tweakMu.Lock()
	defer a.tweakMu.Unlock()
	return a.tweaks[tweakKey(p)]
}

func (a *App) rememberTweaks(p streamParams, t paramTweaks) {
	a.tweakMu.Lock()
	defer a.tweakMu.Unlock()
	if a.tweaks == nil {
		a.tweaks = map[string]paramTweaks{}
	}
	a.tweaks[tweakKey(p)] = t
}

// providerErrorMessage mengambil pesan dan nama parameter dari body error.
// Bila bentuknya tidak dikenal, seluruh body dikembalikan sebagai pesan.
func providerErrorMessage(body []byte) (msg, param string) {
	var obj map[string]interface{}
	if json.Unmarshal(body, &obj) == nil {
		switch e := obj["error"].(type) {
		case map[string]interface{}:
			param, _ = e["param"].(string)
			if m, ok := e["message"].(string); ok && m != "" {
				return m, param
			}
		case string:
			if e != "" {
				return e, ""
			}
		}
	}
	return string(body), param
}

// adaptTweaks membaca penolakan provider dan menentukan parameter yang perlu
// disesuaikan. Hanya bereaksi pada "parameter tidak didukung"; nilai di luar
// rentang tetap diteruskan sebagai error karena itu kesalahan input pengguna.
func adaptTweaks(t paramTweaks, body []byte, isAnthropic bool) (paramTweaks, bool) {
	raw, param := providerErrorMessage(body)
	msg := strings.ToLower(raw)
	unsupported := false
	for _, s := range []string{"not support", "unsupported", "deprecated", "only the default", "both", "not permitted", "unrecognized", "unknown", "no longer", "removed"} {
		if strings.Contains(msg, s) {
			unsupported = true
			break
		}
	}
	if !unsupported {
		return t, false
	}
	mentions := func(name string) bool { return param == name || strings.Contains(msg, name) }

	next := t
	switch {
	case !isAnthropic && mentions("max_tokens") && strings.Contains(msg, "max_completion_tokens"):
		next.UseMaxCompletionTokens = true
	case mentions("stream_options"):
		next.NoStreamOptions = true
	case mentions("temperature") && mentions("top_p") && !t.NoTopP:
		next.NoTopP = true // keduanya tak boleh bersamaan: pertahankan temperature
	case mentions("temperature"):
		next.NoTemperature = true
	case mentions("top_p"):
		next.NoTopP = true
	}
	return next, next != t
}

// anthropicMessages mengubah percakapan format OpenAI menjadi format Anthropic.
func anthropicMessages(input []Message) []map[string]interface{} {
	out := []map[string]interface{}{}
	lastIsToolResult := false
	for _, msg := range input {
		isToolResult := false
		switch msg.Role {
		case "user":
			out = append(out, map[string]interface{}{"role": "user", "content": msg.Content})
		case "assistant":
			var calls []struct {
				ID       string `json:"id"`
				Function struct {
					Name      string `json:"name"`
					Arguments string `json:"arguments"`
				} `json:"function"`
			}
			if len(msg.ToolCalls) > 0 {
				_ = json.Unmarshal(msg.ToolCalls, &calls)
			}
			if len(calls) == 0 {
				out = append(out, map[string]interface{}{"role": "assistant", "content": msg.Content})
				break
			}
			blocks := []interface{}{}
			if strings.TrimSpace(msg.Content) != "" {
				blocks = append(blocks, map[string]interface{}{"type": "text", "text": msg.Content})
			}
			for _, call := range calls {
				args := map[string]interface{}{}
				if json.Unmarshal([]byte(call.Function.Arguments), &args) != nil || args == nil {
					args = map[string]interface{}{} // Anthropic menolak input null
				}
				blocks = append(blocks, map[string]interface{}{"type": "tool_use", "id": call.ID, "name": call.Function.Name, "input": args})
			}
			out = append(out, map[string]interface{}{"role": "assistant", "content": blocks})
		case "tool":
			isToolResult = true
			result := map[string]interface{}{"type": "tool_result", "tool_use_id": msg.ToolCallID, "content": msg.Content}
			if lastIsToolResult {
				// Hasil tool paralel harus berada dalam satu pesan user.
				prev := out[len(out)-1]
				prev["content"] = append(prev["content"].([]interface{}), result)
			} else {
				out = append(out, map[string]interface{}{"role": "user", "content": []interface{}{result}})
			}
		}
		lastIsToolResult = isToolResult
	}
	return out
}

// buildChatBody menyusun JSON request sesuai format provider. `notes` berisi
// penjelasan parameter pengguna yang tidak dikirim karena ditolak model.
func buildChatBody(p streamParams, isAnthropic, stream bool, t paramTweaks) (body []byte, notes []string, err error) {
	var input []Message
	if p.MessagesJSON != "" {
		if err := json.Unmarshal([]byte(p.MessagesJSON), &input); err != nil {
			return nil, nil, fmt.Errorf("Gagal memparsing messages JSON: %v", err)
		}
	}
	var tools json.RawMessage
	if strings.TrimSpace(p.ToolsJSON) != "" {
		tools = json.RawMessage(p.ToolsJSON)
		if !json.Valid(tools) {
			return nil, nil, fmt.Errorf("Tools JSON tidak valid")
		}
	}

	req := map[string]interface{}{"model": p.Model, "stream": stream}
	if t.NoTemperature {
		notes = append(notes, "temperature tidak didukung model ini, jadi tidak dikirim")
	} else {
		req["temperature"] = p.Temp
	}
	// top_p 1 adalah default; tidak mengirimnya menghindari penolakan model yang
	// melarang temperature dan top_p bersamaan.
	if p.TopP != 1 {
		if t.NoTopP {
			notes = append(notes, "top_p tidak didukung model ini, jadi tidak dikirim")
		} else {
			req["top_p"] = p.TopP
		}
	}
	stop := splitStopSequences(p.StopSequences)

	if isAnthropic {
		req["max_tokens"] = p.MaxTokens
		req["messages"] = anthropicMessages(input)
		if p.SystemPrompt != "" {
			req["system"] = p.SystemPrompt
		}
		if len(stop) > 0 {
			req["stop_sequences"] = stop
		}
		if tools != nil {
			if converted, ok := convertToolsToAnthropic(tools); ok {
				tools = converted
			}
			req["tools"] = tools
		}
	} else {
		if t.UseMaxCompletionTokens {
			req["max_completion_tokens"] = p.MaxTokens
		} else {
			req["max_tokens"] = p.MaxTokens
		}
		messages := []Message{}
		if p.SystemPrompt != "" {
			messages = append(messages, Message{Role: "system", Content: p.SystemPrompt})
		}
		req["messages"] = append(messages, input...)
		if len(stop) > 0 {
			req["stop"] = stop
		}
		if tools != nil {
			req["tools"] = tools
		}
		if stream && !t.NoStreamOptions {
			// Tanpa ini OpenAI tidak mengirim jumlah token saat streaming.
			req["stream_options"] = map[string]bool{"include_usage": true}
		}
	}
	body, err = json.Marshal(req)
	return body, notes, err
}

// chatExchange adalah hasil satu pengiriman beserta data untuk log.
type chatExchange struct {
	resp    *http.Response
	headers string // ringkasan header bertopeng
	body    []byte // body request yang terakhir dikirim
	notes   []string
	start   time.Time
}

// postChat mengirim request chat. Bila provider menolak parameter tertentu,
// request disesuaikan dan diulang; tiap percobaan tetap dicatat di HTTP logs.
func (a *App) postChat(ctx context.Context, client *http.Client, p streamParams, displayName string, isAnthropic, stream bool, customHeaders map[string]string) (*chatExchange, error) {
	token := strings.TrimSpace(p.Token)
	if len(token) >= 7 && strings.EqualFold(token[:7], "bearer ") {
		token = strings.TrimSpace(token[7:])
	}
	tweaks := a.tweaksFor(p)
	x := &chatExchange{start: time.Now()}

	const maxAttempts = 5
	for attempt := 1; ; attempt++ {
		var err error
		x.body, x.notes, err = buildChatBody(p, isAnthropic, stream, tweaks)
		if err != nil {
			return x, err
		}
		req, err := http.NewRequestWithContext(ctx, "POST", p.URL, bytes.NewReader(x.body))
		if err != nil {
			return x, fmt.Errorf("Gagal membuat request: %v", err)
		}
		req.Header.Set("Content-Type", "application/json")
		x.headers = "Content-Type: application/json\n"
		if isAnthropic {
			req.Header.Set("anthropic-version", "2023-06-01")
			x.headers += "anthropic-version: 2023-06-01\n"
		}
		switch {
		case token == "":
			x.headers += "Authorization: (none)"
		case isAnthropic:
			req.Header.Set("x-api-key", token)
			x.headers += "x-api-key: " + maskToken(token)
		default:
			req.Header.Set("Authorization", "Bearer "+token)
			x.headers += "Authorization: Bearer " + maskToken(token)
		}
		x.headers += applyCustomHeaders(req, customHeaders)

		x.start = time.Now()
		x.resp, err = client.Do(req)
		if err != nil {
			return x, err
		}
		if x.resp.StatusCode != http.StatusBadRequest && x.resp.StatusCode != http.StatusUnprocessableEntity {
			return x, nil
		}
		errBody, err := io.ReadAll(x.resp.Body)
		x.resp.Body.Close()
		if err != nil {
			return x, err
		}
		next, changed := adaptTweaks(tweaks, errBody, isAnthropic)
		if !changed || attempt == maxAttempts {
			x.resp.Body = io.NopCloser(bytes.NewReader(errBody))
			return x, nil
		}
		a.insertHttpLog(displayName, p.Model, "POST", p.URL, x.resp.StatusCode, int(time.Since(x.start).Milliseconds()), x.headers, string(x.body), string(errBody))
		tweaks = next
		a.rememberTweaks(p, tweaks)
	}
}

// providerDisplayName mengubah id provider kustom menjadi namanya untuk log.
func (a *App) providerDisplayName(provider string) string {
	if strings.HasPrefix(provider, "custom_prov_") && a.db != nil {
		var name string
		err := a.db.QueryRow(`SELECT name FROM providers WHERE id = ?`, strings.TrimPrefix(provider, "custom_")).Scan(&name)
		if err == nil && name != "" {
			return name
		}
	}
	return provider
}

// parsedResponse adalah isi respons chat non-streaming yang utuh.
type parsedResponse struct {
	text         string
	finishReason string
	prompt       int
	completion   int
	err          string
	ok           bool // body dikenali sebagai respons chat
}

// normalizeFinishReason menyamakan istilah Anthropic dengan OpenAI untuk
// kondisi "terpotong batas output".
func normalizeFinishReason(reason string) string {
	if reason == "max_tokens" {
		return "length"
	}
	return reason
}

// streamError mengembalikan pesan error yang dikirim provider di dalam body
// atau event stream (status HTTP-nya bisa tetap 200).
func streamError(obj map[string]interface{}) string {
	switch e := obj["error"].(type) {
	case nil:
		return ""
	case string:
		return e
	case map[string]interface{}:
		if m, ok := e["message"].(string); ok && m != "" {
			return m
		}
	}
	raw, _ := json.Marshal(obj["error"])
	return string(raw)
}

func parseFullResponse(body []byte, isAnthropic bool) parsedResponse {
	var r parsedResponse
	var obj map[string]interface{}
	if json.Unmarshal(body, &obj) != nil {
		return r
	}
	if r.err = streamError(obj); r.err != "" {
		r.ok = true
		return r
	}
	usage, _ := obj["usage"].(map[string]interface{})
	count := func(name string) int { v, _ := usage[name].(float64); return int(v) }
	if isAnthropic {
		blocks, ok := obj["content"].([]interface{})
		r.ok = ok
		for _, b := range blocks {
			if m, ok := b.(map[string]interface{}); ok && m["type"] == "text" {
				t, _ := m["text"].(string)
				r.text += t
			}
		}
		reason, _ := obj["stop_reason"].(string)
		r.finishReason = normalizeFinishReason(reason)
		r.prompt, r.completion = count("input_tokens"), count("output_tokens")
		return r
	}
	choices, _ := obj["choices"].([]interface{})
	if len(choices) == 0 {
		return r
	}
	first, ok := choices[0].(map[string]interface{})
	r.ok = ok
	if m, ok := first["message"].(map[string]interface{}); ok {
		r.text, _ = m["content"].(string)
	} else {
		r.text, _ = first["text"].(string)
	}
	r.finishReason, _ = first["finish_reason"].(string)
	r.prompt, r.completion = count("prompt_tokens"), count("completion_tokens")
	return r
}
