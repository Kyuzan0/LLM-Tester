# Architecture-06: Format Request per Provider

## Bagian
`backend` — payload HTTP ke LLM

## Ringkasan
`SendRequest` (`app.go:120`) memilih format payload berdasarkan `provider`:
- `provider == "anthropic"` → format Anthropic.
- selain itu (openai, google, custom) → format OpenAI-compatible.

## Anthropic (`app.go:137`)
Header: `x-api-key`, `anthropic-version: 2023-06-01`.
```json
{
  "model": "...",
  "system": "systemPrompt",
  "messages": [{ "role": "user", "content": "..." }],
  "temperature": 0.7,
  "max_tokens": 1024,
  "top_p": 1.0,
  "stream": false,
  "tools": [ ... ] (opsional),
  "stop_sequences": ["..."]
}
```

## OpenAI / Google(Gemini) / Custom (`app.go:183`)
Header: `Authorization: Bearer <token>`.
```json
{
  "model": "...",
  "messages": [
    { "role": "system", "content": "..." },
    { "role": "user", "content": "..." }
  ],
  "temperature": 0.7,
  "max_tokens": 1024,
  "top_p": 1.0,
  "stream": false,
  "tools": [ ... ] (opsional),
  "stop": ["..."]
}
```

## Catatan per Provider Default (frontend)

| Provider | URL default | Jalur format |
|----------|-------------|--------------|
| openai | `https://api.openai.com/v1/chat/completions` | OpenAI |
| anthropic | `https://api.anthropic.com/v1/messages` | Anthropic |
| google | `https://generativelanguage.googleapis.com/v1beta/openai/chat/completions` | OpenAI (endpoint OpenAI-compatible) |
| custom | URL user | OpenAI (kecuali user menetapkan `anthropic`) |

## Parsing Response (frontend `main.ts:1038`)
- **Anthropic**: iterasi `parsed.content[]` → blok `text` dan `tool_use`.
- **OpenAI/Gemini/custom**: `parsed.choices[0].message.content` (+ `tool_calls`) atau `choices[0].text`.

Token usage diambil dari `parsed.usage` (OpenAI: `prompt_tokens/completion_tokens/total_tokens`; Anthropic: `input_tokens/output_tokens` dihitung total).

## Catatan
- Google/Gemini beruntung memakai endpoint OpenAI-compatible → tidak perlu adapter terpisah di backend.
- Penanganan `tools` diserahkan ke JSON RawMessage dari input user (belum divalidasi struktur).