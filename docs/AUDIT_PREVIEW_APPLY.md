# Audit preview, Apply, UI, dan performa

Tanggal: 31 Oktober 2026. Target: panel CEP untuk After Effects 22–26.

Perbaikan di bawah sudah diterapkan pada source. Build produksi juga dibuat ulang.
Pengujian otomatis menggunakan simulasi API host dan Chrome headless, bukan
menjalankan After Effects 22–26. Karena itu, hasil ini belum merupakan sertifikasi
kompatibilitas seluruh versi AE.

## Temuan dan perbaikan

| Prioritas | Sebelumnya | Perbaikan |
| --- | --- | --- |
| Tinggi | Sync menghitung durasi dari playhead, sehingga kurva berubah ketika playhead dipindah. | Durasi berasal dari waktu dua keyframe. Kanal vektor yang memiliki perubahan terbesar dipakai untuk membaca ease. |
| Tinggi | Native Apply dapat tetap berinterpolasi Hold/Linear atau dipengaruhi Auto Bezier dan expression lama. | Aktifkan temporal Bezier secara eksplisit, lepas auto/continuous pada endpoint, simpan ease sisi luar, dan bersihkan expression setelah Apply native berhasil. |
| Tinggi | Native menggunakan jarak lurus untuk spatial Position yang lintasannya melengkung. | Apply dan Sync menggunakan estimasi panjang spatial Bezier dengan 128 subdivisi. Ini tetap pendekatan numerik. |
| Tinggi | COLOR diperlakukan sebagai properti temporal beberapa dimensi, padahal API ease-nya hanya memiliki satu entri. | Gunakan expression RGBA yang sesuai dengan grafik. Spatial overshoot juga memakai expression; pada jalur ini interpolasi komponen mengikuti nilai endpoint. |
| Tinggi | Bake saat tampilan Speed memakai turunan kecepatan sebagai nilai animasi. | Bake menggunakan expression nilai, terpisah dari representasi Speed Graph. |
| Tinggi | Sampling Bake dapat bergantung pada keyframe baru yang sudah ditulis, atau memakai indeks keyframe yang telah bergeser. | Seluruh nilai dibaca sebelum mutasi, batas segmen disimpan sebagai waktu, dan keyframe ditulis secara batch. |
| Tinggi | Native, expression, dan Bake memakai aturan seleksi yang berbeda. | Tanpa Loop, hanya interval dengan dua endpoint bersebelahan yang dipilih yang diproses. Pemilihan properti tanpa keyframe tertentu memproses semua interval. Loop tetap menggunakan rentang seluruh properti. |
| Tinggi | Error pemasangan expression ditelan dan UI tetap melaporkan sukses. | Periksa expressionError, pulihkan expression sebelumnya saat gagal, dan tampilkan pesan host. Apply/Bake/Clear grafik dikunci selama operasi berlangsung. |
| Tinggi | Custom membatasi preview ke 0–1.2, tetapi expression tidak; anchor duplikat dapat membagi dengan nol. | Samakan normalisasi anchor, endpoint 0/1, serta interpolasi Hermite tanpa membatasi overshoot secara sepihak. |
| Tinggi | Shake memakai fade preview berdurasi tetap, envelope dihitung setelah kuantisasi noise, dan seed skala Y berbeda. | Samakan urutan timing/noise dan parameter envelope, hormati nilai nol, serta perbaiki seed kanal Y dan pulse hybrid. |
| Tinggi | Shake Adjustment mengisi properti Transform Effect berdasarkan indeks yang keliru dan memasang expression vektor ke skala scalar. | Gunakan match name; sediakan expression scalar terpisah untuk skala X/Y. |
| Sedang | Marker pada layer dapat mengambil alih trigger layer/work area, meskipun bukan mode marker. | Pembacaan marker dibatasi ke trigger marker/hybrid; pembuatan marker otomatis juga mengikuti trigger tersebut. |
| Sedang | Jumlah Bake diam-diam dibatasi 48; keyframe baru dapat mengikuti default Bezier dan mengubah hasil. | Hormati resolusi yang diminta hingga 120, tetapkan Linear/Hold pada interval yang dibake, dan jaga sisi batas di luar seleksi. Posterize/Steps dibaca per frame komposisi. |
| Sedang | Preview Posterize mengambil nilai sampel terdekat yang lebih awal dan mengasumsikan semua interval berdurasi satu detik. | Evaluasi kurva tepat pada waktu yang dikuantisasi. Bila AE terhubung, preview mengikuti interval pertama yang dipilih melalui pembaruan konteks berkala. Tanpa seleksi, tampilkan demo 1 detik. |
| Sedang | Newton solver Bézier dapat gagal pada tangen X datar. | Tambahkan fallback bisection; pertahankan presisi parameter expression. |
| Sedang | Speed Graph dapat memperlihatkan kecepatan palsu pada endpoint 0/0. | Gunakan limit turunan orde berikutnya; handle dan kurva memakai perhitungan yang sama. |
| Sedang | Wave memiliki endpoint preview yang berbeda dari expression. | Samakan endpoint dengan nilai keyframe. |

