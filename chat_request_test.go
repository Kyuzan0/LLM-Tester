package main

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

type fakeProvider struct {
	*httptest.Server
	bodies []map[string]interface{}
}

// newFakeProvider mencatat body tiap request lalu membalas lewat reply.
func newFakeProvider(t *testing.T, reply func(w http.ResponseWriter, body map[string]interface{})) *fakeProvider {
	t.Helper()
	f := &fakeProvider{}
	f.Server = httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var body map[string]interface{}
		_ = json.NewDecoder(r.Body).Decode(&body)
		f.bodies = append(f.bodies, body)
		reply(w, body)
	}))
	t.Cleanup(f.Close)
	return f
}

func streamAll(a *App, provider, url string) (text string, last StreamChunk) {
	a.streamCompletion(a.ctx, streamParams{Provider: provider, URL: url, Model: "m", Temp: 0.7, TopP: 1, MaxTokens: 9,
		MessagesJSON: `[{"role":"user","content":"x"}]`}, func(c StreamChunk) {
		text += c.Text
		if c.Done {
			last = c
		}
	})
	return text, last
}

func testApp(t *testing.T) *App {
	a := providerApp(t)
	a.ctx = context.Background()
	return a
}

func TestAdaptsToRejectedParameters(t *testing.T) {
	a := testApp(t)
	f := newFakeProvider(t, func(w http.ResponseWriter, b map[string]interface{}) {
		reject := func(msg, param string) {
			w.WriteHeader(400)
			json.NewEncoder(w).Encode(map[string]interface{}{"error": map[string]string{"message": msg, "param": param}})
		}
		if b["max_tokens"] != nil {
			reject("Unsupported parameter: 'max_tokens' is not supported with this model. Use 'max_completion_tokens' instead.", "max_tokens")
		} else if b["temperature"] != nil {
			reject("Unsupported value: 'temperature' does not support 0.7 with this model. Only the default (1) value is supported.", "temperature")
		} else {
			io.WriteString(w, `{"choices":[{"message":{"content":"ok"}}]}`)
		}
	})
	send := func() LLMResponse { return a.SendRequest("openai", f.URL, "k", "m", "", "[]", 0.7, 50, 1, "", "") }
	res := send()
	if !res.Success || len(res.Notes) != 1 || !strings.Contains(res.Notes[0], "temperature") {
		t.Fatalf("hasil = %+v", res)
	}
	if last := f.bodies[len(f.bodies)-1]; last["max_completion_tokens"] != 50.0 {
		t.Fatalf("body terakhir = %v", last)
	}
	if n := len(a.GetHttpLogs()); n != 3 {
		t.Errorf("tiap percobaan harus tercatat, log = %d", n)
	}
	if n := len(a.GetHistory()); n != 1 {
		t.Errorf("history = %d, ingin 1", n)
	}
	before := len(f.bodies)
	if send(); len(f.bodies) != before+1 {
		t.Errorf("penyesuaian tidak diingat: %d request tambahan", len(f.bodies)-before)
	}
}

func TestInvalidValuesAreNotHidden(t *testing.T) {
	a := testApp(t)
	for _, msg := range []string{"temperature: range: 0..1", "max_tokens: 99999 > 8192, which is the maximum allowed", "invalid model"} {
		f := newFakeProvider(t, func(w http.ResponseWriter, _ map[string]interface{}) {
			w.WriteHeader(400)
			json.NewEncoder(w).Encode(map[string]interface{}{"error": map[string]string{"message": msg}})
		})
		res := a.SendRequest("anthropic", f.URL, "k", "m", "", "[]", 1.5, 99999, 1, "", "")
		if res.Success || !strings.Contains(res.Error, msg[:12]) || len(f.bodies) != 1 {
			t.Errorf("%q: %+v, request=%d", msg, res, len(f.bodies))
		}
	}
}

func TestTemperatureZeroIsSent(t *testing.T) {
	body, _, err := buildChatBody(streamParams{Model: "m", TopP: 0.5, MaxTokens: 3}, false, false, paramTweaks{})
	if err != nil || !strings.Contains(string(body), `"temperature":0`) || !strings.Contains(string(body), `"top_p":0.5`) {
		t.Fatalf("%s, %v", body, err)
	}
}

