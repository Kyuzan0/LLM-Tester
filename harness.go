//go:build !production

package main

import (
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"net/url"
	"os"
	"reflect"
	"strings"
)

// Harness HTTP untuk development: membungkus method App sebagai RPC sehingga
// frontend yang dibuka di browser eksternal (mode dev) tetap bisa memanggil
// backend nyata via fetch, sama seperti binder window.go di WebView2.
//
// Server ini hanya mendengarkan di loopback (127.0.0.1), TIDAK ikut dikompilasi
// ke build produksi (`wails build` memakai tag production; lihat
// harness_prod.go), dan dapat dimatikan saat dev dengan LLM_DISABLE_HARNESS=1.

const harnessAddr = "127.0.0.1:34721"

// startHarnessServer melayani JSON-RPC sederhana pada PORT lokal. Sengaja tidak
// diekspor agar tidak ikut menjadi binding Wails maupun method RPC.
func (a *App) startHarnessServer() {
	if os.Getenv("LLM_DISABLE_HARNESS") == "1" {
		return
	}
	mux := http.NewServeMux()
	mux.HandleFunc("/api/rpc", func(w http.ResponseWriter, r *http.Request) {
		handleRPC(w, r, a)
	})
	mux.HandleFunc("/api/compare/stream", func(w http.ResponseWriter, r *http.Request) {
		handleCompareStream(w, r, a)
	})
	go func() {
		log.Printf("[Harness] backend tersedia di http://%s/api/rpc", harnessAddr)
		if err := http.ListenAndServe(harnessAddr, mux); err != nil {
			log.Printf("[Harness] server stopped: %v", err)
		}
	}()
}

// allowedCORSOrigin memeriksa apakah request berasal dari origin yang sah.
// Hanya origin loopback/localhost (masa dev/browser web tampilan) dan Wails
// dev yang diizinkan mengakses harness. Origin kosong (curl, non-browser)
// diperbolehkan karena hanya request lokal ke loopback.
func allowedCORSOrigin(r *http.Request) bool {
	origin := r.Header.Get("Origin")
	if origin == "" {
		// Non-browser client (mis. curl) tidak mengirim Origin.
		return true
	}
	u, err := url.Parse(origin)
	if err != nil {
		return false
	}
	host := strings.ToLower(u.Hostname())
	if host == "" {
		return false
	}
	switch host {
	case "localhost", "127.0.0.1":
		return true
	}
	// Izinkan origin Wails dev (mis. wails.localhost) agar harness tetap terpakai.
	if strings.HasSuffix(host, ".wails.localhost") || host == "wails.localhost" {
		return true
	}
	return false
}

func setCORSHeaders(w http.ResponseWriter, r *http.Request) {
	if allowedCORSOrigin(r) {
		w.Header().Set("Access-Control-Allow-Origin", originFor(r))
		w.Header().Set("Vary", "Origin")
	} else {
		// Jangan baca respons dari origin asing; hentikan akses lebih dini.
		w.Header().Set("Access-Control-Allow-Origin", "null")
	}
	w.Header().Set("Access-Control-Allow-Methods", "POST, OPTIONS")
	w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
}

// originFor mengembalikan nilai Access-Control-Allow-Origin yang sesuai:
// echo origin bila dikirim, atau "*" untuk client non-browser.
func originFor(r *http.Request) string {
	if o := r.Header.Get("Origin"); o != "" {
		return o
	}
	return "*"
}

type rpcRequest struct {
	Method string          `json:"method"`
	Args   json.RawMessage `json:"args"`
}

type rpcResponse struct {
	OK     bool        `json:"ok"`
	Result interface{} `json:"result,omitempty"`
	Error  string      `json:"error,omitempty"`
}

func handleRPC(w http.ResponseWriter, r *http.Request, a *App) {
	setCORSHeaders(w, r)
	if !allowedCORSOrigin(r) {
		http.Error(w, "forbidden origin", http.StatusForbidden)
		return
	}
	if r.Method == http.MethodOptions {
		w.WriteHeader(http.StatusNoContent)
		return
	}
	if r.Method != http.MethodPost {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}

	var req rpcRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		json.NewEncoder(w).Encode(rpcResponse{OK: false, Error: "invalid body: " + err.Error()})
		return
	}

	var args []json.RawMessage
	if len(req.Args) > 0 {
		if err := json.Unmarshal(req.Args, &args); err != nil {
			json.NewEncoder(w).Encode(rpcResponse{OK: false, Error: "invalid args: " + err.Error()})
			return
		}
	}

	result, err := callAppMethod(a, req.Method, args)
	resp := rpcResponse{OK: err == nil, Result: result}
	if err != nil {
		resp.Error = err.Error()
	}
	json.NewEncoder(w).Encode(resp)
}