## UI dan siklus render

- Auto-fit Y mencakup overshoot, nilai negatif, serta handle Speed, dan langsung
  menyesuaikan selama drag. Penahanan rentang selama drag dibatalkan sesuai
  preferensi pengguna. Double-click canvas mengaktifkan reset/fit seketika dan
  tidak meninggalkan node tambahan pada Custom. Single-click tetap menambah node langsung.
- Transformasi pointer menggunakan ukuran backing canvas dibanding ukuran CSS,
  sehingga hit-test mengikuti DPI dan pembulatan piksel.
- Tinggi grafik mengikuti tinggi viewport; canvas diposisikan absolut agar tidak
  membesarkan container. Resize hanya mengubah backing store saat dimensinya berubah.
- Konten panel pendek dapat digulir, kontrol bawah tetap terlihat, dan susunan
  tombol/preset menyesuaikan panel sempit. Error panjang tersedia pada tooltip status.
- Grafik Steps/Posterize digambar sebagai tangga. Referensi Bezier mengikuti
  proyeksi Value/Speed yang aktif; ghost dari engine lain tidak ditampilkan pada
  Speed Graph. Snapshot menyimpan pengaturan Posterize.
- Banyak permintaan draw pada satu frame digabung menjadi satu render. Sampel
  grafik disimpan dalam cache terbatas enam entri. Jumlah sampel display naik
  menjadi 240 untuk mengurangi alias pada osilasi cepat.
- Pencarian interval expression menggunakan pencarian biner, sehingga tidak
  berjalan dari keyframe pertama pada setiap frame.
- Ghost trail Shake menggunakan kembali enam elemen DOM. Preview dibatasi 30
  paint/detik, berhenti saat tab/panel tersembunyi, dan mempertahankan status Pause.
- Timer typewriter dan video berhenti saat tidak terlihat. Interval FPS/integritas,
  ResizeObserver, dan RAF dibersihkan saat unload. Polling FPS tidak menumpuk.
- Browser biasa tidak lagi mencoba memanggil API CEP yang tidak tersedia.
- Build tidak lagi menyisipkan dead code dan control-flow flattening ke loop
  matematika/render. Obfuscation lainnya tetap berjalan.

Perubahan ini mengatasi alokasi DOM berulang, render berlebihan, dan masalah
lifecycle yang ditemukan. Belum ada profil heap jangka panjang di CEP asli;
tidak ada klaim bahwa seluruh kemungkinan memory leak sudah dieliminasi.

## Verifikasi yang dapat diulang

```sh
npm test
npm run build
```

Lingkungan pengerjaan tidak menyediakan node di PATH. Pengujian dan build
dijalankan menggunakan kompatibilitas Node milik Deno 2.7.11, dengan dependency
yang sudah ada di node_modules. Tidak ada dependency baru yang dipasang.

```powershell
deno run --allow-read --allow-env tests/regression.cjs
deno run --allow-read --allow-env --allow-sys --allow-write=dist build.js
deno run --allow-read --allow-write=.tmp --allow-net=127.0.0.1 --allow-run="C:\Program Files\Google\Chrome\Application\chrome.exe" tests/ui-smoke.mjs
```

`tests/regression.cjs` membandingkan nilai preview/expression semua engine dan
seluruh preset Shake, scalar/vector scale, waktu fractional, Posterize, segmen
ribuan keyframe, native Sync, pemulihan expression yang gagal, dan urutan Bake.
Source JSX diparse menggunakan grammar ES3; source panel memakai ES2018.

