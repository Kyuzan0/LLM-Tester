package main

import (
	"context"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestCustomHeadersReachProvider(t *testing.T) {
	a := providerApp(t)
	a.ctx = context.Background()
	if !a.SaveProvider(Provider{ID: "prov_1", Name: "Proxy", Headers: `[{"key":"X-Probe","value":"ya"},{"key":"Authorization","value":"Custom abc"}]`}) {
		t.Fatal("simpan provider gagal")
	}
	var got http.Header
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		got = r.Header.Clone()
		w.Write([]byte("{}"))
	}))
	defer srv.Close()

	calls := map[string]func(provider string){
		"SendRequest": func(p string) { a.SendRequest(p, srv.URL, "tok", "m", "", "[]", 1, 1, 1, "", "") },
		"FetchModels": func(p string) { a.FetchModels(p, srv.URL, "tok") },
		"Stream": func(p string) {
			a.streamCompletion(a.ctx, streamParams{Provider: p, URL: srv.URL, Token: "tok", Model: "m"}, func(StreamChunk) {})
		},
	}
	for name, call := range calls {
		t.Run(name, func(t *testing.T) {
			got = nil
			call("custom_prov_1")
			if got.Get("X-Probe") != "ya" || got.Get("Authorization") != "Custom abc" {
				t.Errorf("custom: X-Probe=%q Authorization=%q", got.Get("X-Probe"), got.Get("Authorization"))
			}
			// Provider bawaan tidak boleh ikut menerima header tersebut.
			got = nil
			call("openai")
			if got.Get("X-Probe") != "" || got.Get("Authorization") != "Bearer tok" {
				t.Errorf("openai: X-Probe=%q Authorization=%q", got.Get("X-Probe"), got.Get("Authorization"))
			}
		})
	}
	// Log tetap memakai nama tampilan, bukan ID.
	if h := a.GetHistory(); len(h) == 0 || (h[0].Provider != "Proxy" && h[0].Provider != "openai") {
		t.Errorf("history provider tidak sesuai: %+v", h)
	}
}