// handleCompareStream menyajikan endpoint streaming SSE untuk fitur Compare.
// Metode POST dengan body JSON berisi seluruh parameter request disembunyikan
// dari tiap framing (lebih ringkas daripada query string untuk banyak argumen).
// Response memakai Content-Type: text/event-stream dan didorong per potongan.
func handleCompareStream(w http.ResponseWriter, r *http.Request, a *App) {
	setCORSHeaders(w, r)
	if !allowedCORSOrigin(r) {
		http.Error(w, "forbidden origin", http.StatusForbidden)
		return
	}
	if r.Method == http.MethodOptions {
		w.WriteHeader(http.StatusNoContent)
		return
	}
	if r.Method != http.MethodPost {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}

	var body struct {
		PanelID       string  `json:"panel_id"`
		Provider      string  `json:"provider"`
		URL           string  `json:"url"`
		Token         string  `json:"token"`
		Model         string  `json:"model"`
		SystemPrompt  string  `json:"system_prompt"`
		MessagesJSON  string  `json:"messages_json"`
		Temp          float64 `json:"temp"`
		MaxTokens     int     `json:"max_tokens"`
		TopP          float64 `json:"top_p"`
		ToolsJSON     string  `json:"tools_json"`
		StopSequences string  `json:"stop_sequences"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		http.Error(w, "invalid body: "+err.Error(), http.StatusBadRequest)
		return
	}

	flusher, ok := w.(http.Flusher)
	if !ok {
		http.Error(w, "streaming unsupported", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "text/event-stream")
	w.Header().Set("Cache-Control", "no-cache")
	w.Header().Set("Connection", "keep-alive")
	w.WriteHeader(http.StatusOK)
	flusher.Flush()

	p := streamParams{
		PanelID:       body.PanelID,
		Provider:      body.Provider,
		URL:           body.URL,
		Token:         body.Token,
		Model:         body.Model,
		SystemPrompt:  body.SystemPrompt,
		MessagesJSON:  body.MessagesJSON,
		Temp:          body.Temp,
		MaxTokens:     body.MaxTokens,
		TopP:          body.TopP,
		ToolsJSON:     body.ToolsJSON,
		StopSequences: body.StopSequences,
	}

	// Jalankan stream secara sinkron agar handler tidak return lebih dulu
	// (net/http menutup koneksi saat handler selesai; body diblokir sampai
	// stream selesai). Sink menulis frame SSE + flush tiap potongan.
	a.streamCompletion(r.Context(), p, func(chunk StreamChunk) {
		payload, err := json.Marshal(chunk)
		if err != nil {
			return
		}
		if _, werr := fmt.Fprintf(w, "data: %s\n\n", payload); werr != nil {
			return
		}
		flusher.Flush()
	})
}

// callAppMethod memanggil method App dengan nama dan argumen JSON via refleksi.
func callAppMethod(a *App, method string, args []json.RawMessage) (interface{}, error) {
	mv := reflect.ValueOf(a)
	m := mv.MethodByName(method)
	if !m.IsValid() {
		return nil, fmt.Errorf("unknown method: %s", method)
	}

	mt := m.Type()
	nIn := mt.NumIn()
	in := make([]reflect.Value, nIn)
	for i := 0; i < nIn; i++ {
		pt := mt.In(i)
		if i < len(args) && len(args[i]) > 0 && string(args[i]) != "null" {
			pv := reflect.New(pt)
			if err := json.Unmarshal(args[i], pv.Interface()); err != nil {
				return nil, fmt.Errorf("arg[%d] (%s): %v", i, pt.String(), err)
			}
			in[i] = pv.Elem()
		} else {
			in[i] = reflect.Zero(pt)
		}
	}

	out := m.Call(in)

	// Pisahkan nilai error terakhir bila ada.
	if nOut := len(out); nOut > 0 {
		last := out[nOut-1]
		if last.Kind() == reflect.Interface && !last.IsNil() {
			if e, ok := last.Interface().(error); ok {
				out = out[:nOut-1]
				return out[0].Interface(), e
			}
		}
	}
	if len(out) > 0 {
		return out[0].Interface(), nil
	}
	return nil, nil
}