`tests/ui-smoke.mjs` memeriksa source dan bundle produksi pada viewport
240×400, 288×448, 360×700, 480×500, 800×500, serta 1000×900; DPR 1–2.
Pemeriksaan mencakup empat tab utama, tombol Apply yang tetap terjangkau,
auto-fit Value/Speed negatif, roundtrip koordinat, penggunaan ulang DOM trail,
Pause saat pindah tab, penggabungan 200 permintaan draw, serta penghentian
render grafik tersembunyi. Profil browser dan screenshot berada di `.tmp/`.

Hasil akhir: **76.144 pemeriksaan numerik/kompatibilitas dan 250 pemeriksaan
browser lolos**. Build produksi selesai tanpa error. Tidak ada proyek AE yang
dibuka atau diubah selama pengujian ini.

## Koreksi Ghost Reference dan handle Speed — 1 November 2026

Ghost sebelumnya ditangkap ulang pada setiap awal drag/slider. Sampling ghost
Speed menggunakan 80 titik, sementara kurva aktif memakai 240; akibatnya puncak
tipis bisa terlihat berbeda walaupun parameternya sama. Auto-fit juga hanya
mengikuti kurva aktif, sehingga referensi dapat terlihat berubah tinggi ketika
kurva aktif mengecil.

Snapshot ghost sekarang tetap selama pengeditan. Referensi diperbarui secara
eksplisit ketika Apply/Bake berhasil, Sync AE, atau pergantian preset; Reset
menghapus referensi. Apply/Bake menyimpan snapshot yang benar-benar dikirim,
meskipun pengguna mengedit parameter lain sebelum callback host selesai.

Kurva aktif dan ghost memakai 240 sampel. Mengunci data saja belum cukup:
rentang Y bersama masih membuat gambar ghost bergerak ketika kurva aktif
memperbesar auto-fit. Ghost sekarang juga menyimpan viewport tampilannya,
terpisah dari auto-fit kurva aktif. Proyeksi ghost tidak bergantung pada
`AG.scaleY` dan `AG.speedMinY` yang berubah selama edit. Referensi Bezier yang
dibuat di Value dapat diproyeksikan ke Speed dengan viewport referensi sendiri.
Sampel dan viewport referensi disimpan pada WeakMap agar tidak menahan snapshot
lama setelah tidak digunakan.

Ghost mempertahankan skala tampilan yang direkam tanpa label tambahan di kanvas.
Tinggi ghost dan kurva aktif dapat memakai skala
berbeda; jangan memakai tinggi piksel overlay untuk membandingkan besar kecepatan
secara kuantitatif. Editing tidak memindahkan ghost. Zoom manual secara sengaja
mengubah kedua viewport, dan double-click fit menghitung rentang masing-masing
kurva kembali. Resize tetap mengikuti ukuran panel secara proporsional.

Handle Speed ditempatkan pada separuh timeline masing-masing: handle keluar
berada di kiri sampai tengah, handle masuk di tengah sampai kanan. Pemetaan
balik saat drag mempertahankan rentang parameter 0.001–0.999 yang sudah ada.
Batas kedua handle berjarak subpiksel di panel normal. Rumus kurva, slope,
parameter preset, expression, dan jalur native AE tidak diganti. Hit-test memilih
handle terdekat sehingga keduanya dapat diambil saat berhimpitan.

Tes tambahan mencakup snapshot tetap pada dua drag berurutan, pergantian
Value/Speed, kesamaan sampling ghost/kurva aktif, viewport ghost tetap, batas dan
hit-test handle di tengah, roundtrip pemetaan parameter, serta referensi Apply
yang tetap memakai payload awal meskipun parameter UI berubah saat menunggu host.
Tes browser merekam koordinat path pada saat canvas melakukan stroke ghost,
lalu membandingkannya sebelum, selama, dan sesudah drag sampai influence ekstrem.
Koordinat harus sama meskipun auto-fit kurva aktif berubah lebih dari sepuluh kali.
Tes juga memeriksa bahwa zoom manual dan double-click fit tetap berfungsi.
Screenshot pemeriksaan tersedia di `.tmp/src-speed-reference.png` dan
`.tmp/dist-speed-reference.png`.

