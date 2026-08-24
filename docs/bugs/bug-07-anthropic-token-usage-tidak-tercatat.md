# Bug-07: Token Usage Anthropic Tidak Tercatat (Dashboard Bias)

## Bagian
`backend` — parser token usage — dan metrik Dashboard

## Lokasi
- `app.go:274-284` — parser usage di `SendRequest`

## Gejala
- Setiap request ke provider **Anthropic** tercatat `0` token di tabel `history`.
- Total Tokens di Dashboard dan metric-strip menjadi **undercount** untuk usage Anthropic.

## Akar Masalah
Parser hanya membaca format OpenAI:
```go
if usage, ok := respObj["usage"].(map[string]interface{}); ok {
    if pt, ok := usage["prompt_tokens"].(float64); ok { promptTokens = int(pt) }
    if ct, ok := usage["completion_tokens"].(float64); ok { compTokens = int(ct) }
    if tt, ok := usage["total_tokens"].(float64); ok { totalTokens = int(tt) }
}
```
Anthropic mengembalikan (`input_tokens`, `output_tokens`) — bukan `prompt_tokens/completion_tokens`. Frontend sudah menangani kasus ini (`main.ts:1030`) tapi backend tidak.

## Dampak
- Analisis token (Dashboard, History) tidak akurat untuk Anthropic.
- Total token keseluruhan lebih rendah dari kenyataan.

## Perbaikan yang Disarankan
Tambahkan pembacaan key Anthropic di parser backend, tergantung provider:

```go
if usage, ok := respObj["usage"].(map[string]interface{}); ok {
    if pt, ok := usage["input_tokens"].(float64); ok { promptTokens = int(pt) }
    if ct, ok := usage["output_tokens"].(float64); ok { compTokens = int(ct) }
    if pt, ct := promptTokens, compTokens; pt+ct > 0 { totalTokens = pt + ct }
}
```
Gabungkan dengan parsing OpenAI (cek satu, fallback ke yang lain), atau bedakan per `provider`.

## Kriteria Terverifikasi
- [ ] Request Anthropic mencatat `input_tokens`/`output_tokens` yang benar ke `history`.
- [ ] Total Tokens Dashboard sesuai dengan jumlah dari full provider (tidak lagi undercount).