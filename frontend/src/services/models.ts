// Endpoint provider dan daftar modelnya. Nama model TIDAK di-hardcode: daftar
// selalu berasal dari endpoint /models provider. Hasil terakhir disimpan di
// localStorage agar tersedia saat aplikasi dibuka sebelum API key diisi.

export type ProviderFormat = 'openai' | 'anthropic' | 'google';

export const builtinProviders: Record<string, { label: string, url: string, format: ProviderFormat }> = {
  openai: { label: 'OpenAI', url: 'https://api.openai.com/v1/chat/completions', format: 'openai' },
  anthropic: { label: 'Anthropic', url: 'https://api.anthropic.com/v1/messages', format: 'anthropic' },
  google: { label: 'Google (Gemini)', url: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', format: 'google' },
};

export function isBuiltin(provider: string): boolean {
  return Object.prototype.hasOwnProperty.call(builtinProviders, provider);
}

// normalizeChatUrl melengkapi base URL (`/v1`, atau `/openai` milik Gemini)
// menjadi endpoint chat sesuai format provider.
export function normalizeChatUrl(url: string, format: string): string {
  const u = (url || '').trim();
  const base = u.replace(/\/+$/, '');
  if (!/\/(v1|openai)$/.test(base)) return u;
  return base + (format === 'anthropic' ? '/messages' : '/chat/completions');
}

// modelEndpointFrom menurunkan endpoint /models dari URL chat maupun base URL.
export function modelEndpointFrom(url: string, format: string): string {
  let u = (url || '').trim().replace(/\/+$/, '').replace(/\/(chat\/completions|messages)$/, '');
  if (!u.endsWith('/models')) u += '/models';
  // Default Anthropic hanya 20 model per halaman; 1000 adalah batas maksimum.
  return format === 'anthropic' ? u + '?limit=1000' : u;
}

// parseModelList membaca respons /models menjadi daftar ID unik, terbaru dulu
// bila provider menyertakan tanggal. Melempar error bila formatnya tak dikenal.
export function parseModelList(raw: string, format: string): string[] {
  const parsed = JSON.parse(raw);
  const list = Array.isArray(parsed) ? parsed : (parsed?.data ?? parsed?.models);
  if (!Array.isArray(list)) throw new Error("Format API tidak dikenali (tidak ada object 'data').");
  const time = (m: any): number => {
    const t = typeof m?.created === 'number' ? m.created * 1000 : Date.parse(m?.created_at);
    return Number.isFinite(t) ? t : 0;
  };
  const ids = list
    .map((m: any) => ({ id: String((typeof m === 'string' ? m : m?.id ?? m?.name) ?? '').trim(), t: time(m) }))
    .sort((a, b) => b.t - a.t)
    // Gemini mengembalikan "models/<id>", sedangkan request memakai "<id>".
    .map(m => (format === 'google' ? m.id.replace(/^models\//, '') : m.id))
    .filter(Boolean);
  if (!ids.length) throw new Error('Provider mengembalikan daftar model kosong.');
  return [...new Set(ids)];
}

// Harga per token (USD). Hanya tersedia bila provider menyertakannya di /models
// (mis. OpenRouter: pricing.prompt / pricing.completion); tidak pernah ditebak.
export interface ModelPrice { in: number, out: number }

export function parseModelPrices(raw: string): Record<string, ModelPrice> {
  const parsed = JSON.parse(raw);
  const list = Array.isArray(parsed) ? parsed : (parsed?.data ?? []);
  const prices: Record<string, ModelPrice> = {};
  if (!Array.isArray(list)) return prices;
  for (const m of list) {
    if (m?.pricing?.prompt == null || m?.pricing?.completion == null) continue;
    const price = { in: Number(m.pricing.prompt), out: Number(m.pricing.completion) };
    if (m.id && price.in >= 0 && price.out >= 0) prices[m.id] = price;
  }
  return prices;
}

// estimateCost mengembalikan null bila harga atau jumlah token tidak diketahui,
// agar "tidak tahu" tidak tampil sebagai $0.
export function estimateCost(price: ModelPrice | undefined, promptTokens: number, completionTokens: number): number | null {
  if (!price || promptTokens + completionTokens <= 0) return null;
  return promptTokens * price.in + completionTokens * price.out;
}

// --- Cache daftar & model terakhir dipilih, per provider ---

export const MODEL_CACHE_PREFIX = 'llmtester_models_';

interface ModelCache { ids: string[]; last: string; prices: Record<string, ModelPrice> }

function readCache(provider: string): ModelCache {
  try {
    const c = JSON.parse(localStorage.getItem(MODEL_CACHE_PREFIX + provider) || '{}');
    return {
      ids: Array.isArray(c?.ids) ? c.ids.filter((x: unknown) => typeof x === 'string') : [],
      last: typeof c?.last === 'string' ? c.last : '',
      prices: c?.prices && typeof c.prices === 'object' ? c.prices : {},
    };
  } catch { return { ids: [], last: '', prices: {} }; }
}

function writeCache(provider: string, patch: Partial<ModelCache>): void {
  try {
    localStorage.setItem(MODEL_CACHE_PREFIX + provider, JSON.stringify({ ...readCache(provider), ...patch }));
  } catch { /* penyimpanan penuh / tidak tersedia: daftar hanya tidak tersimpan */ }
}

export const cachedModels = (provider: string): string[] => readCache(provider).ids;
export const lastModel = (provider: string): string => readCache(provider).last;
export const saveModels = (provider: string, ids: string[], prices: Record<string, ModelPrice> = {}): void => writeCache(provider, { ids, prices });
export const modelPrice = (provider: string, model: string): ModelPrice | undefined => readCache(provider).prices[model];
export const rememberModel = (provider: string, last: string): void => writeCache(provider, { last });
export const forgetModels = (provider: string): void => localStorage.removeItem(MODEL_CACHE_PREFIX + provider);
