package main

import (
	"context"
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"database/sql"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"

	_ "modernc.org/sqlite"
	"github.com/zalando/go-keyring"
)

// --- Penyimpanan aman API key ---

const (
	keyringService  = "LLM Tester"
	keyringAccount  = "storage-master-key"
	keyringFallback = "storage-master-key-file"
)

var (
	secretMu  sync.Mutex
	cachedKey []byte
)

// errKeyringUnavailable menandai kegagalan MEMBACA keyring (bukan "tidak ada"),
// sehingga kunci yang asli mungkin masih ada tetapi sedang tak terjangkau.
var errKeyringUnavailable = errors.New("keyring OS tidak dapat dibaca")

// parseMasterKey mengurai kunci 32-byte yang disimpan sebagai hex.
func parseMasterKey(secret string) ([]byte, bool) {
	buf, err := hex.DecodeString(strings.TrimSpace(secret))
	if err != nil || len(buf) != 32 {
		return nil, false
	}
	return buf, true
}

// readKeyringKey membaca kunci dari keyring. Hasil (nil, nil) berarti keyring
// berfungsi tetapi belum menyimpan kunci yang valid.
func readKeyringKey() ([]byte, error) {
	secret, err := keyring.Get(keyringService, keyringAccount)
	if errors.Is(err, keyring.ErrNotFound) {
		return nil, nil
	}
	if err != nil {
		return nil, fmt.Errorf("%w: %v", errKeyringUnavailable, err)
	}
	key, _ := parseMasterKey(secret)
	return key, nil
}

// readFileKey membaca kunci fallback; (nil, nil) bila file belum ada.
func readFileKey() ([]byte, error) {
	path, err := secureKeyPath()
	if err != nil {
		return nil, err
	}
	data, err := os.ReadFile(path)
	if errors.Is(err, os.ErrNotExist) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	key, ok := parseMasterKey(string(data))
	if !ok {
		return nil, fmt.Errorf("file kunci fallback rusak: %s", path)
	}
	return key, nil
}

// masterKey mendapatkan kunci enkripsi 32-byte. Prioritas: OS keyring.
// Bila keyring tidak tersedia (mis. headless), fallback ke file dengan mode 0600.
// Bila keyring gagal dibaca, isinya TIDAK ditimpa: kunci lama di sana masih
// dibutuhkan untuk membuka API key yang sudah tersimpan.
func masterKey() ([]byte, error) {
	secretMu.Lock()
	defer secretMu.Unlock()
	if len(cachedKey) > 0 {
		return cachedKey, nil
	}

	key, keyringErr := readKeyringKey()
	if key != nil {
		cachedKey = key
		return key, nil
	}
	key, err := readFileKey()
	if err != nil {
		return nil, err
	}
	if key != nil {
		// Jangan di-cache saat keyring gagal, agar kunci keyring dipakai
		// lagi begitu keyring pulih.
		if keyringErr == nil {
			cachedKey = key
		}
		return key, nil
	}

	// Buat kunci baru bila belum ada.
	key = make([]byte, 32)
	if _, err := rand.Read(key); err != nil {
		return nil, err
	}
	encoded := hex.EncodeToString(key)
	if keyringErr != nil {
		log.Printf("%v; memakai file kunci fallback", keyringErr)
		if err := writeSecureKeyFile(encoded); err != nil {
			return nil, err
		}
		return key, nil
	}
	if err := keyring.Set(keyringService, keyringAccount, encoded); err != nil {
		if werr := writeSecureKeyFile(encoded); werr != nil {
			return nil, werr
		}
	}
	cachedKey = key
	return key, nil
}

// decryptionKeys mengembalikan semua kunci yang mungkin dipakai saat enkripsi
// (keyring lalu file fallback) tanpa pernah membuat kunci baru.
func decryptionKeys() ([][]byte, error) {
	secretMu.Lock()
	defer secretMu.Unlock()
	var keys [][]byte
	var keyringErr error
	if len(cachedKey) > 0 {
		keys = append(keys, cachedKey)
	} else {
		var key []byte
		if key, keyringErr = readKeyringKey(); key != nil {
			cachedKey = key
			keys = append(keys, key)
		}
	}
	fileKey, err := readFileKey()
	if err != nil {
		log.Printf("Gagal membaca kunci fallback: %v", err)
	} else if fileKey != nil {
		keys = append(keys, fileKey)
	}
	return keys, keyringErr
}

func secureKeyPath() (string, error) {
	configDir, err := os.UserConfigDir()
	if err != nil {
		return "", err
	}
	dir := filepath.Join(configDir, "LLMTester")
	if err := os.MkdirAll(dir, 0755); err != nil {
		return "", err
	}
	return filepath.Join(dir, keyringFallback), nil
}

func writeSecureKeyFile(encoded string) error {
	path, err := secureKeyPath()
	if err != nil {
		return err
	}
	return os.WriteFile(path, []byte(encoded), 0o600)
}

// encryptSecret mengenkripsi teks biasa menjadi base64(nonce||ciphertext).
func encryptSecret(plain string) (string, error) {
	if plain == "" {
		return "", nil
	}
	key, err := masterKey()
	if err != nil {
		return "", err
	}
	block, err := aes.NewCipher(key)
	if err != nil {
		return "", err
	}
	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return "", err
	}
	nonce := make([]byte, gcm.NonceSize())
	if _, err := rand.Read(nonce); err != nil {
		return "", err
	}
	out := gcm.Seal(nonce, nonce, []byte(plain), nil)
	return base64.RawStdEncoding.EncodeToString(out), nil
}

