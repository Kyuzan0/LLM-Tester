// Service layer yang mengabstraksi transport ke backend.
//
// - Saat berjalan di WebView2 (aplikasi Wails), `window.go.main.App` tersedia
//   dan seluruh panggilan pakai binder native.
// - Saat dibuka di browser eksternal (mode dev), binder tidak ada, sehingga
//   dipakai fetch ke HTTP harness (127.0.0.1:34721) yang dibungkus app backend.

import * as Binder from '../../wailsjs/go/main/App';
import * as runtime from '../../wailsjs/runtime/runtime';

export const HARNESS_URL = 'http://127.0.0.1:34721/api/rpc';

function hasBinder(): boolean {
  const g = (window as any)?.go?.main?.App;
  if (typeof g === 'undefined') return false;
  // Di browser eksternal, window.go disuntikkan Wails tetapi rawan race
  // hydration saat load; lebih stabil memakai harness HTTP (rpc).
  return isNativeWebView() && typeof g.SendRequest === 'function';
}

// isNativeWebView mendeteksi jembatan pesan milik webview asli, objek yang sama
// dengan yang dipakai ipc.js Wails. Jangan memakai navigator.userAgent: Wails
// hanya menambahkan "wails.io" ke header request, bukan ke nilai di JavaScript.
function isNativeWebView(): boolean {
  const w = window as any;
  return typeof w.chrome?.webview?.postMessage === 'function' // Windows
    || typeof w.webkit?.messageHandlers?.external?.postMessage === 'function'; // macOS/Linux
}

async function rpc<T = any>(method: string, args: any[] = []): Promise<T> {
  const resp = await fetch(HARNESS_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ method, args }),
  });
  const data = await resp.json();
  if (!data.ok) {
    throw new Error(data.error || 'Harness RPC error');
  }
  return data.result as T;
}

export async function sendRequest(
  provider: string, url: string, token: string, model: string,
  systemPrompt: string, messagesJSON: string, temp: number, maxTokens: number,
  topP: number, toolsJSON: string, stopSequences: string,
): Promise<any> {
  if (hasBinder()) {
    return Binder.SendRequest(provider, url, token, model, systemPrompt, messagesJSON, temp, maxTokens, topP, toolsJSON, stopSequences);
  }
  return rpc('SendRequest', [provider, url, token, model, systemPrompt, messagesJSON, temp, maxTokens, topP, toolsJSON, stopSequences]);
}

export async function fetchModels(provider: string, url: string, token: string): Promise<any> {
  if (hasBinder()) {
    return Binder.FetchModels(provider, url, token);
  }
  return rpc('FetchModels', [provider, url, token]);
}

export async function savePreset(
  name: string, provider: string, url: string, model: string,
  systemPrompt: string, temperature: number, maxTokens: number,
  topP: number, stopSequences: string, toolsJSON: string,
): Promise<any> {
  if (hasBinder()) {
    return Binder.SavePreset(name, provider, url, model, systemPrompt, temperature, maxTokens, topP, stopSequences, toolsJSON);
  }
  return rpc('SavePreset', [name, provider, url, model, systemPrompt, temperature, maxTokens, topP, stopSequences, toolsJSON]);
}

export async function loadPresets(): Promise<any> {
  if (hasBinder()) {
    return Binder.LoadPresets();
  }
  return rpc('LoadPresets');
}

export async function deletePreset(name: string): Promise<any> {
  if (hasBinder()) {
    return Binder.DeletePreset(name);
  }
  return rpc('DeletePreset', [name]);
}

export async function getHistory(): Promise<any[]> {
  if (hasBinder()) {
    return Binder.GetHistory();
  }
  return rpc<any[]>('GetHistory');
}

export async function deleteHistoryItem(id: number): Promise<boolean> {
  if (hasBinder() && typeof (Binder as any).DeleteHistoryItem === 'function') {
    return (Binder as any).DeleteHistoryItem(id);
  }
  return rpc<boolean>('DeleteHistoryItem', [id]);
}

export async function clearHistory(): Promise<boolean> {
  if (hasBinder() && typeof (Binder as any).ClearHistory === 'function') {
    return (Binder as any).ClearHistory();
  }
  return rpc<boolean>('ClearHistory');
}


