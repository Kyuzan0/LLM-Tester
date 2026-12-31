package main

import (
	"errors"
	"testing"

	"github.com/zalando/go-keyring"
)

// isolateSecrets mengganti keyring OS dengan mock dan mengarahkan config dir
// ke folder sementara, agar kunci milik pengguna tidak pernah tersentuh.
func isolateSecrets(t *testing.T) {
	t.Helper()
	dir := t.TempDir()
	for _, env := range []string{"APPDATA", "XDG_CONFIG_HOME", "HOME"} {
		t.Setenv(env, dir)
	}
	keyring.MockInit()
	cachedKey = nil
	t.Cleanup(func() {
		keyring.MockInit()
		cachedKey = nil
	})
}

func providerApp(t *testing.T) *App {
	t.Helper()
	db := openTestDB(t)
	t.Cleanup(func() { db.Close() })
	if err := runMigrations(db); err != nil {
		t.Fatal(err)
	}
	return &App{db: db}
}

func TestKeyringOutageKeepsStoredKeys(t *testing.T) {
	isolateSecrets(t)
	a := providerApp(t)
	if !a.SaveProvider(Provider{ID: "prov_1", Name: "P", APIKey: "sk-lama"}) {
		t.Fatal("simpan awal gagal")
	}
	original, err := keyring.Get(keyringService, keyringAccount)
	if err != nil {
		t.Fatal(err)
	}

	// Aplikasi dibuka ulang saat keyring terkunci.
	cachedKey = nil
	keyring.MockInitWithError(errors.New("keyring terkunci"))
	p := a.GetProviders()[0]
	if p.APIKey != "" {
		t.Fatalf("ciphertext bocor sebagai API key: %q", p.APIKey)
	}
	p.Name = "P2"
	if !a.SaveProvider(p) { // simpan ulang dengan key kosong
		t.Fatal("simpan saat keyring gagal")
	}
	if !a.SaveProvider(Provider{ID: "prov_2", Name: "Q", APIKey: "sk-baru"}) {
		t.Fatal("fallback file seharusnya tetap bisa dipakai")
	}
	if got := a.GetProviders()[1].APIKey; got != "sk-baru" {
		t.Fatalf("key fallback = %q", got)
	}

	// Keyring pulih (tanpa restart): kedua key harus terbaca.
	keyring.MockInit()
	if err := keyring.Set(keyringService, keyringAccount, original); err != nil {
		t.Fatal(err)
	}
	got := a.GetProviders()
	if got[0].APIKey != "sk-lama" || got[1].APIKey != "sk-baru" {
		t.Fatalf("setelah pulih: %q, %q", got[0].APIKey, got[1].APIKey)
	}
}

func TestLegacyPlaintextKeyStillReadable(t *testing.T) {
	isolateSecrets(t)
	a := providerApp(t)
	if _, err := a.db.Exec(`INSERT INTO providers (id, name, api_key) VALUES ('prov_1', 'P', 'sk-plain-legacy')`); err != nil {
		t.Fatal(err)
	}
	for _, kerr := range []error{nil, errors.New("terkunci")} {
		if kerr != nil {
			keyring.MockInitWithError(kerr)
		}
		if got := a.GetProviders()[0].APIKey; got != "sk-plain-legacy" {
			t.Fatalf("keyring err=%v: key = %q", kerr, got)
		}
	}
}

func TestSaveProviderRefusesPlaintext(t *testing.T) {
	isolateSecrets(t)
	a := providerApp(t)
	keyring.MockInitWithError(errors.New("terkunci"))
	if err := writeSecureKeyFile("rusak"); err != nil {
		t.Fatal(err)
	}
	if a.SaveProvider(Provider{ID: "prov_1", Name: "P", APIKey: "sk-rahasia"}) {
		t.Fatal("SaveProvider harus gagal bila enkripsi gagal")
	}
	if n := len(a.GetProviders()); n != 0 {
		t.Fatalf("provider tersimpan: %d", n)
	}
}
