package main

import "testing"

func TestParseSSELine(t *testing.T) {
	cases := []struct {
		in   string
		kind string
		pay  string
	}{
		{"", "empty", ""},
		{"data: [DONE]", "done", ""},
		{": keep-alive comment", "comment", ""},
		{"event: content_block_delta", "event", "content_block_delta"},
		{`data: {"a":1}`, "data", `{"a":1}`},
		{"random line", "comment", ""},
		{"data:", "data", ""},
	}
	for _, c := range cases {
		got := parseSSELine(c.in)
		if got.kind != c.kind || got.payload != c.pay {
			t.Errorf("parseSSELine(%q) = {kind:%q,payload:%q}, want {kind:%q,payload:%q}",
				c.in, got.kind, got.payload, c.kind, c.pay)
		}
	}
}

func TestExtractStreamTokenOpenAI(t *testing.T) {
	cases := []struct {
		data string
		want string
	}{
		{`{"choices":[{"delta":{"content":"Hello"}}]}`, "Hello"},
		{`{"choices":[{"delta":{"content":" world"}}]}`, " world"},
		{`{"choices":[{"delta":{},"finish_reason":"stop"}]}`, ""},
		{`{"choices":[{"text":"legacy"}]}`, "legacy"},
		{`{"choices":[]}`, ""},
		{`{}`, ""},
	}
	for _, c := range cases {
		if got := extractStreamToken([]byte(c.data), false); got != c.want {
			t.Errorf("extractStreamToken(openai, %q) = %q, want %q", c.data, got, c.want)
		}
	}
}

func TestExtractStreamTokenAnthropic(t *testing.T) {
	cases := []struct {
		data string
		want string
	}{
		{`{"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":"Hi"}}`, "Hi"},
		{`{"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":" there"}}`, " there"},
		{`{"type":"message_start","message":{"id":"m1","usage":{"input_tokens":12}}}`, ""},
		{`{"type":"content_block_stop","index":0}`, ""},
		{`{"delta":{"text":"x"}}`, ""}, // tanpa tipe text_delta
		{`{}`, ""},
	}
	for _, c := range cases {
		if got := extractStreamToken([]byte(c.data), true); got != c.want {
			t.Errorf("extractStreamToken(anthropic, %q) = %q, want %q", c.data, got, c.want)
		}
	}
}

func TestSplitStopSequences(t *testing.T) {
	cases := []struct {
		in   string
		want int
	}{
		{"", 0},
		{"a,b,c", 3},
		{" a , b , c ", 3},
		{"a,,b", 2},
		{",,", 0},
	}
	for _, c := range cases {
		if got := len(splitStopSequences(c.in)); got != c.want {
			t.Errorf("splitStopSequences(%q) len = %d, want %d", c.in, got, c.want)
		}
	}
}
