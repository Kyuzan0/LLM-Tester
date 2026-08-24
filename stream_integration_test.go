package main

import (
	"context"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
)

// runStreamHelper menjalankan streamCompletion dan mengumpulkan potongan teks
// serta chunk akhir.
func runStreamHelper(t *testing.T, p streamParams) (text string, final StreamChunk) {
	t.Helper()
	var mu sync.Mutex
	a := &App{db: nil, ctx: context.Background()}
	a.streamCompletion(context.Background(), p, func(c StreamChunk) {
		mu.Lock()
		defer mu.Unlock()
		text += c.Text
		if c.Done {
			final = c
		}
	})
	return text, final
}

func TestStreamCompletionOpenAI(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/event-stream")
		body := `data: {"choices":[{"delta":{"content":"Hello"}}]}
data: {"choices":[{"delta":{"content":" world"}}]}
data: {"choices":[{"delta":{},"finish_reason":"stop"}]}
data: {"usage":{"prompt_tokens":10,"completion_tokens":2,"total_tokens":12}}

data: [DONE]
`
		fmt.Fprint(w, body)
	}))
	defer srv.Close()

	text, final := runStreamHelper(t, streamParams{
		PanelID:      "t1",
		Provider:     "openai",
		URL:          srv.URL,
		Token:        "sk-test",
		Model:        "gpt-4o",
		MessagesJSON: `[{"role":"user","content":"hi"}]`,
	})
	if text != "Hello world" {
		t.Errorf("openai text = %q, want %q", text, "Hello world")
	}
	if !final.Done {
		t.Fatal("final chunk not marked done")
	}
	if final.Status != "SUCCESS" {
		t.Errorf("final status = %q, want SUCCESS", final.Status)
	}
	if final.TotalTs != 12 {
		t.Errorf("final total tokens = %d, want 12", final.TotalTs)
	}
	if final.PromptTs != 10 || final.CompTs != 2 {
		t.Errorf("usage = p%d/c%d, want p10/c2", final.PromptTs, final.CompTs)
	}
	if final.Error != "" {
		t.Errorf("unexpected error: %s", final.Error)
	}
}

func TestStreamCompletionAnthropic(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/event-stream")
		body := `event: message_start
data: {"type":"message_start","message":{"id":"m1","usage":{"input_tokens":8}}}

event: content_block_start
data: {"type":"content_block_start","index":0,"content_block":{"type":"text","text":""}}

event: content_block_delta
data: {"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":"Hi"}}

event: content_block_delta
data: {"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":" there"}}

event: message_delta
data: {"type":"message_delta","delta":{"stop_reason":"end_turn"},"usage":{"output_tokens":3}}

event: message_stop
data: {"type":"message_stop"}
`
		fmt.Fprint(w, body)
	}))
	defer srv.Close()

	text, final := runStreamHelper(t, streamParams{
		PanelID:      "t2",
		Provider:     "anthropic",
		URL:          srv.URL,
		Token:        "sk-ant",
		Model:        "claude-sonnet-5",
		MessagesJSON: `[{"role":"user","content":"hi"}]`,
		MaxTokens:    1024,
	})
	if text != "Hi there" {
		t.Errorf("anthropic text = %q, want %q", text, "Hi there")
	}
	if !final.Done {
		t.Fatal("final chunk not marked done")
	}
	if final.Status != "SUCCESS" {
		t.Errorf("final status = %q, want SUCCESS", final.Status)
	}
	if final.PromptTs != 8 || final.CompTs != 3 {
		t.Errorf("usage = p%d/c%d, want p8/c3", final.PromptTs, final.CompTs)
	}
	if !strings.Contains(final.Error, "") {
		t.Errorf("unexpected error: %s", final.Error)
	}
}

func TestStreamCompletionHTTPError(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
	}))
	defer srv.Close()

	_, final := runStreamHelper(t, streamParams{
		PanelID:      "t3",
		Provider:     "openai",
		URL:          srv.URL,
		Token:        "bad",
		Model:        "gpt-4o",
		MessagesJSON: `[{"role":"user","content":"hi"}]`,
	})
	if !final.Done {
		t.Fatal("final chunk not marked done on http error")
	}
	if final.Status != "HTTP_401" {
		t.Errorf("final status = %q, want HTTP_401", final.Status)
	}
	if final.Text != "" {
		t.Errorf("no text expected on error, got %q", final.Text)
	}
}