export async function getProviders(): Promise<any[]> {
  if (hasBinder()) {
    return Binder.GetProviders();
  }
  return rpc<any[]>('GetProviders');
}

export async function saveProvider(p: any): Promise<boolean> {
  if (hasBinder()) {
    return Binder.SaveProvider(p);
  }
  return rpc<boolean>('SaveProvider', [p]);
}

export async function deleteProvider(id: string): Promise<boolean> {
  if (hasBinder()) {
    return Binder.DeleteProvider(id);
  }
  return rpc<boolean>('DeleteProvider', [id]);
}

export async function getHttpLogs(): Promise<any[]> {
  if (hasBinder()) {
    return Binder.GetHttpLogs();
  }
  return rpc<any[]>('GetHttpLogs');
}

export async function getHttpLogDetail(id: number): Promise<any> {
  if (hasBinder()) {
    return Binder.GetHttpLogDetail(id);
  }
  return rpc('GetHttpLogDetail', [id]);
}

export async function clearHttpLogs(): Promise<boolean> {
  if (hasBinder()) {
    return Binder.ClearHttpLogs();
  }
  return rpc<boolean>('ClearHttpLogs');
}

// ====================================================================
// Compare Models — streaming dua transport.
// Hasil stream dipancarkan via callback onChunk(delta) dan onDone(final).
// - WebView2 (binder native): memakai Wails Events (CompareStream fire-and-forget).
//   Apabila binding CompareStream belum tersedia, jatuh ke SSE harness.
// - Browser eksternal: memakai SSE endpoint harness (/api/compare/stream).
// ====================================================================

export const COMPARE_SSE_URL = 'http://127.0.0.1:34721/api/compare/stream';

function compareEventName(panelID: string): string {
  return 'compare:' + panelID;
}

export interface CompareStreamArgs {
  panelID: string;
  provider: string;
  url: string;
  token: string;
  model: string;
  systemPrompt: string;
  messagesJSON: string;
  temp: number;
  maxTokens: number;
  topP: number;
  toolsJSON: string;
  stopSequences: string;
}

interface CompareChunk {
  panel_id?: string;
  text?: string;
  done?: boolean;
  error?: string;
  status?: string;
  finish_reason?: string;
  notes?: string[];
  prompt_tokens?: number;
  completion_tokens?: number;
  total_tokens?: number;
}

// Mengirim panjang stream via Wails Events (hanya valid saat binder ada).
// Mengembalikan Promise yang resolve ketika stream selesai (event "done")
// atau gagal dipakai (false → pemanggil jatuh ke SSE), agar UI tidak pernah
// menggantung ketika jembatan event Wails mati/belum ter-hydrasi.
function binderCompareStream(
  args: CompareStreamArgs,
  onChunk: (text: string) => void,
  onDone: (final: CompareChunk) => void,
): Promise<boolean> {
  if (!hasBinder()) return Promise.resolve(false);
  const goApp = (window as any)?.go?.main?.App;
  if (typeof goApp?.CompareStream !== 'function') return Promise.resolve(false);

  return new Promise<boolean>((resolve) => {
    const name = compareEventName(args.panelID);
    let settled = false;
    let watchdog: ReturnType<typeof setTimeout> | null = null;

    const cleanup = () => {
      if (watchdog) clearTimeout(watchdog);
      watchdog = null;
      try { runtime.EventsOff(name); } catch { /* bridge mati: abaikan */ }
    };
    const settle = (fn: () => void) => {
      if (settled) return;
      settled = true;
      cleanup();
      fn();
      resolve(true);
    };

    // Watchdog: tanpa event apa pun dalam 120 dtk, anggap jalur binder mati
    // dan keluar dengan error sehingga alur Compare tidak menggantung.
    watchdog = setTimeout(() => {
      settle(() => onDone({ done: true, error: 'Tidak ada data dari binder Wails (timeout 120s)', status: 'ERROR' }));
    }, 120_000);

    let registered = true;
    try {
      runtime.EventsOn(name, (chunk: CompareChunk) => {
        if (settled || !chunk) return;
        if (watchdog) { clearTimeout(watchdog); watchdog = null; } // tanda hidup pertama
        if (chunk.done) {
          settle(() => onDone(chunk));
          return;
        }
        if (chunk.text) onChunk(chunk.text);
      });
    } catch {
      registered = false;
    }
    if (!registered) {
      cleanup();
      resolve(false);
      return;
    }

    try {
      goApp.CompareStream(
        args.panelID, args.provider, args.url, args.token, args.model,
        args.systemPrompt, args.messagesJSON, args.temp, args.maxTokens,
        args.topP, args.toolsJSON, args.stopSequences,
      );
    } catch (e) {
      settle(() => onDone({ done: true, error: 'CompareStream gagal: ' + String(e), status: 'ERROR' }));
    }
  });
}