## Zoom tampilan Speed setelah Apply — 1 November 2026

Zoom manual aktif sebelumnya tetap tersimpan setelah Apply. Pada reproduksi
browser dengan x1=0.999, y1=0, x2=0.36, y2=1 dan scaleY=0.003, kurva hanya
mengisi 0,53% tinggi area plot meskipun host mengembalikan OK. Apply tidak
mengubah kalkulasi kurva; viewport lama membuat tampilannya terlalu kecil.

Apply native, Apply expression, dan Bake yang berhasil sekarang melakukan fit
ulang khusus tampilan Speed. Referensi baru memakai fit dari payload yang
benar-benar dikirim. Setelah itu ghost tetap terkunci selama pengeditan.
Apply gagal mempertahankan zoom, begitu juga Apply pada tampilan Value.
Auto-fit Speed memakai rentang kecepatan sebenarnya, sehingga puncak di bawah
1 juga terbaca. Rumus engine, payload host dan kalkulasi timeline tidak diubah
oleh perbaikan zoom ini.

Tombol −, +, dan FIT muncul khusus Speed. Ketiganya hanya mengatur viewport
kurva aktif dan tidak menggeser ghost. Ctrl/Alt+scroll dan double-click tetap
tersedia sebagai pengaturan eksplisit kedua viewport. Tidak ada loop render,
listener berulang, atau timer baru untuk tombol tersebut.

Tes source dan bundle produksi mereproduksi perubahan tinggi 0,53% menjadi
94,34%; memeriksa Apply gagal, native/expression/Bake berhasil, Value tetap,
parameter/expression tidak berubah, serta koordinat ghost tetap saat tombol
zoom/FIT digunakan. Kasus kecepatan rendah dan negatif juga diuji. Screenshot
hasil fit: `.tmp/src-speed-apply-fit.png` dan `.tmp/dist-speed-apply-fit.png`.
Callback host pada tes ini berupa mock; hasil visual belum diuji langsung di AE.
## Koreksi preview Text Animation

Power sebelumnya dipetakan ke pendekatan easing CSS, sedangkan host memakai
rumus expression selector sendiri. Tracking juga diterapkan sebagai letter-spacing
tetap pada parent, bercampur gap flex dan angka tracking pada keyframe CSS.

Preview sekarang menggunakan evaluator selector IN/OUT per karakter yang diuji
terhadap expression host yang sudah ada. Power, durasi dan stagger mengikuti
perhitungan host, termasuk pop/spring, Brush Slam, serta sampling 12 FPS Ransom.
Tracking mengikuti bobot selector dan distribusi Before & After, lalu kembali ke
nol saat teks menetap. Skala visual yang sama digunakan untuk tracking dan posisi;
tidak ada lagi perkalian tracking 0.18 dan gap flex 4px yang berdiri sendiri.

Pemilihan arah dan override animator memakai resolver payload yang sama dengan
Apply. Sisi host text animation tidak diubah. Slider mempertahankan fase preview
yang sedang berjalan dan menggunakan kembali span huruf. Loop preview berhenti
saat keluar dari tab/subtab atau panel tersembunyi. Preset diskret tetap mengikuti
host: Power tidak mengubah easing apabila host memang memakai reveal berupa step.

Pengujian membandingkan Power 20/100/200, delay 0/35/100, beberapa durasi,
karakter, waktu, dan fase terhadap expression selector host. Tes browser memakai
input slider sebenarnya untuk memastikan Power mengubah pose, Tracking kembali
normal, span tidak dibuat ulang, dan loop berhenti ketika pindah tab.

Urutan random di browser bersifat demonstrasi deterministik; algoritme seedRandom
AE tidak direplikasi. Font, metrics kerning, kamera/perspektif dan ukuran teks
aktual komposisi juga belum disampling langsung. Kesamaan selector yang diuji
tidak berarti hasil browser sudah identik per piksel dengan komposit AE.

## Split: Keep Original Align — 2 November 2026

Penempatan lama memperkirakan advance dari lebar ink `teks + titik`, menghitung
baseline baris dari leading perkiraan, lalu menambahkan offset lokal langsung
ke Position. Lebar ink berbeda dari advance, dan offset lokal tidak sama dengan
offset Position ketika Scale, Rotation, atau parent sudah berubah. Position
expression juga dapat menggantikan penambahan offset tersebut.

