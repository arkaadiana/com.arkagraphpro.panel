# Dokumentasi Teknis: Rilis, Auto-Updater & Switch Mode Dev/Production

Dokumen ini menjadi panduan standar untuk setiap pembaruan **ArkaGraph Pro** (patch, minor, maupun major) agar:
- User/client otomatis menerima notifikasi update di dalam panel After Effects.
- Paket **`.zxp`** (installer) dan **`.zip`** (auto-updater & rollback) selalu bersih dan sinkron.
- Pergantian antara mode **Dev** dan **Production** tetap aman tanpa merusak kode sumber.

---

## 1. Aturan Versi (Semantic Versioning)

Format versi: `MAJOR.MINOR.PATCH` (contoh: `4.0.0`, `4.1.0`, `4.0.1`).

| Jenis Update | Contoh | Kapan Dipakai |
| --- | --- | --- |
| **Patch** | `4.0.0` → `4.0.1` | Perbaikan bug kecil, typo UI, patch kompatibilitas AE tanpa fitur baru. |
| **Minor** | `4.0.0` → `4.1.0` | Penambahan fitur baru (misalnya preset baru, opsi mockup/SFX baru) yang kompatibel dengan versi sebelumnya. |
| **Major** | `4.0.0` → `5.0.0` | Perubahan besar pada arsitektur, alur kerja, atau modul inti. |

> Jangan gunakan prefix `sfx-` untuk tag rilis ekstensi. `src/features/updater.js` sengaja melewati tag berawalan `sfx-` agar pack SFX tidak dianggap sebagai update aplikasi.

---

## 2. Daftar File Versi yang Wajib Sinkron

Setiap kali menaikkan versi, pastikan semua file berikut menggunakan versi yang sama:

| File | Bagian yang Diubah | Catatan |
| --- | --- | --- |
| `package.json` | `"version": "X.Y.Z"` | Sumber utama versi untuk `build-release.cjs`, `build-zxp.cjs`, dan `updater.js` saat runtime. |
| `CSXS/manifest.xml` | `ExtensionBundleVersion="X.Y.Z"` & `<Extension Id="com.arkagraph.panel" Version="X.Y.Z" />` | Dipakai After Effects & CEP untuk mengenali versi ekstensi. |
| `update-manifest.json` | `version`, `tag`, `publishedAt`, `notes`, `zipUrl`, `releasePageUrl` | Diperbarui otomatis oleh `npm run pack:release` (sesuaikan `notes` jika perlu). |
| `src/index.html` | `<title>ArkaGraph X.Y</title>`, `.settings-version-pill` (`vX.Y.Z`), `#settings-update-status` (`Installed version vX.Y.Z`) | Tampilan awal sebelum `updater.js` selesai sinkronisasi. |
| `src/app/security.js` | `<span id="version">vX.Y</span>` | **Jangan** ubah `#header-secure-wrap`, `#logo`, `data-sig="ARKAGRAPH-V3"`, atau `AG.initSecurity()`. |
| `src/features/updater.js` | `fallbackVersion`, `localVersion`, `User-Agent` | Fallback bila `package.json` / `manifest.xml` tidak terbaca. |
| `src/sfx/api.js` | `USER_AGENT` | Header identifikasi API Openverse. |
| `zxp/installation_guide.txt` | Judul versi, nama file `.zxp`/`.zip`, ringkasan fitur | Panduan instalasi yang dibagikan ke user bersama file `.zxp`. |

> Catatan: `tests/updater.cjs` sudah membandingkan `update-manifest.json` secara dinamis dengan `package.json`.

---

## 3. Cara Kerja Auto-Updater & Notifikasi Client

