# ngeRt

Aplikasi mobile **100% offline** untuk membantu Ketua RT membuat berbagai surat administrasi warga secara cepat, terstruktur, dan praktis, dilengkapi layanan API pendamping berbasis **Rust (Axum + SQLite)**.

## Struktur Proyek

```text
ngeRt/
├── ngeRtMobile/   # Aplikasi mobile React Native + Expo (offline-first SQLite, cetak PDF)
└── ngeRtApi/      # API pendamping berbasis Rust (Axum, SQLx SQLite, Image processing)
```

## Fitur Utama

- **100% Offline**: Data warga dan template surat tersimpan lokal di perangkat menggunakan `expo-sqlite`.
- **Cetak & Bagikan Surat**: Pembuatan dokumen surat siap cetak/bagikan via `expo-print` dan `expo-sharing`.
- **Antarmuka Praktis**: Dibangun dengan React Native, TypeScript, dan `lucide-react-native`.

## Menjalankan Proyek

### Mobile (`ngeRtMobile`)

```powershell
cd ngeRtMobile
npm install
npx expo start
```

### API (`ngeRtApi`, opsional)

```powershell
cd ngeRtApi
cargo run
```