// looksEncrypted memeriksa apakah nilai berbentuk keluaran encryptSecret:
// base64 dari nonce (12) + minimal 1 byte isi + tag GCM (16).
func looksEncrypted(value string) bool {
	data, err := base64.RawStdEncoding.DecodeString(value)
	return err == nil && len(data) >= 12+1+16
}

// openSecret membuka nonce||ciphertext dengan satu kunci.
func openSecret(key, data []byte) (string, error) {
	block, err := aes.NewCipher(key)
	if err != nil {
		return "", err
	}
	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return "", err
	}
	ns := gcm.NonceSize()
	if len(data) < ns {
		return "", fmt.Errorf("ciphertext terlalu pendek")
	}
	plain, err := gcm.Open(nil, data[:ns], data[ns:], nil)
	if err != nil {
		return "", err
	}
	return string(plain), nil
}

// decryptSecret membalikkan encryptSecret. Error membungkus
// errKeyringUnavailable bila kegagalan mungkin hanya karena keyring tak terbaca.
func decryptSecret(encoded string) (string, error) {
	if encoded == "" {
		return "", nil
	}
	data, err := base64.RawStdEncoding.DecodeString(encoded)
	if err != nil {
		return "", err
	}
	keys, keyringErr := decryptionKeys()
	for _, key := range keys {
		if plain, err := openSecret(key, data); err == nil {
			return plain, nil
		}
	}
	if keyringErr != nil {
		return "", keyringErr
	}
	return "", errors.New("tidak ada kunci yang cocok untuk membuka secret")
}

// App struct
type App struct {
	ctx      context.Context
	db       *sql.DB
	presetMu sync.Mutex // melindungi operasi baca-ubah-tulis presets.json

	tweakMu sync.Mutex
	tweaks  map[string]paramTweaks // penyesuaian parameter per URL+model

	streamMu sync.Mutex
	streams  map[string]context.CancelFunc // stream Compare yang sedang berjalan
}

// httpClient dipakai untuk semua panggilan keluar, memiliki timeout agar
// request ke endpoint yang menggantung tidak memblokir aplikasi selamanya.
var httpClient = &http.Client{Timeout: 120 * time.Second}

// streamHTTPClient dipakai khusus untuk respons streaming (Compare).
// Sengaja TANPA Client.Timeout karena timeout itu membatasi TOTAL waktu
// termasuk membaca body — stream kode panjang akan terpotong di tengah
// ("context deadline exceeded while reading body"). Sebagai gantinya,
// ResponseHeaderTimeout menjaga agar endpoint mati tetap gagal cepat.
var streamHTTPClient = &http.Client{
	Transport: &http.Transport{
		ResponseHeaderTimeout: 60 * time.Second,
		TLSHandshakeTimeout:   10 * time.Second,
	},
}

// NewApp creates a new App application struct
func NewApp() *App {
	return &App{}
}

// startup is called when the app starts. The context is saved
// so we can call the runtime methods
func (a *App) startup(ctx context.Context) {
	a.ctx = ctx
	a.initDB()
	// Ekspose backend sebagai HTTP lokal untuk mode web/dev (loopback).
	// No-op pada build produksi (lihat harness_prod.go).
	a.startHarnessServer()
}

func (a *App) initDB() {
	configDir, err := os.UserConfigDir()
	if err != nil {
		log.Printf("Failed to get config dir: %v", err)
		return
	}
	dir := filepath.Join(configDir, "LLMTester")
	if err := os.MkdirAll(dir, 0755); err != nil {
		log.Printf("Failed to create config dir: %v", err)
		return
	}

	dbPath := filepath.Join(dir, "llmtester.db")
	db, err := sql.Open("sqlite", dbPath)
	if err != nil {
		log.Printf("Failed to open DB: %v", err)
		return
	}
	db.SetMaxOpenConns(1)
	for _, pragma := range []string{
		"PRAGMA journal_mode=WAL;",
		"PRAGMA busy_timeout=5000;",
		"PRAGMA synchronous=NORMAL;",
	} {
		if _, perr := db.Exec(pragma); perr != nil {
			log.Printf("Failed to set pragma %q: %v", pragma, perr)
		}
	}
	// Pastikan koneksi benar-benar valid sebelum menyimpan ke App.
	if err := db.Ping(); err != nil {
		log.Printf("Failed to ping DB: %v", err)
		return
	}

	if err := runMigrations(db); err != nil {
		log.Printf("Failed to migrate DB: %v", err)
	}
	a.db = db
}