```mermaid
flowchart TD
    A["Panel dibuka di AE"] --> B["updater.js baca versi lokal<br/>(package.json -> manifest.xml -> pill)"]
    B --> C["Fetch update-manifest.json<br/>(branch pro-features)"]
    C --> D{"Versi remote > lokal?"}
    D -- "Ya" --> E["Tampilkan pill Update di header<br/>& tombol Update di Settings"]
    D -- "Tidak / gagal" --> F["Cek GitHub Releases API<br/>(skip draft, prerelease, sfx-*)"]
    F --> D
    E --> G["User klik Update / Versions"]
    G --> H["Download ArkaGraph_Pro_vX.Y.Z.zip"]
    H --> I["Ekstrak & timpa dist/, host/, CSXS/,<br/>package.json, sfx-packs.json, update-manifest.json"]
    I --> J["Aset user (Vault, SFX, settings) tetap aman"]
```

### Detail Teknis Penting
- **Sumber pemeriksaan utama**:
  `https://raw.githubusercontent.com/arkaadiana/com.arkagraphpro.panel/pro-features/update-manifest.json`
- **Sumber riwayat versi & rollback**:
  `https://api.github.com/repos/arkaadiana/com.arkagraphpro.panel/releases?per_page=15`
- **Syarat agar rilis muncul di Auto-Updater & Rollback**:
  1. Release **tidak** berstatus `Draft` atau `Pre-release`.
  2. `tag_name` memakai format SemVer (misal `v4.0.0`, `v4.1.0`) — **bukan** `sfx-*`.
  3. Release memiliki asset berekstensi `.zip` (hasil dari `npm run pack:release`, yaitu `release/ArkaGraph_Pro_vX.Y.Z.zip`).
- **Proteksi mode developer**:
  Jika folder ekstensi memiliki folder `.git`, `inspectEnvironment()` menandai `isDevRepo: true` dan `canWriteExt: false`, sehingga auto-updater tidak akan menimpa repo lokal Anda sendiri.
- **Data user aman saat update / rollback**:
  Data tersimpan di luar folder ekstensi (`arkagraph_panel_data.json`, Precomps Vault, kategori custom, dan SFX packs), jadi update maupun rollback tidak menghapus aset user.

---

## 4. Alur Rilis Lengkap (Step-by-Step)

Jalankan urutan ini setiap kali merilis versi baru (minor maupun major):

1. **Naikkan versi** di seluruh file pada Bagian 2 (dan update panduan `src/features/tutorial.js` bila ada fitur baru).
2. **Jalankan test regresi**:
   ```powershell
   npm test
   ```
   Pastikan lulus tanpa error.
3. **Kemasan ZIP untuk Auto-Updater & GitHub Release**:
   ```powershell
   npm run pack:release
   ```
   Output:
   - `release/ArkaGraph_Pro_vX.Y.Z.zip`
   - `update-manifest.json` otomatis diperbarui (`version`, `tag`, `publishedAt`, `zipUrl`, `releasePageUrl`).
   *(Edit field `notes` di `update-manifest.json` jika ingin menambahkan ringkasan perubahan terbaru.)*
4. **Kemasan ZXP untuk Installer Baru (User Baru)**:
   ```powershell
   npm run pack:zxp
   ```
   Output:
   - `zxp/ArkaGraph_Pro_vX.Y.Z.zxp` (sudah di-sign dan di-verify otomatis dengan `ZXPSignCmd`).
5. **Commit & push ke branch `pro-features` (remote `pro`)**:
   ```powershell
   git add -A
   git commit -m "release: vX.Y.Z"
   git push pro pro-features
   ```
   Langkah ini langsung memperbarui `update-manifest.json` di GitHub sehingga client mulai melihat notifikasi update **setelah** file `.zip` sudah tersedia di Release.
   > **Best practice urutan**: upload GitHub Release & `.zip` terlebih dahulu, baru `git push pro pro-features` (agar user tidak sempat mengklik Update sebelum file `.zip` live dan terkena `HTTP 404`).