Dengan Keep Original Align dan Preserve Visual Position aktif, splitter sekarang
membaca baseline asli dan baseline tiap potongan. Offset diterapkan pada Anchor
dalam koordinat layer; Position, keyframe Position, separated axes, Scale, Rotation,
dan justification asli dipertahankan. Prefix dihitung dari selisih advance satu
baris dan suffix untuk menyertakan kerning pada batas potongan. Baseline kosong
atau invalid tidak diperlakukan sebagai koordinat yang valid.

Controller null dibuat sebagai transform identitas di bawah parent asli. Parenting
memakai setParentWithJump agar AE tidak menulis kompensasi transform ke potongan.
Keyframe Anchor digeser tanpa mengganti metadata easing; Anchor expression menerima
offset setelah ekspresi asli dievaluasi, tanpa menggeser pre-expression value dua
kali. Pengukuran memakai cache lokal dan tidak merender sourceRect tiap potongan
pada jalur Keep Original Align. Layer pengukuran dan potongan sementara dibersihkan
jika proses gagal, sedangkan layer asli tetap aktif.

Source Text pada potongan merupakan snapshot teks yang dievaluasi pada frame
Split. Source Text expression dan keyframe yang tersalin dinonaktifkan/dilepas
hanya pada potongan, agar tidak menampilkan kembali teks penuh. Source Text asli
tidak diubah. Text animator dan layer effects masih disalin; selector berbasis
textIndex/textTotal dapat berperilaku berbeda setelah jumlah karakter berubah.

AE 24.3+ menggunakan composed line ranges untuk paragraph text yang wrap otomatis.
Pada host lama, wrapped paragraph yang tidak memiliki pemetaan composed range
mengembalikan pesan yang meminta point text atau line break eksplisit, alih-alih
menghasilkan posisi perkiraan. Point text dengan baris eksplisit tetap memakai
baseline tanpa API composed range baru.

`tests/text-split.cjs` menjalankan host splitter terhadap fixture geometri font
proporsional dengan ink bounds berbeda dari advance, kerning, tracking, leading,
baris kosong, paragraph wrap, transform 2D/3D dan parent bertransform. Karakter,
kata, serta baris dibandingkan dengan posisi glyph sumber pada beberapa waktu.
Tes juga mencakup Position/Anchor expression, keyframe, controller null,
Source Text snapshot, JSON shim legacy dan pembersihan saat gagal: **3.390
pemeriksaan geometri host**, terintegrasi dalam total regresi di atas.

Ini merupakan tes dengan model host, bukan pengukuran piksel atau font engine
AE sebenarnya. Font campuran, ligature lintas batas split, teks RTL/vertikal,
text-on-path dan selector animator perlu validasi langsung. Tidak ada proyek
AE pengguna yang dibuka atau diubah untuk pengujian.