// runMigrations menyiapkan schema dan melakukan upgrade bertahap.
// Versi dikontrol lewat PRAGMA user_version dan bersifat idempoten.
func runMigrations(db *sql.DB) error {
	var userVersion int
	if err := db.QueryRow(`PRAGMA user_version`).Scan(&userVersion); err != nil {
		return err
	}

	migrations := []struct {
		version int
		query   []string
	}{
		{
			version: 1,
			query: []string{
				`CREATE TABLE IF NOT EXISTS history (
					id INTEGER PRIMARY KEY AUTOINCREMENT,
					timestamp TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
					provider TEXT,
					model TEXT,
					prompt_tokens INTEGER,
					completion_tokens INTEGER,
					total_tokens INTEGER,
					latency_ms INTEGER,
					status TEXT,
					error TEXT
				);`,
				`CREATE TABLE IF NOT EXISTS providers (
					id TEXT PRIMARY KEY,
					name TEXT,
					api_url TEXT,
					api_key TEXT,
					models TEXT
				);`,
				`CREATE TABLE IF NOT EXISTS http_logs (
					id INTEGER PRIMARY KEY AUTOINCREMENT,
					timestamp TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
					provider TEXT,
					model TEXT,
					method TEXT,
					url TEXT,
					status_code INTEGER,
					latency_ms INTEGER,
					request_headers TEXT,
					request_body TEXT,
					response_body TEXT
				);`,
			},
		},
		{
			// Konversi timestamp lama (DATETIME UTC tanpa zona) menjadi ISO-8601
			// dengan penanda Z agar frontend mem-parse sebagai UTC yang benar.
			version: 2,
			query: []string{
				`UPDATE history SET timestamp = strftime('%Y-%m-%dT%H:%M:%fZ', timestamp) WHERE timestamp NOT LIKE '%Z' AND timestamp IS NOT NULL;`,
				`UPDATE http_logs SET timestamp = strftime('%Y-%m-%dT%H:%M:%fZ', timestamp) WHERE timestamp NOT LIKE '%Z' AND timestamp IS NOT NULL;`,
			},
		},
		{
			// Tambahkan kolom format untuk provider custom. Sebelumnya format
			// tidak pernah disimpan sehingga semua provider custom diperlakukan
			// sebagai OpenAI. Kolom baru default 'openai' untuk row eksisting.
			version: 3,
			query: []string{
				`ALTER TABLE providers ADD COLUMN format TEXT NOT NULL DEFAULT 'openai';`,
			},
		},
		{
			// Tambahkan kolom headers untuk custom HTTP headers (JSON array of
			// {key,value} pairs). Diperlukan untuk proxy/endpoint yang memerlukan
			// header khusus (mis. x-api-key custom, pengalihan model, dll).
			version: 4,
			query: []string{
				`ALTER TABLE providers ADD COLUMN headers TEXT NOT NULL DEFAULT '';`,
			},
		},
	}

	for _, m := range migrations {
		if userVersion >= m.version {
			continue
		}
		if err := applyMigration(db, m.version, m.query); err != nil {
			return err
		}
	}
	return nil
}

// applyMigration menjalankan satu revisi beserta kenaikan versinya dalam satu
// transaksi, sehingga proses yang terputus tidak meninggalkan skema setengah jadi.
func applyMigration(db *sql.DB, version int, queries []string) error {
	tx, err := db.Begin()
	if err != nil {
		return fmt.Errorf("migration v%d: %v", version, err)
	}
	defer tx.Rollback()
	for _, q := range queries {
		// Kolom yang sudah ada berarti revisi ini pernah terputus di versi
		// aplikasi lama (sebelum memakai transaksi); aman untuk dilanjutkan.
		if _, err := tx.Exec(q); err != nil && !strings.Contains(err.Error(), "duplicate column name") {
			return fmt.Errorf("migration v%d: %v", version, err)
		}
	}
	if _, err := tx.Exec(fmt.Sprintf(`PRAGMA user_version = %d`, version)); err != nil {
		return fmt.Errorf("set user_version %d: %v", version, err)
	}
	if err := tx.Commit(); err != nil {
		return fmt.Errorf("migration v%d: %v", version, err)
	}
	return nil
}

type Message struct {
	Role       string          `json:"role"`
	Content    string          `json:"content"`
	ToolCalls  json.RawMessage `json:"tool_calls,omitempty"`
	ToolCallID string          `json:"tool_call_id,omitempty"`
	Name       string          `json:"name,omitempty"`
}

type LLMResponse struct {
	Success bool   `json:"success"`
	Data    string `json:"data"`
	Error   string `json:"error"`
	// Notes berisi hal yang perlu diketahui pengguna walau operasi berhasil.
	Notes []string `json:"notes,omitempty"`
}

// convertToolsToAnthropic mengonversi array tools format OpenAI
// [{ "type":"function", "function":{ "name","description","parameters" } }]
// menjadi format Anthropic [{ "name","description","input_schema" }].
// Mengembalikan (hasil, true) bila input valid, atau (nilai asli, false).
func convertToolsToAnthropic(raw json.RawMessage) (json.RawMessage, bool) {
	var tools []map[string]interface{}
	if err := json.Unmarshal(raw, &tools); err != nil {
		return raw, false
	}
	converted := make([]map[string]interface{}, 0, len(tools))
	for _, t := range tools {
		if t == nil {
			continue
		}
		fn, ok := t["function"].(map[string]interface{})
		if !ok {
			// Sudah berbentuk Anthropic ("name" di top-level) — lewati begitu saja.
			if _, hasName := t["name"].(string); hasName {
				converted = append(converted, t)
			}
			continue
		}
		anthropicTool := map[string]interface{}{}
		if name, ok := fn["name"].(string); ok {
			anthropicTool["name"] = name
		}
		if desc, ok := fn["description"].(string); ok {
			anthropicTool["description"] = desc
		}
		if params, ok := fn["parameters"]; ok {
			anthropicTool["input_schema"] = params
		}
		if _, ok := anthropicTool["name"]; ok {
			converted = append(converted, anthropicTool)
		}
	}
	out, err := json.Marshal(converted)
	if err != nil {
		return raw, false
	}
	return out, true
}

