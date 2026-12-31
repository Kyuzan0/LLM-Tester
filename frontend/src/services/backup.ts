// Penyusunan dan pembacaan file backup (Export / Import Data).
// Murni tanpa DOM maupun akses backend agar mudah diuji (lihat tests/).

export interface BackupHeader { key: string; value: string }

export interface BackupPreset {
  name: string;
  provider: string;
  url: string;
  model: string;
  system_prompt: string;
  temperature: number;
  max_tokens: number;
  top_p: number;
  stop_sequences: string;
  tools_json: string;
}

export interface ParsedBackup {
  providers: any[];
  presets: BackupPreset[];
  skipped: number; // entri rusak yang tidak bisa dipulihkan
  settings: Record<string, unknown> | null;
  compareSettings: Record<string, unknown> | null;
}

function isObject(v: unknown): v is Record<string, any> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function parseHeaders(raw: unknown): BackupHeader[] {
  try {
    const arr = JSON.parse(String(raw || '[]'));
    return Array.isArray(arr) ? arr.filter(isObject) as BackupHeader[] : [];
  } catch { return []; }
}

// presetListFrom menerima array preset maupun respons LoadPresets
// ({success, data: "<json>"}), bentuk yang juga tersimpan di backup lama.
// Melempar error bila gagal dibaca, agar tidak disangka "tidak ada preset".
export function presetListFrom(value: unknown): any[] {
  if (value === undefined || value === null) return [];
  if (Array.isArray(value)) return value;
  if (isObject(value)) {
    if (value.success === false) throw new Error(value.error || 'preset gagal dibaca');
    const list = typeof value.data === 'string' ? JSON.parse(value.data || '[]') : value.data;
    if (list === null || list === undefined) return [];
    if (Array.isArray(list)) return list;
  }
  throw new Error('format preset tidak dikenali');
}

// withoutSecrets mengosongkan API key dan nilai header kustom. Nama header
// dipertahankan agar terlihat mana yang perlu diisi ulang.
export function withoutSecrets(provider: any): any {
  const headers = parseHeaders(provider.headers);
  return {
    ...provider,
    api_key: '',
    headers: headers.length ? JSON.stringify(headers.map(h => ({ ...h, value: '' }))) : '',
  };
}

// keepExistingHeaders mengisi nilai header kosong dari provider yang sudah ada,
// agar import backup tanpa rahasia tidak menghapus nilai yang tersimpan.
// (API key kosong sudah dipertahankan oleh SaveProvider di backend.)
export function keepExistingHeaders(incoming: any, existing: any | undefined): any {
  if (!existing) return incoming;
  const old = new Map(parseHeaders(existing.headers).map(h => [String(h.key).toLowerCase(), h.value]));
  const headers = parseHeaders(incoming.headers);
  if (!headers.length) return incoming;
  return {
    ...incoming,
    headers: JSON.stringify(headers.map(h => ({ ...h, value: h.value || old.get(String(h.key).toLowerCase()) || '' }))),
  };
}

export function buildBackup(input: {
  version: string; providers: any[] | null; presets: any[];
  settings: unknown; compareSettings: unknown; includeSecrets: boolean;
}) {
  const providers = input.providers || [];
  return {
    version: input.version,
    exportedAt: new Date().toISOString(),
    includesSecrets: input.includeSecrets,
    providers: input.includeSecrets ? providers : providers.map(withoutSecrets),
    presets: input.presets,
    settings: input.settings,
    compareSettings: input.compareSettings,
  };
}

function num(v: unknown, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

function normalizePreset(p: any): BackupPreset | null {
  if (!isObject(p) || typeof p.name !== 'string' || !p.name.trim()) return null;
  const str = (v: unknown) => (typeof v === 'string' ? v : '');
  return {
    name: p.name, provider: str(p.provider), url: str(p.url), model: str(p.model),
    system_prompt: str(p.system_prompt),
    temperature: num(p.temperature, 0.7),
    max_tokens: Math.trunc(num(p.max_tokens, 1024)), // backend menuntut integer
    top_p: num(p.top_p, 1),
    stop_sequences: str(p.stop_sequences), tools_json: str(p.tools_json),
  };
}

export function parseBackup(text: string): ParsedBackup {
  const data = JSON.parse(text);
  if (!isObject(data) || (!data.providers && !data.presets)) {
    throw new Error('File tidak valid: tidak ada data provider atau preset.');
  }
  const rawProviders: any[] = Array.isArray(data.providers) ? data.providers : [];
  const providers = rawProviders.filter(p => isObject(p) && typeof p.id === 'string' && p.id !== '');
  const rawPresets = presetListFrom(data.presets);
  const presets = rawPresets.map(normalizePreset).filter((p): p is BackupPreset => p !== null);

  // Backup <= 1.7.x keliru mengisi compareSettings dengan Default Parameters;
  // kenali dari field yang tidak pernah dimiliki pengaturan Compare.
  let compareSettings = isObject(data.compareSettings) ? data.compareSettings : null;
  if (compareSettings && ('temperature' in compareSettings || 'topP' in compareSettings)) compareSettings = null;

  return {
    providers, presets,
    skipped: rawProviders.length - providers.length + rawPresets.length - presets.length,
    settings: isObject(data.settings) ? data.settings : null,
    compareSettings,
  };
}