6. **Buat GitHub Release baru** di repo `arkaadiana/com.arkagraphpro.panel`:
   - Tag: `vX.Y.Z` (misal `v4.0.0`)
   - Target branch: `pro-features`
   - Upload asset: `release/ArkaGraph_Pro_vX.Y.Z.zip` (wajib untuk auto-updater & rollback).
   - Opsional: upload `zxp/ArkaGraph_Pro_vX.Y.Z.zxp` dan `zxp/installation_guide.txt` untuk kemudahan unduhan user baru.
   - Pastikan **Publish release** (bukan Draft / Pre-release).

---

## 5. Flow Switch Mode Dev dan Production

### Ringkasan Perbedaan

| Aspek | Mode Dev (Lokal) | Mode Production (ZIP / ZXP) |
| --- | --- | --- |
| `ExtensionBundleId` / `Id` | `com.arkagraph.panel.dev` | `com.arkagraph.panel` |
| `<MainPath>` di `CSXS/manifest.xml` | `./src/index.html` | `./dist/index.html` |
| `<Menu>` di `CSXS/manifest.xml` | `ArkaGraph Dev` | `ArkaGraph` |
| Kode JS yang dimuat | File sumber modular di `src/` | `dist/bundle.js` (ter-obfuscate) |
| Asset `ffx`, `icons`, `previews`, `mockups` | `src/assets/` | `dist/assets/` (1 salinan saja) |
| Folder `src/`, `tests/`, `.git/`, `.env` | Ada di workspace | **Tidak** disertakan di paket |

> Karena ID berbeda (`com.arkagraph.panel.dev` vs `com.arkagraph.panel`), Anda bisa menjalankan **`ArkaGraph Dev`** dan **`ArkaGraph`** (hasil install `.zxp`) secara berdampingan di After Effects tanpa bentrok.

> File `host/audio/audio-sync.jsx` dan `host/text/text-effects.jsx` sudah otomatis fallback dari `/src/assets/` → `/dist/assets/` → `/assets/`. File `src/mockups/manifest.js` juga sudah otomatis mencari `dist/assets/mockups/`.

### Cara Kerja Otomatis (Direkomendasikan)

Di dalam repo Git, **`CSXS/manifest.xml` selalu tetap di mode Dev** (`com.arkagraph.panel.dev`, `./src/index.html`, `ArkaGraph Dev`):
- Saat Anda coding di AE, panel **`ArkaGraph Dev`** langsung membaca `src/` dan bisa di-refresh cepat dengan **`Ctrl+R`**.
- Saat Anda menjalankan `npm run pack:release` atau `npm run pack:zxp`:
  1. Script mem-build ulang `dist/` dari `src/` via `build.js`.
  2. Script menyalin file production ke folder staging sementara (`release/stage_*` atau `zxp/stage_*`).
  3. Script **mem-patch `CSXS/manifest.xml` hanya di folder staging** menjadi:
     - `ExtensionBundleId="com.arkagraph.panel"` & `<Extension Id="com.arkagraph.panel">`
     - `<MainPath>./dist/index.html</MainPath>`
     - `<Menu>ArkaGraph</Menu>`
     - Versi sesuai `package.json`
  4. Script memvalidasi tidak ada sisa ID `.dev` maupun `ArkaGraph Dev`, lalu mengemas & menandatangani paket.
- Jadi Anda **tidak perlu** bolak-balik mengedit `CSXS/manifest.xml` secara manual dan tidak ada risiko lupa mengembalikan mode Dev/Production saat commit.

```mermaid
flowchart LR
    DEV["Repo lokal (Mode Dev)<br/>src/index.html + ArkaGraph Dev"] --> B["node build.js<br/>hasilkan dist/"]
    B --> S["Staging sementara<br/>dist/ + host/ + CSXS/ (patched)<br/>package.json + sfx-packs.json + update-manifest.json"]
    S --> Z1["npm run pack:release<br/>release/ArkaGraph_Pro_vX.Y.Z.zip"]
    S --> Z2["npm run pack:zxp<br/>zxp/ArkaGraph_Pro_vX.Y.Z.zxp"]
```

### Menguji Mode Production Secara Lokal di After Effects