// SendRequest sends a request to the LLM API and returns the raw JSON response
func (a *App) SendRequest(provider string, url string, token string, model string, systemPrompt string, messagesJSON string, temp float64, maxTokens int, topP float64, toolsJSON string, stopSequences string) LLMResponse {
	isAnthropic := a.resolveProviderFormat(provider) == "anthropic"
	customHeaders := a.providerCustomHeaders(provider) // butuh ID, bukan nama tampilan
	name := a.providerDisplayName(provider)
	log.Printf("[SendRequest] Provider: %s, URL: %s, Model: %s", name, url, model)

	ctx := a.ctx
	if ctx == nil {
		ctx = context.Background()
	}
	x, err := a.postChat(ctx, httpClient, streamParams{
		Provider: provider, URL: url, Token: token, Model: model,
		SystemPrompt: systemPrompt, MessagesJSON: messagesJSON, Temp: temp,
		MaxTokens: maxTokens, TopP: topP, ToolsJSON: toolsJSON, StopSequences: stopSequences,
	}, name, isAnthropic, false, customHeaders)
	if err != nil {
		if x.headers == "" { // gagal sebelum ada yang dikirim
			return LLMResponse{Success: false, Error: err.Error()}
		}
		latency := int(time.Since(x.start).Milliseconds())
		a.insertHttpLog(name, model, "POST", url, 0, latency, x.headers, string(x.body), err.Error())
		a.logHistory(name, model, 0, 0, 0, latency, "ERROR", err.Error())
		return LLMResponse{Success: false, Error: fmt.Sprintf("Request failed: %v", err)}
	}
	defer x.resp.Body.Close()

	bodyBytes, err := io.ReadAll(x.resp.Body)
	// Diukur setelah body selesai dibaca: header bisa tiba jauh lebih dulu.
	latency := int(time.Since(x.start).Milliseconds())
	if err != nil {
		a.insertHttpLog(name, model, "POST", url, x.resp.StatusCode, latency, x.headers, string(x.body), err.Error())
		a.logHistory(name, model, 0, 0, 0, latency, "ERROR", err.Error())
		return LLMResponse{Success: false, Error: fmt.Sprintf("Failed to read response: %v", err)}
	}
	log.Printf("[SendRequest] Response Status: %d, Body Length: %d", x.resp.StatusCode, len(bodyBytes))
	a.insertHttpLog(name, model, "POST", url, x.resp.StatusCode, latency, x.headers, string(x.body), string(bodyBytes))

	if x.resp.StatusCode >= 400 {
		a.logHistory(name, model, 0, 0, 0, latency, fmt.Sprintf("HTTP_%d", x.resp.StatusCode), string(bodyBytes))
		return LLMResponse{Success: false, Error: fmt.Sprintf("HTTP Error %d: %s", x.resp.StatusCode, string(bodyBytes)), Data: string(bodyBytes), Notes: x.notes}
	}

	// Try to parse tokens
	promptTokens, compTokens, totalTokens := 0, 0, 0

	// Quick regex-free extraction for basic tokens
	var respObj map[string]interface{}
	if err := json.Unmarshal(bodyBytes, &respObj); err == nil {
		if usage, ok := respObj["usage"].(map[string]interface{}); ok {
			// OpenAI-style
			if pt, ok := usage["prompt_tokens"].(float64); ok {
				promptTokens = int(pt)
			}
			if ct, ok := usage["completion_tokens"].(float64); ok {
				compTokens = int(ct)
			}
			if tt, ok := usage["total_tokens"].(float64); ok {
				totalTokens = int(tt)
			}
			// Anthropic-style (input_tokens / output_tokens)
			if pt, ok := usage["input_tokens"].(float64); ok {
				promptTokens = int(pt)
			}
			if ct, ok := usage["output_tokens"].(float64); ok {
				compTokens = int(ct)
			}
			if totalTokens == 0 && (promptTokens > 0 || compTokens > 0) {
				totalTokens = promptTokens + compTokens
			}
		}
	}

	a.logHistory(name, model, promptTokens, compTokens, totalTokens, latency, "SUCCESS", "")
	return LLMResponse{Success: true, Data: string(bodyBytes), Notes: x.notes}
}

// FetchModels sends a GET request to the models endpoint.
// provider digunakan untuk menentukan skema autentikasi (Anthropic vs Bertanda).
func (a *App) FetchModels(provider string, url string, token string) LLMResponse {
	actualFormat := a.resolveProviderFormat(provider)
	// Dimuat sebelum `provider` diganti nama tampilan, karena pencarian butuh ID.
	customHeaders := a.providerCustomHeaders(provider)

	// Convert provider ID to provider Name for cleaner logging
	if strings.HasPrefix(provider, "custom_prov_") && a.db != nil {
		var name string
		dbID := strings.TrimPrefix(provider, "custom_")
		err := a.db.QueryRow(`SELECT name FROM providers WHERE id = ?`, dbID).Scan(&name)
		if err == nil && name != "" {
			provider = name
		}
	}
	token = strings.TrimSpace(strings.TrimPrefix(strings.TrimSpace(token), "Bearer "))
	token = strings.TrimSpace(strings.TrimPrefix(token, "bearer "))
	log.Printf("[FetchModels] Provider: %s, URL: %s, Token length: %d", provider, url, len(token))

	req, err := http.NewRequestWithContext(a.ctx, "GET", url, nil)
	if err != nil {
		log.Printf("[FetchModels] Error creating request: %v", err)
		return LLMResponse{Success: false, Error: fmt.Sprintf("Failed to create request: %v", err)}
	}

	req.Header.Set("Content-Type", "application/json")
	hdrs := "Content-Type: application/json\n"
	switch {
	case actualFormat == "anthropic" && token != "":
		req.Header.Set("x-api-key", token)
		req.Header.Set("anthropic-version", "2023-06-01")
		hdrs += "x-api-key: " + maskToken(token) + "\nanthropic-version: 2023-06-01"
	case token != "":
		req.Header.Set("Authorization", "Bearer "+token)
		hdrs += "Authorization: Bearer " + maskToken(token)
	default:
		hdrs += "Authorization: (none)"
	}
	hdrs += applyCustomHeaders(req, customHeaders)

	startTime := time.Now()
	resp, err := httpClient.Do(req)
	latency := int(time.Since(startTime).Milliseconds())
	if err != nil {
		log.Printf("[FetchModels] HTTP request failed: %v", err)
		a.insertHttpLog("fetch_models", "", "GET", url, 0, latency, hdrs, "", err.Error())
		return LLMResponse{Success: false, Error: fmt.Sprintf("Request failed: %v", err)}
	}
	defer resp.Body.Close()

	bodyBytes, err := io.ReadAll(resp.Body)
	if err != nil {
		log.Printf("[FetchModels] Failed to read response body: %v", err)
		return LLMResponse{Success: false, Error: fmt.Sprintf("Failed to read response: %v", err)}
	}

	log.Printf("[FetchModels] Response Status: %d, Body Length: %d", resp.StatusCode, len(bodyBytes))
	a.insertHttpLog("fetch_models", "", "GET", url, resp.StatusCode, latency, hdrs, "", string(bodyBytes))

	if resp.StatusCode >= 400 {
		return LLMResponse{Success: false, Error: fmt.Sprintf("HTTP Error %d: %s", resp.StatusCode, string(bodyBytes)), Data: string(bodyBytes)}
	}

	return LLMResponse{Success: true, Data: string(bodyBytes)}
}