Rujukan struktur baseline dan range: [Adobe TextDocument](https://developer.adobe.com/after-effects/uxp/after-effects-api/textdocument)
dan [Adobe ComposedLineRange](https://developer.adobe.com/after-effects/uxp/after-effects-api/composedlinerange).
Halaman tersebut mendokumentasikan API UXP; implementasi ini tetap berupa
ExtendScript, dengan pengecekan keberadaan composed range pada host.

## Akhir kurva Elastic, Wave, dan Bounce — 2 November 2026

Audit batas keyframe menemukan diskontinuitas nyata pada rumus, meskipun preview
dan expression sebelumnya menghasilkan angka yang sama. Untuk parameter default,
pada t=1−0.0000001 Elastic masih berada di 1.0573725227, lalu berubah ke 1 tepat
di keyframe. Amplitude sebelumnya mengalikan seluruh respons, termasuk nilai
targetnya. Wave default justru mendekati 0 sebelum dipaksa menjadi 1; phase dan
amplitude tertentu juga menyebabkan lompatan di awal interval. Bounce sudah
kontinu posisinya, tetapi kecepatan pendaratan terakhir masih nonzero (sekitar
0.6875 satuan progress/waktu ternormalisasi pada default), lalu berhenti mendadak.

Elastic sekarang memakai envelope finite-duration yang mencapai nol beserta
turunan pertama dan kedua pada akhir interval. Amplitude memperkuat osilasi di
sekitar target, tanpa mengalikan nilai target. Wave memakai transisi quintic
0→1 ditambah gelombang dengan envelope bell; kedua ujung tepat pada keyframe
dan mencapai kecepatan nol. Bounce me-remap waktu lokal pantulan terakhir
dengan u+u²(1−u), sehingga pendaratan terakhir berkecepatan nol; pantulan
sebelumnya, tinggi pantulan dan durasi interval tetap dipertahankan.

Perhitungan diperbarui pada sampler preview dan pembuat expression yang dikirim
ke AE. Bake menerima expression yang sama dan diuji terhadap hasil samplingnya.
Tidak ada clamp nilai gerakan yang membuang overshoot. Karakter kurva Elastic
dan Wave memang berubah karena gain/envelope sekarang mengarah ke target yang
benar, termasuk pada decay rendah dan frequency/phase pecahan. Bézier dan
Custom tetap kontinu ke nilai akhir; slope pilihan pengguna tidak dipaksa nol.
Steps tetap merupakan kurva diskret, termasuk langkah terakhirnya.

`tests/graph-endpoints.cjs` menambahkan **13.125 pemeriksaan** untuk 149 kombinasi
parameter Elastic/Wave/Bounce, kesamaan preview/expression, limit sebelum dan
sesudah keyframe, kecepatan akhir, segmen berdurasi fractional, keyframe bersama,
gerak balik, scalar/vector/RGBA, serta kontinuitas Bézier/Custom dan perilaku
Steps. Regresi host juga membandingkan Bake ketiga engine untuk scalar dan vector.
Tes browser pada source serta bundle produksi memeriksa sampel ujung preview,
payload Apply dan mengevaluasi expression hasil bundle sesaat sebelum keyframe
terakhir. Screenshot Elastic: `.tmp/src-elastic-finish.png` dan
`.tmp/dist-elastic-finish.png`. Pengujian AE masih berupa model host/VM, bukan
playback langsung di aplikasi AE.

Expression yang sudah berada di timeline menyimpan rumus lama sebagai teks.
Sesudah reload panel, Apply ulang pada properti/keyframe terkait diperlukan
untuk memakai rumus baru. Baked keyframe lama juga perlu di-bake ulang dari
endpoint sumber; perubahan extension tidak menulis ulang proyek secara otomatis.

## Layout engine dan Wave Constant — 3 November 2026

Reproduksi browser pada 480×1100 menunjukkan gutter scrollbar yang berubah
antar engine: navbar/grafik kehilangan 4 CSS px pada engine yang kontennya perlu
scroll. Jumlah row kontrol yang berbeda juga mengubah posisi Bake sampai 61 px.
Navbar engine sebelumnya berada di dalam konten scroll. Transition CSS yang
mencakup seluruh properti turut menganimasikan padding/font saat breakpoint
panel berubah, sehingga ukuran navbar bergerak selama beberapa frame.

Navbar engine sekarang berada di luar area scroll, dengan flex-shrink dimatikan.
Gutter scroll grafik selalu disediakan dan scroll anchoring dinonaktifkan.
Kontrol keenam engine memakai satu grid dengan luas yang mengikuti panel
tertinggi; panel tidak aktif disembunyikan lewat visibility sehingga tidak dapat
difokuskan, namun tetap menyediakan ukuran layout yang konsisten. Satu tombol
Hide/Show Control menutup seluruh grid dan mempertahankan status collapse saat
pindah engine. Transition navbar dibatasi pada warna/background/border, bukan
ukuran. Header Value/Speed serta hint zoom diperbarui sesuai engine aktif.

Wave menambahkan parameter `envelope`, dengan pilihan UI SMOOTH dan CONSTANT.
SMOOTH tetap merupakan default dan fallback untuk preset lama tanpa field baru.
CONSTANT memakai gelombang dengan baseline 0.5 dan amplitudo tetap pada bagian
inti interval. Join quintic di kedua ujung menyambungkan gelombang ke nilai
keyframe 0 dan 1 dengan kecepatan nol; durasi join dinormalisasi sebagai
min(0.2, 0.5/abs(frequency)). Dengan begitu puncak/trough reguler tetap sama
tinggi, tanpa mengembalikan snap pada keyframe untuk phase/frequency pecahan.
Bagian join memang bukan gelombang beramplitudo konstan. Amplitude/frequency/
phase tetap berlaku dan tidak ada clamp yang membuang overshoot.

Preview dan expression menghasilkan rumus yang sama untuk kedua mode. Parameter
ikut dalam snapshot/preset dan Undo/Redo. Bake Wave Constant juga dibandingkan
dengan expression pada waktu sampling aktual. Tes numerik mencakup 80 kombinasi
Constant tambahan, puncak/trough yang sama tinggi, pure wave di bagian inti,
endpoint/kecepatan akhir, fallback preset lama, serta langkah frame terakhir
pada default 24/30/60 fps agar join tidak menyembunyikan snap dalam satu frame.

Tes UI membandingkan rectangle navbar, canvas dan posisi Bake keenam engine pada
480×1100, 360×700 dan 240×400, memeriksa navbar saat scroll, collapse lintas
engine, judul Value/Speed, tombol mode, Undo/Redo, roundtrip preset dan payload
Apply dari source serta bundle produksi. Screenshot pemeriksaan tersedia di
`.tmp/src-wave-constant.png`, `.tmp/dist-wave-constant.png`,
`.tmp/src-steps-layout.png` dan `.tmp/dist-steps-layout.png`.
Tidak ada loop render atau dependency baru. Validasi ini menggunakan browser
dan model host; playback langsung AE belum dijalankan.

## Anchor Point — 4 November 2026

Tool Anchor ditambahkan di bawah navbar engine Graph. Header tetap mudah diakses
saat konten scroll; isi tool dapat di-show/hide secara independen dari kontrol
kurva. Tema memakai warna, font, border dan aksen teal Graph. Preferensi
tersimpan di `tools.anchor` tanpa mengganti preset atau settings yang sudah ada.

Kontrol menyediakan grid 9 titik yang langsung Apply, slider dan input numerik
X/Y, koordinat bounds persen atau piksel layer, Z untuk layer 3D dengan Keep Z,
Content/Layer bounds, include extents, Sync AE, Reset kontrol dan Apply Anchor.
Persen dihitung untuk bounds masing-masing layer terpilih; piksel merupakan
koordinat lokal yang sama pada setiap layer. Sync membaca layer pertama yang
dipilih. Slider mengubah pengaturan lokal; host hanya dipanggil saat Sync,
Apply atau klik grid, dengan satu panggilan mutasi aktif pada satu waktu.

Keep visual position mengacu pada frame komposisi aktif. Target Content memakai
sourceRectAtTime sehingga left/top negatif pada teks dan bentuk diperhitungkan.
Anchor baru ditentukan tanpa pembulatan. Delta Anchor diproyeksikan melalui
toWorldVec, lalu fromWorldVec parent untuk mendapatkan kompensasi Position.
Pengukuran ini memakai Point3D Control sementara pada layer yang sama, agar
tidak mengubah indeks layer. Probe dihapus dalam finally. API vector dirujuk
pada [Adobe Expression Language Reference](https://helpx.adobe.com/after-effects/desktop/work-with-expressions/expression-language-reference/expression-language-reference.html).

Anchor dan Position keyframes digeser dengan offset tetap tanpa menghapus key,
mengubah waktu/easing, atau menyatukan separated Position. Untuk expression
yang tidak otomatis mengikuti pergeseran pre-expression value/key, host menambah
koreksi konstan setelah mengevaluasi expression asli. Metadata wrapper membuat
penerapan berulang tidak menumpuk wrapper. Expression Graph yang berbasis key
tetap memakai key yang sudah dikompensasi; reapply Graph diuji tidak kehilangan
kompensasi. Pergeseran ini memang mengubah pivot untuk animasi Scale/Rotation
selanjutnya, bukan menjaga lintasan pivot lama untuk seluruh durasi animasi.

Host membandingkan beberapa titik dunia sebelum/sesudah pada frame aktif,
termasuk basis Z pada layer 3D, dengan toleransi 0.001 satuan koordinat dunia.
Jika dependent transform mengubah posisi, data property dipulihkan dan layer
dilaporkan gagal. Satu Undo group mencakup operasi pada seluruh seleksi. Layer
locked/tidak memiliki Anchor dan key Position roving dilaporkan sebagai skipped;
roving belum ditulis ulang karena pengeditan posisi dapat mengubah waktu key.
Konten tanpa bounds dapat memakai koordinat px/Layer bounds. Include extents
mengikuti kemampuan native sourceRectAtTime; bukan analisis alpha piksel atau
bounds efek/mask yang sudah dikomposit.

`tests/anchor-point.cjs` menambah **11.900 pemeriksaan geometri/pemulihan**,
termasuk 576 penempatan grid dengan kombinasi 2D/3D, parent, negative/nonuniform
scale, separated Position, animasi Anchor/Position/Scale/Rotation/Orientation,
serta expression. Kasus tambahan menguji piksel/Z desimal, layer/extents bounds,
multi-selection, roving/locked/invalid input, rollback dependent transform,
pembersihan probe, expression multiline dengan JSON shim, wrapper berulang,
dan reapply Graph. Model memakai transform matriks independen dari kode host.

Browser source/bundle memeriksa hide/show, Sync presisi, grid, perubahan slider
yang belum Apply, konversi unit, XYZ, busy lock, pesan error, penyimpanan,
komunikasi hotload host dan akses tombol pada 240×400, 360×700 serta 480×900.
Screenshot: `.tmp/src-anchor-panel.png` dan `.tmp/dist-anchor-panel.png`.
Tidak ada polling seleksi atau loop render baru. Tes ini belum merupakan
eksekusi native fitur Anchor di AE 22–26; tidak ada klaim kesamaan piksel 100%
untuk setiap proyek, effect, expression atau konfigurasi kamera.

## Batas validasi dan uji AE yang masih diperlukan

| Host | Validasi langsung dalam AE |
| --- | --- |
| AE 22.x | Belum dijalankan |
| AE 23.x | Belum dijalankan |
| AE 24.x | Belum dijalankan |
| AE 25.x | Belum dijalankan |
| AE 26.x | Belum dijalankan |

Checklist uji host: OneD, Scale 2D/3D, Position spatial/separated, RGBA,
Hold/Linear/Auto Bezier, spatial path melengkung dan roving keys, banyak interval,
Loop, Posterize pada komposisi 23.976/29.97 fps, JavaScript/Legacy expression
engine, Undo, serta target Shake Layer/Null/Adjustment.

Preview Shake merupakan demonstrasi dengan marker dan rentang waktu sintetis.
Durasi layer, marker buatan pengguna, master slider yang sudah dikeyframe,
parenting, perspektif kamera, dan tumpukan efek di komposisi tetap dapat mengubah
hasil visual. Kesamaan rumus kanal sudah diuji; kesamaan piksel hasil komposit
belum diuji. Preview Text mengikuti rumus selector host setelah koreksi di atas,
tetapi masih memerlukan perbandingan visual langsung. Preview STUDIO dan preset
FFX juga belum dinyatakan identik dengan AE.

Opsi seperti `hideEdges`, `rotPivot`, dan `exposeControls` masih membutuhkan audit
fitur tersendiri: payload tersedia, tetapi dukungan host tidak lengkap. Jangan
menganggap opsi tersebut telah tervalidasi hanya dari preview.

Bake Shake mempertahankan keyframe yang sudah ada. Rancangan penghapusan keyframe
lama di work area ditolak review otomatis dan tidak diterapkan; perbaikan yang
dipakai hanya memperbaiki sampling rentang, mempertahankan expression sampai
penulisan sukses, memeriksa target yang baru dibuat, serta mencakup Transform Effect.

## Rujukan API

- [Adobe: perbedaan expression engine](https://helpx.adobe.com/after-effects/desktop/work-with-expressions/expression-basics/legacy-and-extend-script-engine.html).
- [Adobe: interpolasi keyframe](https://helpx.adobe.com/uk/after-effects/desktop/animate-in-after-effects/animation-keyframes/keyframe-interpolation.html).
- [After Effects Scripting Guide: Property](https://ae-scripting.docsforadobe.dev/property/property/), khususnya ukuran array temporal ease, expressionError, dan setValuesAtTimes.
- [Fixture Transform Effect pada Skia](https://skia.googlesource.com/skia/+/4ce55b0c2fc9/resources/skottie/skottie-transform-effect.json), untuk memeriksa match name dan tipe scalar skala.
