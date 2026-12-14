# SukaJalan · Smart Wheelchair V3.2

Website monitoring dan kendali untuk prototipe kursi roda mini SMART-WHEEL (UAS IoT × Machine Learning).
ESP32-S3 menjalankan model Random Forest di alat, menulis hasilnya ke Firebase Realtime Database,
dan website ini membaca hasil itu. Website tidak menjalankan model.

Demo: https://randkurn.xyz/nfs (dialihkan ke https://randkurn.xyz/Smart-Wheel-Project-IoT-x-ML/)

## Tautan

| Apa | Tautan |
|---|---|
| Website (GitHub Pages) | https://randkurn.xyz/nfs |
| Repositori | https://github.com/randkurn/Smart-Wheel-Project-IoT-x-ML |
| Notebook training model (Colab) | https://colab.research.google.com/drive/1Q4uPFf-HIfhhcroqPcl_CnibUmRvBvVI?authuser=1#scrollTo=0b2aff6b |
| Desain UI (Figma) | https://www.figma.com/design/3jsHfU9YIiZDpOq27E3KV6/Untitled?node-id=0-1&t=onJeTbobgwmHDc62-1 |
| Firebase Realtime Database | https://iot-ml-cihuyasik-default-rtdb.asia-southeast1.firebasedatabase.app/ |
| Broker MQTT (WebSocket) | `wss://broker.emqx.io:8084/mqtt` |

## Arsitektur

```
2× VL53L0X + MPU6050 ──► Arduino UNO ── 10 Hz ──► ESP32-S3 ◄── ESP-NOW ── Remote ESP32-C3
                                                     │  RF 30 pohon (C++) + adaptive speed limiter
                                  encoder roda ──────┤
                                                     ├──► TB6612FNG ──► 2 dinamo (+ rem elektronik)
                                                     ├──► Firebase RTDB  /wheelchair/live, /wheelchair/recordings
                                                     └──◄ MQTT cmd/*  (broker EMQX)

Website ── baca ──► Firebase RTDB
Website ── kirim ─► MQTT cmd/*
```

Alur prediksi di ESP32-S3: sensor dibaca 10 Hz, 10 sampel masuk satu jendela, model menghitung 5 fitur
lalu memilih kelas jalan. Hysteresis menahan kelas: turun ke kelas lebih rusak butuh 4 jendela berturut-turut
(confidence minimal 60%), naik kembali ke normal butuh 15 jendela. Batas PWM per kelas: normal 185,
bergelombang 130, berlubang 90. Model hanya menilai saat kursi maju dengan encoder ≥150 pulsa/s; di luar itu
kelas ditahan normal.

## Halaman

| Rute | Isi |
|---|---|
| `#/` Dashboard | Kondisi jalan, kendali cepat, event terbaru, 5 fitur model, pembatas kecepatan, tren real-time |
| `#/kendali` Kendali | D-pad (tahan untuk jalan), keyboard WASD/panah, joystick, mode otomatis, rem dinamo, saklar adaptive limiter, rekam dataset, visual 3D |
| `#/sensor` Sensor | ToF, encoder, IMU, kemiringan, info sistem, visual 3D kursi |
| `#/ml` Evaluasi ML | Metrik model V3.2 dari notebook: confusion matrix, per kelas, train/val/test/LOPO, perbandingan 9 model, pemilihan fitur, uji 12 skenario |
| `#/history` Histori | Prediksi ML per tanggal dan model yang dipakai, rekaman dataset dari Firebase (unduh CSV 20 kolom), log event |
| `#/settings` Pengaturan | Sumber data (Firebase atau simulator), path database, broker MQTT, cek koneksi |

Firebase hanya menyimpan snapshot terakhir. Histori ML per tanggal dicatat oleh browser yang membuka website
(localStorage, 60 hari), jadi tiap perangkat punya catatannya sendiri.

## Data Firebase

`/wheelchair/live` ditimpa ESP32-S3 setiap detik. Field yang dipakai website:

| Kelompok | Field |
|---|---|
| Status | `device_id`, `uptime_ms`, `uno_online`, `tof_valid`, `is_moving`, `adaptive_enabled`, `brake_manual` |
| Prediksi | `road_class` (`normal`/`bergelombang`/`berlubang`), `confidence` (0–100), `window_fill` |
| Motor | `user_pwm`, `target_max_pwm`, `max_pwm`, `final_pwm`, `motor_status`, `control_source` |
| Fitur model | `f_tof_std_max`, `f_tof_std_mean`, `f_acc_std_mag`, `f_ori_mag`, `f_acc_per_speed` |
| Sensor mentah | `tof_kiri_mean`, `tof_kanan_mean`, `raw_tof_kiri_std`, `raw_tof_kanan_std`, `raw_ax_std`, `raw_ay_std`, `raw_az_std`, `raw_pitch_mean`, `raw_roll_mean`, `raw_enc_speed_avg` |
| Rekam | `rec_active`, `rec_count`, `rec_uploading`, `rec_status` |

Website menganggap alat offline kalau `uptime_ms` tidak berubah lebih dari 4,5 detik.

`/wheelchair/recordings/<sesi>` berisi `meta` (label, jumlah sampel, chunk) dan `chunks` berupa CSV 10 Hz.

## Perintah MQTT