// resolveProviderFormat looks up the format column from the database if provider is custom.
func (a *App) resolveProviderFormat(provider string) string {
	actualFormat := provider
	if strings.HasPrefix(provider, "custom_") {
		if a.db != nil {
			var pFormat sql.NullString
			// The frontend still uses 'custom_<id>' internally but id in DB is just '<id>'
			// Actually wait! In index.html, the ID generated is 'prov_...' or we store it directly?
			// The save logic uses p.ID. If they prefix it with 'custom_', we must match exactly.
			err := a.db.QueryRow("SELECT format FROM providers WHERE id = ?", strings.TrimPrefix(provider, "custom_")).Scan(&pFormat)
			if err == nil && pFormat.Valid && pFormat.String != "" {
				actualFormat = pFormat.String
			} else {
				actualFormat = "openai"
			}
		} else {
			actualFormat = "openai"
		}
	}
	return actualFormat
}

// --- History Tracking ---

func (a *App) logHistory(provider string, model string, promptTokens int, compTokens int, totalTokens int, latency int, status string, errMsg string) {
	if a.db == nil {
		return
	}

	query := `INSERT INTO history (provider, model, prompt_tokens, completion_tokens, total_tokens, latency_ms, status, error) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
	_, err := a.db.Exec(query, provider, model, promptTokens, compTokens, totalTokens, latency, status, errMsg)
	if err != nil {
		log.Printf("Error inserting history: %v", err)
		return
	}
	// Batasi jumlah baris history agar DB tidak membengkak tanpa batas.
	a.db.Exec(`DELETE FROM history WHERE id NOT IN (SELECT id FROM history ORDER BY id DESC LIMIT 1000)`)
}

type HistoryItem struct {
	ID               int    `json:"id"`
	Timestamp        string `json:"timestamp"`
	Provider         string `json:"provider"`
	Model            string `json:"model"`
	PromptTokens     int    `json:"prompt_tokens"`
	CompletionTokens int    `json:"completion_tokens"`
	TotalTokens      int    `json:"total_tokens"`
	LatencyMs        int    `json:"latency_ms"`
	Status           string `json:"status"`
	Error            string `json:"error"`
}

// GetHistory returns the most recent 100 requests
func (a *App) GetHistory() []HistoryItem {
	if a.db == nil {
		return []HistoryItem{}
	}

	rows, err := a.db.Query(`SELECT id, timestamp, provider, model, prompt_tokens, completion_tokens, total_tokens, latency_ms, status, error FROM history ORDER BY id DESC LIMIT 100`)
	if err != nil {
		log.Printf("Error fetching history: %v", err)
		return []HistoryItem{}
	}
	defer rows.Close()

	var history []HistoryItem
	for rows.Next() {
		var item HistoryItem
		var nullErr sql.NullString
		err := rows.Scan(&item.ID, &item.Timestamp, &item.Provider, &item.Model, &item.PromptTokens, &item.CompletionTokens, &item.TotalTokens, &item.LatencyMs, &item.Status, &nullErr)
		if err != nil {
			log.Printf("Error scanning history row: %v", err)
			continue
		}
		item.Error = nullErr.String
		history = append(history, item)
	}
	return history
}

// DeleteHistoryItem deletes a single history item by id
func (a *App) DeleteHistoryItem(id int) bool {
	if a.db == nil {
		return false
	}
	if _, err := a.db.Exec(`DELETE FROM history WHERE id = ?`, id); err != nil {
		log.Printf("Error deleting history item %d: %v", id, err)
		return false
	}
	return true
}

// ClearHistory deletes all history items
func (a *App) ClearHistory() bool {
	if a.db == nil {
		return false
	}
	if _, err := a.db.Exec(`DELETE FROM history`); err != nil {
		log.Printf("Error clearing history: %v", err)
		return false
	}
	return true
}

func maskToken(token string) string {
	t := strings.TrimSpace(token)
	if t == "" {
		return "(none)"
	}
	if len(t) > 12 {
		return t[:8] + "****" + t[len(t)-4:]
	}
	return strings.Repeat("*", len(t))
}

// providerCustomHeaders memuat custom headers (JSON array of {key,value})
// milik provider custom dari DB untuk diterapkan pada request keluar.
func (a *App) providerCustomHeaders(provider string) map[string]string {
	if !strings.HasPrefix(provider, "custom_") || a.db == nil {
		return map[string]string{}
	}
	var raw sql.NullString
	if err := a.db.QueryRow(`SELECT headers FROM providers WHERE id = ?`, strings.TrimPrefix(provider, "custom_")).Scan(&raw); err != nil {
		return map[string]string{}
	}
	rawStr := strings.TrimSpace(raw.String)
	if rawStr == "" {
		return map[string]string{}
	}
	var arr []struct {
		Key   string `json:"key"`
		Value string `json:"value"`
	}
	if err := json.Unmarshal([]byte(rawStr), &arr); err != nil {
		log.Printf("Parse custom headers provider %s: %v", provider, err)
		return map[string]string{}
	}
	out := make(map[string]string, len(arr))
	for _, h := range arr {
		k := strings.TrimSpace(h.Key)
		if k == "" {
			continue
		}
		out[k] = h.Value
	}
	return out
}

// applyCustomHeaders menyetel header kustom ke request (setelah auth standar,
// sehingga bisa meng-override Authorization bila pengguna mengelola auth via
// header) dan mengembalikan ringkasan bernilai termask untuk http_logs.
func applyCustomHeaders(req *http.Request, headers map[string]string) string {
	var sb strings.Builder
	for k, v := range headers {
		req.Header.Set(k, v)
		sb.WriteString("\n" + k + ": " + maskToken(v))
	}
	return sb.String()
}

// normalizeModelsJSON menormalkan kolom models agar selalu berupa JSON array.
// Data lama (comma-separated) dikonversi otomatis: "a, b" → [{"id":"a","name":"a","reasoning":false,"image":false}, ...].
// Data baru yang sudah JSON dilewatkan apa adanya.
func normalizeModelsJSON(raw string) string {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return "[]"
	}
	// Sudah JSON array.
	if strings.HasPrefix(raw, "[") {
		return raw
	}
	// Legacy comma-separated → JSON.
	var arr []map[string]interface{}
	for _, id := range strings.Split(raw, ",") {
		id = strings.TrimSpace(id)
		if id == "" {
			continue
		}
		arr = append(arr, map[string]interface{}{
			"id": id, "name": id, "reasoning": false, "image": false,
		})
	}
	out, err := json.Marshal(arr)
	if err != nil {
		return "[]"
	}
	return string(out)
}

func (a *App) insertHttpLog(provider string, model string, method string, url string, statusCode int, latencyMs int, requestHeaders string, requestBody string, responseBody string) {
	if a.db == nil {
		return
	}
	query := `INSERT INTO http_logs (provider, model, method, url, status_code, latency_ms, request_headers, request_body, response_body) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
	_, err := a.db.Exec(query, provider, model, method, url, statusCode, latencyMs, requestHeaders, requestBody, responseBody)
	if err != nil {
		log.Printf("Error inserting http log: %v", err)
		return
	}
	// Batasi jumlah baris http_logs agar DB tidak membengkak tanpa batas.
	a.db.Exec(`DELETE FROM http_logs WHERE id NOT IN (SELECT id FROM http_logs ORDER BY id DESC LIMIT 500)`)
}

