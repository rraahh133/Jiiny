# Jiiny Kroombox

Aplikasi desktop agen AI yang dibangun dengan Tauri v2, Rust, dan React. Jiiny bekerja di folder workspace yang kamu pilih, bisa membaca dan menulis file, menjalankan perintah shell, serta membagi pekerjaan ke subagent.

## Fitur

- **Chat per sesi** dengan respons streaming dan kartu untuk setiap pemanggilan tool
- **Subagent**: delegasi tugas, termasuk di latar belakang, dengan batas jumlah yang berjalan bersamaan
- **Klaim path** agar dua sesi tidak mengubah file yang sama
- **Memory** yang tersimpan dan bisa dicari
- **Papan tugas** dan **jadwal** berulang
- **Metrik** per run
- **Provider fleksibel**: endpoint apa pun yang kompatibel dengan API `chat/completions` OpenAI

### Tool yang tersedia untuk agen

`read_file`, `write_file`, `list_dir`, `search`, `run_shell`, `fetch_url`, `memory_add`, `memory_search`, `claim_paths`, `release_paths`, `delegate`, `subagent_wait`

> **Peringatan:** `run_shell` menjalankan perintah langsung di komputermu. Pembatasan path pada tool file tidak membatasi apa yang bisa dilakukan perintah shell. Pakai hanya dengan model dan workspace yang kamu percaya.

## Prasyarat

- Rust (toolchain stable)
- Node.js 20+
- pnpm
- WebView2 (bawaan Windows 11; di Windows 10 pasang Microsoft Edge WebView2 Runtime bila belum ada)

## Menjalankan

```bash
git clone https://github.com/rraahh133/Jiiny.git
cd Jiiny/apps/desktop
pnpm install
```

| Perintah | Fungsi |
| --- | --- |
| `pnpm tauri dev` | Aplikasi desktop lengkap dengan backend Rust |
| `pnpm dev` | Mode mock di browser (`http://localhost:1420`), tanpa Rust |
| `pnpm build` | Type-check dan build frontend |
| `pnpm tauri build` | Membuat installer desktop |

Tes backend dijalankan dari root repo:

```bash
cargo test -p jiiny-core
```

## Konfigurasi LLM

Buka **Settings** di navigasi kiri, lalu isi **Base URL**, **Model**, dan **API Key**.

| Provider | Base URL | Contoh model |
| --- | --- | --- |
| OpenAI | `https://api.openai.com/v1` | `gpt-4o-mini` |
| DeepSeek | `https://api.deepseek.com/v1` | `deepseek-chat` |
| Ollama (lokal) | `http://localhost:11434/v1` | `qwen2.5-coder:7b` |

Untuk Ollama, API key boleh dikosongkan.

## Penyimpanan Data

Sesi, transkrip, memory, tugas, jadwal, metrik, dan settings (termasuk API key) disimpan lokal di `jiiny.db`:

| OS | Lokasi |
| --- | --- |
| Windows | `%APPDATA%\com.kroombox.jiiny\` |
| macOS | `~/Library/Application Support/com.kroombox.jiiny/` |
| Linux | `~/.local/share/com.kroombox.jiiny/` |

## Struktur Proyek

```
apps/desktop/          Frontend React + shell Tauri
crates/jiiny-core/     Engine: agen, tool, orkestrasi, penyimpanan
docs/CONTRACT.md       Kontrak antara frontend dan backend
design.md              Design system
design-ref/            Aset referensi logo
```