Jika Anda ingin menguji hasil obfuscate `dist/bundle.js` langsung di AE sebelum rilis:
1. Jalankan `npm run build`.
2. Di `CSXS/manifest.xml`, sementara toggle komentar ke:
   - `<MainPath>./dist/index.html</MainPath>`
   - `<Menu>ArkaGraph</Menu>`
3. Restart After Effects (atau reload ekstensi) dan uji fitur utama: Graph, Text, Shake, Studio, Vault (Precomps, Icons, SFX, 3D Mockups), Inspector, dan Settings.
4. Setelah selesai menguji, **kembalikan `CSXS/manifest.xml` ke mode Dev** (`./src/index.html` dan `ArkaGraph Dev`) sebelum commit.

Alternatif yang lebih aman: install `zxp/ArkaGraph_Pro_vX.Y.Z.zxp` di komputer/akun uji terpisah (tanpa menyentuh repo Dev).

---

## 6. Konfigurasi Rahasia Signing (`.env`)

File `.env` sudah masuk `.gitignore` sehingga tidak akan pernah ter-commit maupun ikut masuk ke `.zip`/`.zxp`.

Template publik ada di `.env.example`:
```env
ZXP_CERT_PASS=
ZXP_SIGN_CMD=D:\Project\ZXPSignCmd.exe
ZXP_CERT=D:\Project\arkacert.p12
```

Aturan keamanan:
- **Jangan** commit `.env`, `.env.local`, atau `arkacert.p12` ke repository.
- `scripts/build-zxp.cjs` membaca `.env.local` lalu `.env` secara lokal tanpa mencetak nilai password ke terminal.
- Jika `.env` belum diisi, script akan meminta password secara interaktif dan tersembunyi di terminal.
- Untuk mengecek staging ZXP tanpa proses signing:
  ```powershell
  node scripts/build-zxp.cjs --dry-run
  ```

---

## 7. Checklist Cepat Sebelum Distribusi

- [ ] `npm test` lulus tanpa error.
- [ ] `CSXS/manifest.xml` di repo masih bersih (mode Dev) dengan versi terbaru.
- [ ] Seluruh file di Bagian 2 sudah memakai versi yang sama.
- [ ] `src/app/security.js` tetap memiliki `#header-secure-wrap`, `#logo`, `data-sig="ARKAGRAPH-V3"`, dan `AG.initSecurity()`.
- [ ] `zxp/installation_guide.txt` dan `src/features/tutorial.js` (EN/ID) sudah sesuai fitur terbaru.
- [ ] `npm run pack:release` menghasilkan `release/ArkaGraph_Pro_vX.Y.Z.zip`.
- [ ] `npm run pack:zxp` menampilkan `Signed successfully` & `Signature verified successfully`.
- [ ] GitHub Release `vX.Y.Z` (bukan Draft/Pre-release) sudah di-publish dengan asset `.zip` **sebelum** push `update-manifest.json` ke branch `pro-features`.

---

## 8. Cara Merilis Vol SFX Baru (Notifikasi Otomatis ke User)

Mulai **v4.0.6**, ekstensi otomatis mengecek `sfx-packs.json` di background saat startup dan menampilkan badge notifikasi di tab **Vault**, **SFX**, dan tombol **`↓`** jika ada Vol baru yang belum ter-install.

1. Buat GitHub Release baru di `arkaadiana/com.arkagraphpro.panel` dengan tag **`sfx-v5.0.0`** (wajib berawalan `sfx-` agar tidak dianggap update aplikasi) dan upload ZIP pack-nya.
2. Tambahkan entry pack baru ke **`sfx-packs.json`** (`id` unik, `name`, `shortName`, `sizeLabel`, `folderName`, `downloadUrl`, `releasePageUrl`).
3. Commit & push **`sfx-packs.json`** ke branch `pro-features`.
   - **Tidak perlu** merilis versi aplikasi baru! Semua user `v4.0.6+` akan otomatis mendapat titik notif **Vol baru** saat membuka After Effects berikutnya.