func TestAnthropicToolConversation(t *testing.T) {
	msgs := `[{"role":"user","content":"q"},
	 {"role":"assistant","content":"sebentar","tool_calls":[{"id":"1","function":{"name":"a","arguments":""}},{"id":"2","function":{"name":"b","arguments":"{\"x\":1}"}}]},
	 {"role":"tool","tool_call_id":"1","content":"r1"},{"role":"tool","tool_call_id":"2","content":"r2"}]`
	body, _, err := buildChatBody(streamParams{MessagesJSON: msgs, TopP: 1}, true, false, paramTweaks{})
	if err != nil {
		t.Fatal(err)
	}
	var got struct {
		Messages []struct {
			Role    string
			Content json.RawMessage
		}
	}
	json.Unmarshal(body, &got)
	if len(got.Messages) != 3 {
		t.Fatalf("pesan = %d: %s", len(got.Messages), body)
	}
	var assistant, results []map[string]interface{}
	json.Unmarshal(got.Messages[1].Content, &assistant)
	json.Unmarshal(got.Messages[2].Content, &results)
	if len(assistant) != 3 || assistant[0]["text"] != "sebentar" || assistant[1]["input"] == nil || len(results) != 2 {
		t.Fatalf("assistant=%v results=%v", assistant, results)
	}
}

func TestStreamOutcomes(t *testing.T) {
	cases := []struct{ name, provider, body, text, status, finish, errPart string }{
		{"error openai", "openai", "data: {\"choices\":[{\"delta\":{\"content\":\"a\"}}]}\n\ndata: {\"error\":{\"message\":\"overloaded\"}}\n\n", "a", "ERROR", "", "overloaded"},
		{"error anthropic", "anthropic", "event: error\ndata: {\"type\":\"error\",\"error\":{\"message\":\"Overloaded\"}}\n\n", "", "ERROR", "", "Overloaded"},
		{"error null bukan error", "openai", "data: {\"error\":null,\"choices\":[{\"delta\":{\"content\":\"a\"}}]}\n\ndata: [DONE]\n\n", "a", "SUCCESS", "", ""},
		{"json utuh openai", "openai", "{\n \"choices\":[{\"message\":{\"content\":\"HALO\"},\"finish_reason\":\"length\"}],\n \"usage\":{\"prompt_tokens\":3,\"completion_tokens\":4}\n}", "HALO", "SUCCESS", "length", ""},
		{"json utuh anthropic", "anthropic", `{"type":"message","content":[{"type":"text","text":"HALO"}],"stop_reason":"max_tokens","usage":{"input_tokens":3,"output_tokens":4}}`, "HALO", "SUCCESS", "length", ""},
		{"anthropic terpotong", "anthropic", "data: {\"type\":\"content_block_delta\",\"delta\":{\"type\":\"text_delta\",\"text\":\"abc\"}}\n\ndata: {\"type\":\"message_delta\",\"delta\":{\"stop_reason\":\"max_tokens\"},\"usage\":{\"output_tokens\":3}}\n\n", "abc", "SUCCESS", "length", ""},
		{"bukan stream chat", "openai", "<html>login</html>", "", "ERROR", "", "bukan stream"},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			a := testApp(t)
			f := newFakeProvider(t, func(w http.ResponseWriter, _ map[string]interface{}) { io.WriteString(w, c.body) })
			text, last := streamAll(a, c.provider, f.URL)
			if text != c.text || last.Status != c.status || last.FinishReason != c.finish || !strings.Contains(last.Error, c.errPart) || (c.errPart == "") != (last.Error == "") {
				t.Errorf("text=%q final=%+v", text, last)
			}
			if h := a.GetHistory(); len(h) != 1 || h[0].Status != c.status {
				t.Errorf("history = %+v", h)
			}
		})
	}
}

func TestStreamEndsAtDoneAndRequestsUsage(t *testing.T) {
	a := testApp(t)
	release := make(chan struct{})
	f := newFakeProvider(t, func(w http.ResponseWriter, _ map[string]interface{}) {
		io.WriteString(w, "data: {\"choices\":[],\"usage\":{\"prompt_tokens\":5,\"completion_tokens\":7}}\n\ndata: [DONE]\n\n")
		w.(http.Flusher).Flush()
		<-release // server tidak menutup koneksi
	})
	defer close(release)
	done := make(chan StreamChunk, 1)
	go func() { _, last := streamAll(a, "openai", f.URL); done <- last }()
	select {
	case last := <-done:
		if last.TotalTs != 12 || last.Status != "SUCCESS" {
			t.Errorf("final = %+v", last)
		}
	case <-time.After(5 * time.Second):
		t.Fatal("stream menggantung setelah [DONE]")
	}
	if f.bodies[0]["stream_options"] == nil {
		t.Error("usage tidak diminta")
	}
}