type HttpLogItem struct {
	ID             int    `json:"id"`
	Timestamp      string `json:"timestamp"`
	Provider       string `json:"provider"`
	Model          string `json:"model"`
	Method         string `json:"method"`
	URL            string `json:"url"`
	StatusCode     int    `json:"status_code"`
	LatencyMs      int    `json:"latency_ms"`
	RequestHeaders string `json:"request_headers"`
	RequestBody    string `json:"request_body"`
	ResponseBody   string `json:"response_body"`
}

// GetHttpLogs returns the most recent HTTP request/response logs.
// Dicari tanpa body (headert/body) agar daftar ringan; body diambil via GetHttpLogDetail.
func (a *App) GetHttpLogs() []HttpLogItem {
	if a.db == nil {
		return []HttpLogItem{}
	}

	rows, err := a.db.Query(`SELECT id, timestamp, provider, model, method, url, status_code, latency_ms FROM http_logs ORDER BY id DESC LIMIT 200`)
	if err != nil {
		log.Printf("Error fetching http logs: %v", err)
		return []HttpLogItem{}
	}
	defer rows.Close()

	var logs []HttpLogItem
	for rows.Next() {
		var item HttpLogItem
		err := rows.Scan(&item.ID, &item.Timestamp, &item.Provider, &item.Model, &item.Method, &item.URL, &item.StatusCode, &item.LatencyMs)
		if err != nil {
			log.Printf("Error scanning http log row: %v", err)
			continue
		}
		logs = append(logs, item)
	}
	return logs
}

// GetHttpLogDetail mengambil satu baris lengkap (headers + body) berdasarkan id.
func (a *App) GetHttpLogDetail(id int) HttpLogItem {
	if a.db == nil {
		return HttpLogItem{}
	}
	var item HttpLogItem
	var hdr, req, res sql.NullString
	err := a.db.QueryRow(`SELECT id, timestamp, provider, model, method, url, status_code, latency_ms, request_headers, request_body, response_body FROM http_logs WHERE id = ?`, id).
		Scan(&item.ID, &item.Timestamp, &item.Provider, &item.Model, &item.Method, &item.URL, &item.StatusCode, &item.LatencyMs, &hdr, &req, &res)
	if err != nil {
		log.Printf("Error fetching http log detail %d: %v", id, err)
		return item
	}
	item.RequestHeaders = hdr.String
	item.RequestBody = req.String
	item.ResponseBody = res.String
	return item
}

// ClearHttpLogs deletes all HTTP logs
func (a *App) ClearHttpLogs() bool {
	if a.db == nil {
		return false
	}
	if _, err := a.db.Exec(`DELETE FROM http_logs`); err != nil {
		log.Printf("Error clearing http logs: %v", err)
		return false
	}
	return true
}

