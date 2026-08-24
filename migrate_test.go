package main

import (
	"database/sql"
	"encoding/json"
	"path/filepath"
	"strings"
	"testing"
)

func openTestDB(t *testing.T) *sql.DB {
	t.Helper()
	dir := t.TempDir()
	path := filepath.Join(dir, "test.db")
	db, err := sql.Open("sqlite", path)
	if err != nil {
		t.Fatalf("open: %v", err)
	}
	db.SetMaxOpenConns(1)
	return db
}

func TestRunMigrations(t *testing.T) {
	db := openTestDB(t)
	defer db.Close()
	if err := runMigrations(db); err != nil {
		t.Fatalf("runMigrations: %v", err)
	}
	var uv int
	if err := db.QueryRow(`PRAGMA user_version`).Scan(&uv); err != nil {
		t.Fatalf("user_version: %v", err)
	}
	if uv != 4 {
		t.Fatalf("expected user_version 4, got %d", uv)
	}

	// Verifikasi kolom format & headers tersedia & bernilai default.
	var col string
	if err := db.QueryRow(`SELECT name FROM pragma_table_info('providers') WHERE name='format'`).Scan(&col); err != nil {
		t.Fatalf("expected column 'format' in providers: %v", err)
	}
	if err := db.QueryRow(`SELECT name FROM pragma_table_info('providers') WHERE name='headers'`).Scan(&col); err != nil {
		t.Fatalf("expected column 'headers' in providers: %v", err)
	}
	if _, err := db.Exec(`INSERT INTO providers (id, name, api_url, api_key, models) VALUES ('p1','P','u','k','m')`); err != nil {
		t.Fatalf("insert without format/headers: %v", err)
	}
	var gotFormat string
	if err := db.QueryRow(`SELECT format FROM providers WHERE id='p1'`).Scan(&gotFormat); err != nil {
		t.Fatalf("select format: %v", err)
	}
	if gotFormat != "openai" {
		t.Fatalf("expected default format openai, got %q", gotFormat)
	}
	var gotHeaders string
	if err := db.QueryRow(`SELECT headers FROM providers WHERE id='p1'`).Scan(&gotHeaders); err != nil {
		t.Fatalf("select headers: %v", err)
	}
	if gotHeaders != "" {
		t.Fatalf("expected default headers empty, got %q", gotHeaders)
	}

	app := &App{db: db}
	if _, err := db.Exec(`INSERT INTO history (provider, model, prompt_tokens, completion_tokens, total_tokens, latency_ms, status) VALUES ('openai','gpt-4o',10,5,15,100,'SUCCESS')`); err != nil {
		t.Fatalf("insert: %v", err)
	}
	hist := app.GetHistory()
	if len(hist) != 1 {
		t.Fatalf("expected 1 history row, got %d", len(hist))
	}
	if hist[0].Provider != "openai" {
		t.Fatalf("provider mismatch: %s", hist[0].Provider)
	}
	if hist[0].Timestamp == "" {
		t.Fatalf("timestamp empty")
	}
	if !strings.HasSuffix(hist[0].Timestamp, "Z") {
		t.Fatalf("expected Z-suffixed ISO timestamp, got %q", hist[0].Timestamp)
	}
}

func TestConvertToolsToAnthropic(t *testing.T) {
	in := json.RawMessage(`[{"type":"function","function":{"name":"get_weather","description":"x","parameters":{"type":"object"}}}]`)
	out, ok := convertToolsToAnthropic(in)
	if !ok {
		t.Fatalf("convert returned not ok")
	}
	s := string(out)
	if !strings.Contains(s, `"input_schema"`) {
		t.Fatalf("expected input_schema, got %s", s)
	}
	if strings.Contains(s, `"function"`) {
		t.Fatalf("should not contain function wrapper: %s", s)
	}
}

func TestMaskToken(t *testing.T) {
	got := maskToken("sk-abcdefghijklmnop")
	if len(got) == 0 || got == "sk-abcdefghijklmnop" {
		t.Fatalf("mask failed: %s", got)
	}
}