func TestStreamCancel(t *testing.T) {
	a := testApp(t)
	f := newFakeProvider(t, func(w http.ResponseWriter, _ map[string]interface{}) {
		io.WriteString(w, "data: {\"choices\":[{\"delta\":{\"content\":\"a\"}}]}\n\n")
		w.(http.Flusher).Flush()
		time.Sleep(2 * time.Second)
	})
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	var last StreamChunk
	start := time.Now()
	a.streamCompletion(ctx, streamParams{Provider: "openai", URL: f.URL, Model: "m", TopP: 1}, func(c StreamChunk) {
		if c.Text != "" {
			cancel()
		}
		if c.Done {
			last = c
		}
	})
	if last.Status != "CANCELED" || time.Since(start) > time.Second {
		t.Errorf("final=%+v setelah %v", last, time.Since(start))
	}
	if a.CancelStream("tidak-ada") {
		t.Error("CancelStream untuk id tak dikenal harus false")
	}
}

func TestLatencyIncludesBody(t *testing.T) {
	a := testApp(t)
	f := newFakeProvider(t, func(w http.ResponseWriter, _ map[string]interface{}) {
		w.(http.Flusher).Flush()
		time.Sleep(150 * time.Millisecond)
		io.WriteString(w, "{}")
	})
	a.SendRequest("openai", f.URL, "k", "m", "", "[]", 1, 1, 1, "", "")
	if got := a.GetHistory()[0].LatencyMs; got < 140 {
		t.Errorf("latensi = %dms", got)
	}
}

func TestInterruptedMigrationRecovers(t *testing.T) {
	db := openTestDB(t)
	defer db.Close()
	if err := runMigrations(db); err != nil {
		t.Fatal(err)
	}
	db.Exec(`INSERT INTO providers (id, name) VALUES ('p', 'P')`)
	db.Exec(`PRAGMA user_version = 2`) // kolom sudah ada, versi belum naik
	if err := runMigrations(db); err != nil {
		t.Fatalf("migrasi ulang: %v", err)
	}
	if n := len((&App{db: db}).GetProviders()); n != 1 {
		t.Errorf("provider = %d", n)
	}
	// Revisi yang gagal di tengah tidak boleh meninggalkan perubahan.
	if err := applyMigration(db, 99, []string{`CREATE TABLE sisa (x)`, `SALAH`}); err == nil {
		t.Fatal("harus gagal")
	}
	if _, err := db.Exec(`SELECT * FROM sisa`); err == nil {
		t.Error("tabel dari migrasi gagal masih tertinggal")
	}
}

func TestCorruptPresetsAreKept(t *testing.T) {
	isolateSecrets(t)
	a := &App{}
	path, err := presetsFilePath()
	if err != nil {
		t.Fatal(err)
	}
	const broken = `[{"name":"lama"}`
	os.WriteFile(path, []byte(broken), 0o644)
	if a.LoadPresets().Success || a.DeletePreset("lama").Success {
		t.Error("file rusak harus dilaporkan")
	}
	res := a.SavePreset("baru", "", "", "", "", 1, 1, 1, "", "")
	if !res.Success || len(res.Notes) != 1 {
		t.Fatalf("simpan = %+v", res)
	}
	files, _ := filepath.Glob(filepath.Join(filepath.Dir(path), "presets.rusak-*.json"))
	if len(files) != 1 {
		t.Fatalf("cadangan = %v", files)
	}
	if data, _ := os.ReadFile(files[0]); string(data) != broken {
		t.Errorf("isi cadangan = %s", data)
	}
	if got := a.LoadPresets(); !strings.Contains(got.Data, "baru") {
		t.Errorf("preset = %+v", got)
	}
}

func TestClearProviderKey(t *testing.T) {
	isolateSecrets(t)
	a := testApp(t)
	key := func() string { return a.GetProviders()[0].APIKey }
	a.SaveProvider(Provider{ID: "p", Name: "P", APIKey: "sk-x"})
	a.SaveProvider(Provider{ID: "p", Name: "P"})
	if key() != "sk-x" {
		t.Fatal("key kosong tanpa clear_key harus mempertahankan key lama")
	}
	a.SaveProvider(Provider{ID: "p", Name: "P", ClearKey: true})
	if key() != "" {
		t.Fatalf("key = %q, ingin terhapus", key())
	}
}