Semua topik memakai prefix `sw_v3_cihuyasik_9737/`.

| Topik | Payload | QoS |
|---|---|---|
| `cmd/drive` | `{"cmd":"MAJU","speed":140}` (`MAJU`, `MUNDUR`, `KIRI`, `KANAN`, `STOP`) | 0 |
| `cmd/servo` | `{"angle":90}` rem aktif, `{"angle":0}` rem lepas | 1 |
| `cmd/auto` | `{"action":"start","duration":5,"speed":140,"brake":true}` atau `{"action":"stop"}` | 1 |
| `cmd/adaptive` | `{"enabled":true}` | 1 |
| `cmd/record` | `{"action":"start","label":"normal","session":"normal_20261214..."}` atau `{"action":"stop"}` | 1 |

Firmware tidak menghentikan motor sendiri kalau perintah web berhenti datang. Karena itu website mengirim
`STOP` saat tombol dilepas, jendela kehilangan fokus, tab disembunyikan, atau pengguna pindah halaman.
Remote ESP32-C3 menang atas website selama 1,5 detik setelah tombol remote terakhir ditekan.

## Model V3.2

Random Forest 30 pohon, kedalaman maks 6, min 8 sampel per daun, 56,4 KB setelah diekspor ke C++.

| Data uji (840 sampel) | Nilai |
|---|---|
| Accuracy | 0,9798 |
| Precision (macro) | 0,9822 |
| Recall (macro) | 0,9789 |
| F1 (macro) | 0,9804 |
| F1 LOPO (kecepatan tak terlihat) | 0,9651 |

Dataset: 4.176 baris dari 9 file rekaman (3 kelas × PWM 105/135/165). Pembagian train 2.411 (2.829 setelah SMOTE),
validasi 745, test 840. Rincian lengkap ada di halaman Evaluasi ML dan notebook Colab.

Catatan: notebook mencetak teks "Normal->Berlubang 0/237", padahal confusion matrix-nya berisi 2 sampel
normal yang terbaca berlubang. Website memakai angka dari matriks.

## Menjalankan lokal

Butuh Node.js 20.

```bash
npm ci
npm run dev        # http://localhost:5173
npm run build      # cek tipe + build ke dist/
```

Tanpa `.env`, website langsung memakai Firebase dan broker proyek V3.2. Untuk mengganti, salin `.env.example`
ke `.env` lalu isi nilainya. Pengguna juga bisa mengubahnya dari halaman Pengaturan; nilai itu tersimpan di browser.

Mode simulator membuat data tiruan berformat sama dengan `/wheelchair/live`, jadi kamu bisa mencoba
semua halaman tanpa alat. Pilih di Pengaturan → Sumber data → Simulator.

## Deploy ke GitHub Pages

Workflow `.github/workflows/deploy.yml` membangun dan menerbitkan website setiap ada push ke `main`.

1. Buka repositori di GitHub → Settings → Pages.
2. Pada Build and deployment → Source, pilih **GitHub Actions**.
3. Push ke `main`, lalu pantau tab Actions. Setelah hijau, website tampil di
   https://randkurn.xyz/Smart-Wheel-Project-IoT-x-ML/

Website memakai `base: './'` dan HashRouter (`/#/kendali`), jadi refresh di halaman mana pun tidak menghasilkan 404.
Kalau ingin konfigurasi lain saat build, isi Settings → Secrets and variables → Actions → Variables
dengan nama yang sama seperti di `.env.example` (`VITE_FIREBASE_DATABASE_URL`, `VITE_MQTT_URL`, dan seterusnya).

### Deploy manual lewat branch `gh-pages`

Pakai cara ini kalau GitHub Actions tidak bisa jalan di akunmu (misalnya akun terkunci karena billing).
Pages → Source: **Deploy from a branch**, branch `gh-pages`, folder `/ (root)`. Lalu setiap mau update:

```bash
npm run build
cd dist && touch .nojekyll && git init -b gh-pages && git add -A && git commit -m "build"
git push -f https://github.com/randkurn/Smart-Wheel-Project-IoT-x-ML.git gh-pages
```

## Keamanan

- API key Firebase web memang tampil di browser. Yang melindungi data adalah Security Rules. Batasi tulis ke
  `/wheelchair` hanya untuk alat (misalnya lewat Firebase Auth) dan buka baca saja untuk website.
- `broker.emqx.io` adalah broker publik. Siapa pun yang tahu prefix topik bisa mengirim perintah ke kursi.
  Untuk pemakaian di luar demo, pakai broker sendiri dengan username/password dan ACL per topik.
- Rem dinamo dan pembatas kecepatan berjalan di ESP32-S3. Website hanya meminta; keputusan akhir tetap di alat.

## Struktur kode

```
src/
  config.ts, model.ts, settings.ts   konstanta, data evaluasi model, pengaturan koneksi
  data/       store, sumber Firebase, simulator, kendali MQTT, histori ML, CSV
  hooks/      kesegaran data, preferensi kendali, tahan-untuk-jalan
  components/ kartu dashboard, grafik, visual 3D, layout
  pages/      enam halaman di atas
```

Desain UI awal: WHEELCARE oleh Nayla (Figma). Stack: Vite 6, React 18, TypeScript, Recharts, Three.js, Firebase SDK, MQTT.js.