// Controller untuk stream lewat harness, agar bisa dibatalkan seperti jalur binder.
const sseControllers = new Map<string, AbortController>();

export async function cancelCompareStream(panelID: string): Promise<void> {
  sseControllers.get(panelID)?.abort();
  if (hasBinder()) await Binder.CancelStream(panelID);
}

// Mengirim panjang stream via SSE harness (fetch + reader).
async function sseCompareStream(
  args: CompareStreamArgs,
  onChunk: (text: string) => void,
  onDone: (final: CompareChunk) => void,
): Promise<void> {
  const controller = new AbortController();
  sseControllers.set(args.panelID, controller);
  let finished = false;
  const finishOnce = (final: CompareChunk) => {
    if (finished) return;
    finished = true;
    onDone(final);
  };
  try {
    await readCompareSSE(args, controller.signal, onChunk, finishOnce);
  } catch (e) {
    finishOnce(controller.signal.aborted
      ? { done: true, error: 'Streaming dibatalkan sebelum selesai', status: 'CANCELED' }
      : { done: true, error: 'Koneksi ke harness gagal: ' + String(e), status: 'ERROR' });
  } finally {
    sseControllers.delete(args.panelID);
  }
}

async function readCompareSSE(
  args: CompareStreamArgs,
  signal: AbortSignal,
  onChunk: (text: string) => void,
  onDone: (final: CompareChunk) => void,
): Promise<void> {
  const resp = await fetch(COMPARE_SSE_URL, {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      panel_id: args.panelID,
      provider: args.provider,
      url: args.url,
      token: args.token,
      model: args.model,
      system_prompt: args.systemPrompt,
      messages_json: args.messagesJSON,
      temp: args.temp,
      max_tokens: args.maxTokens,
      top_p: args.topP,
      tools_json: args.toolsJSON,
      stop_sequences: args.stopSequences,
    }),
  });
  if (!resp.ok || !resp.body) {
    onDone({ done: true, error: 'SSE stream error: HTTP ' + resp.status, status: 'ERROR' });
    return;
  }
  const reader = resp.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  try {
    // eslint-disable-next-line no-constant-condition
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      // Pecah berdasarkan blank line (akhir satu frame SSE).
      let sepIdx: number;
      while ((sepIdx = buffer.indexOf('\n\n')) !== -1) {
        const frame = buffer.slice(0, sepIdx);
        buffer = buffer.slice(sepIdx + 2);
        const dataLine = frame.split('\n').find((l: string) => l.startsWith('data:'));
        if (!dataLine) continue;
        try {
          const chunk = JSON.parse(dataLine.slice(5).trim()) as CompareChunk;
          if (chunk.done) {
            onDone(chunk);
            return;
          }
          if (chunk.text) onChunk(chunk.text);
        } catch (e) {
          // lewati frame yang tak valid
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
  // Stream berakhir tanpa sinyal "done" (koneksi putus mendadak): laporkan
  // sebagai error agar pemanggil tidak menggantung selamanya.
  onDone({ done: true, error: 'Stream berakhir tanpa sinyal selesai', status: 'ERROR' });
}

export async function compareStream(
  args: CompareStreamArgs,
  onChunk: (text: string) => void,
  onDone: (final: CompareChunk) => void,
): Promise<void> {
  // Coba jalur Wails Events; Promise-nya menunggu stream selesai sehingga
  // pemanggil tidak lanjut sebelum slot ini benar-benar berakhir (sequential).
  const usedBinder = await binderCompareStream(args, onChunk, onDone);
  if (usedBinder) return;
  await sseCompareStream(args, onChunk, onDone);
}