type DashboardStats struct {
	TotalRequests int     `json:"total_requests"`
	SuccessRate   float64 `json:"success_rate"`
	TotalTokens   int     `json:"total_tokens"`
	AvgLatency    int     `json:"avg_latency"`
}

// GetDashboardStats computes aggregate stats for the dashboard
func (a *App) GetDashboardStats() DashboardStats {
	if a.db == nil {
		return DashboardStats{}
	}

	var total, success, tokens, sumLatency int
	for _, q := range []string{
		`SELECT COUNT(*) FROM history`,
		`SELECT COUNT(*) FROM history WHERE status = 'SUCCESS'`,
		`SELECT COALESCE(SUM(total_tokens),0) FROM history`,
		`SELECT COALESCE(AVG(latency_ms),0) FROM history`,
	} {
		var out *int
		switch q {
		case `SELECT COUNT(*) FROM history`:
			out = &total
		case `SELECT COUNT(*) FROM history WHERE status = 'SUCCESS'`:
			out = &success
		case `SELECT COALESCE(SUM(total_tokens),0) FROM history`:
			out = &tokens
		case `SELECT COALESCE(AVG(latency_ms),0) FROM history`:
			out = &sumLatency
		}
		if err := a.db.QueryRow(q).Scan(out); err != nil {
			log.Printf("GetDashboardStats query %q: %v", q, err)
		}
	}

	var rate float64
	if total > 0 {
		rate = float64(success) / float64(total) * 100.0
	}

	return DashboardStats{
		TotalRequests: total,
		SuccessRate:   rate,
		TotalTokens:   tokens,
		AvgLatency:    sumLatency,
	}
}

// --- Provider Management ---

type Provider struct {
	ID      string `json:"id"`
	Name    string `json:"name"`
	APIURL  string `json:"api_url"`
	APIKey  string `json:"api_key"`
	Models  string `json:"models"` // comma separated
	Format  string `json:"format"`
	Headers string `json:"headers"` // JSON array of {key,value}
	// ClearKey menghapus API key tersimpan. Diperlukan karena APIKey kosong
	// berarti "pertahankan key lama" (lihat SaveProvider).
	ClearKey bool `json:"clear_key,omitempty"`
}

func (a *App) GetProviders() []Provider {
	if a.db == nil {
		return []Provider{}
	}

	rows, err := a.db.Query(`SELECT id, name, api_url, api_key, models, format, headers FROM providers ORDER BY name ASC`)
	if err != nil {
		log.Printf("Error fetching providers: %v", err)
		return []Provider{}
	}
	defer rows.Close()

	var providers []Provider
	for rows.Next() {
		var p Provider
		var u, k, m, f, h sql.NullString
		err := rows.Scan(&p.ID, &p.Name, &u, &k, &m, &f, &h)
		if err != nil {
			log.Printf("Error scanning provider row: %v", err)
			continue
		}
		p.APIURL = u.String
		p.APIKey = k.String
		p.Models = normalizeModelsJSON(m.String)
		p.Format = f.String
		p.Headers = h.String
		// Decrypt key bila tersimpan terenkripsi. Key lama (plaintext)
		// akan gagal di-decrypt dan dibiarkan apa adanya ­menjaga kompatibilitas.
		if p.APIKey != "" {
			if dec, derr := decryptSecret(p.APIKey); derr == nil {
				p.APIKey = dec
			} else if errors.Is(derr, errKeyringUnavailable) && looksEncrypted(p.APIKey) {
				// Jangan sodorkan ciphertext sebagai API key. Nilai kosong aman:
				// SaveProvider mempertahankan key di DB bila yang dikirim kosong.
				log.Printf("API key provider %s belum bisa dibuka: %v", p.ID, derr)
				p.APIKey = ""
			}
		}
		providers = append(providers, p)
	}
	return providers
}

func (a *App) SaveProvider(p Provider) bool {
	if a.db == nil {
		return false
	}

	// Enkripsi key sebelum disimpan ke DB bila ada nilai baru.
	encKey := p.APIKey
	if encKey != "" {
		encVal, err := encryptSecret(p.APIKey)
		if err != nil {
			// Jangan pernah menyimpan API key sebagai plaintext.
			log.Printf("Error encrypting provider key: %v", err)
			return false
		}
		encKey = encVal
	}

	// Normalkan format: kosong dianggap OpenAI agar tidak menghapus nilai lama.
	format := strings.TrimSpace(p.Format)
	if format == "" {
		format = "openai"
	}

	query := `INSERT INTO providers (id, name, api_url, api_key, models, format, headers) VALUES (?, ?, ?, ?, ?, ?, ?)
			  ON CONFLICT(id) DO UPDATE SET name=excluded.name, api_url=excluded.api_url, api_key=CASE WHEN ? THEN '' ELSE COALESCE(NULLIF(excluded.api_key,''), api_key) END, models=excluded.models, format=excluded.format, headers=excluded.headers`
	_, err := a.db.Exec(query, p.ID, p.Name, p.APIURL, encKey, p.Models, format, p.Headers, p.ClearKey && p.APIKey == "")
	if err != nil {
		log.Printf("Error saving provider: %v", err)
		return false
	}
	return true
}

func (a *App) DeleteProvider(id string) bool {
	if a.db == nil {
		return false
	}

	_, err := a.db.Exec(`DELETE FROM providers WHERE id = ?`, id)
	if err != nil {
		log.Printf("Error deleting provider: %v", err)
		return false
	}
	return true
}

// --- Preset Management ---

type Preset struct {
	Name          string  `json:"name"`
	Provider      string  `json:"provider"`
	URL           string  `json:"url"`
	Model         string  `json:"model"`
	SystemPrompt  string  `json:"system_prompt"`
	Temperature   float64 `json:"temperature"`
	MaxTokens     int     `json:"max_tokens"`
	TopP          float64 `json:"top_p"`
	StopSequences string  `json:"stop_sequences"`
	ToolsJSON     string  `json:"tools_json"`
}

func presetsFilePath() (string, error) {
	configDir, err := os.UserConfigDir()
	if err != nil {
		return "", err
	}
	dir := filepath.Join(configDir, "LLMTester")
	if err := os.MkdirAll(dir, 0755); err != nil {
		return "", err
	}
	return filepath.Join(dir, "presets.json"), nil
}

// atomicWriteFile menulis ke file sementara lalu menggantikan file asli dengan rename,
// sehingga proses yang crash di tengah tidak meninggalkan file korup.
func atomicWriteFile(path string, data []byte, perm os.FileMode) error {
	tmp := path + ".tmp"
	if err := os.WriteFile(tmp, data, perm); err != nil {
		return err
	}
	if err := os.Rename(tmp, path); err != nil {
		_ = os.Remove(tmp)
		return err
	}
	return nil
}

var errPresetsCorrupt = errors.New("presets.json rusak dan tidak dapat dibaca")

// readPresets membaca semua preset. File yang belum ada berarti kosong; file
// yang gagal dibaca adalah error, supaya isinya tidak tertimpa.
func readPresets(path string) ([]Preset, error) {
	data, err := os.ReadFile(path)
	if errors.Is(err, os.ErrNotExist) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	var presets []Preset
	if err := json.Unmarshal(data, &presets); err != nil {
		return nil, fmt.Errorf("%w: %v", errPresetsCorrupt, err)
	}
	return presets, nil
}

// SavePreset saves a named parameter preset
func (a *App) SavePreset(name string, provider string, url string, model string, systemPrompt string, temperature float64, maxTokens int, topP float64, stopSequences string, toolsJSON string) LLMResponse {
	path, err := presetsFilePath()
	if err != nil {
		return LLMResponse{Success: false, Error: err.Error()}
	}
	a.presetMu.Lock()
	defer a.presetMu.Unlock()

	var notes []string
	presets, err := readPresets(path)
	if errors.Is(err, errPresetsCorrupt) {
		// Amankan file rusak agar preset lama masih bisa diselamatkan manual.
		backup := filepath.Join(filepath.Dir(path), "presets.rusak-"+time.Now().Format("20060102-150405")+".json")
		if rerr := os.Rename(path, backup); rerr != nil {
			return LLMResponse{Success: false, Error: fmt.Sprintf("%v; gagal membuat cadangan: %v", err, rerr)}
		}
		notes = append(notes, "File preset lama rusak dan dipindahkan ke "+backup)
	} else if err != nil {
		return LLMResponse{Success: false, Error: err.Error()}
	}

	// Update existing or append
	updated := false
	for i, p := range presets {
		if p.Name == name {
			presets[i] = Preset{Name: name, Provider: provider, URL: url, Model: model, SystemPrompt: systemPrompt, Temperature: temperature, MaxTokens: maxTokens, TopP: topP, StopSequences: stopSequences, ToolsJSON: toolsJSON}
			updated = true
			break
		}
	}
	if !updated {
		presets = append(presets, Preset{Name: name, Provider: provider, URL: url, Model: model, SystemPrompt: systemPrompt, Temperature: temperature, MaxTokens: maxTokens, TopP: topP, StopSequences: stopSequences, ToolsJSON: toolsJSON})
	}

	data, err := json.MarshalIndent(presets, "", "  ")
	if err != nil {
		return LLMResponse{Success: false, Error: err.Error()}
	}
	if err := atomicWriteFile(path, data, 0644); err != nil {
		return LLMResponse{Success: false, Error: err.Error()}
	}
	log.Printf("[SavePreset] Saved preset: %s", name)
	return LLMResponse{Success: true, Data: "Preset saved", Notes: notes}
}

// LoadPresets returns all saved presets as JSON
func (a *App) LoadPresets() LLMResponse {
	path, err := presetsFilePath()
	if err != nil {
		return LLMResponse{Success: false, Error: err.Error()}
	}
	presets, err := readPresets(path)
	if err != nil {
		return LLMResponse{Success: false, Error: err.Error()}
	}
	if presets == nil {
		presets = []Preset{}
	}
	data, err := json.Marshal(presets)
	if err != nil {
		return LLMResponse{Success: false, Error: err.Error()}
	}
	return LLMResponse{Success: true, Data: string(data)}
}

// DeletePreset removes a preset by name
func (a *App) DeletePreset(name string) LLMResponse {
	path, err := presetsFilePath()
	if err != nil {
		return LLMResponse{Success: false, Error: err.Error()}
	}
	a.presetMu.Lock()
	defer a.presetMu.Unlock()
	presets, err := readPresets(path)
	if err != nil {
		return LLMResponse{Success: false, Error: err.Error()}
	}
	newPresets := []Preset{}
	for _, p := range presets {
		if p.Name != name {
			newPresets = append(newPresets, p)
		}
	}
	data, err := json.MarshalIndent(newPresets, "", "  ")
	if err != nil {
		return LLMResponse{Success: false, Error: err.Error()}
	}
	if err := atomicWriteFile(path, data, 0644); err != nil {
		return LLMResponse{Success: false, Error: err.Error()}
	}
	log.Printf("[DeletePreset] Deleted preset: %s", name)
	return LLMResponse{Success: true, Data: "Preset deleted"}
}
