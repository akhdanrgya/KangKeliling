# KangKeliling

Cari abang keliling di sekitarmu: lihat posisinya langsung di peta, cek menu dan harganya, lalu ikuti rutenya.

## Yang bisa dilakukan

- **Peta realtime.** Abang yang lagi keliling muncul dengan bunyi khasnya dan bergerak langsung.
- **Area ramai.** Peta berwarna sesuai jumlah pedagang dalam radius 300 m: kuning 2, oranye 3–4, merah 5 atau lebih.
- **Rute.** Jalan kaki atau kendaraan, dan dihitung ulang kalau abangnya pindah.
- **Katalog.** Cari nama abang atau menu, saring per jenis, urut dari yang terdekat.
- **Mode pedagang.** Buka lapak, atur menu, lalu tekan "Mulai keliling".

Peta dan katalog bisa dibuka tanpa akun. Akun dipakai untuk berjualan dan memberi nilai.

## Menjalankan

Butuh Docker dan Node 24.

```bash
docker compose up -d --build
npm install
npx expo start
```

Tekan `w` untuk web, atau pindai kode QR dengan Expo Go. HP dan laptop harus satu WiFi, dan firewall laptop harus mengizinkan port 4000 dan 8081.

Saat pertama jalan, 12 pedagang contoh muter di sekitar Tebet, Jakarta. Untuk memindahkan atau mematikannya, salin `.env.example` ke `.env`, ubah `DEMO_CENTER` atau `DEMO`, lalu ulangi `docker compose up -d`.

## Susunan

| Folder | Isi |
| --- | --- |
| `src/app` | Layar (Expo Router) |
| `src/components` | Komponen tampilan dan peta |
| `src/state` | Sesi, lokasi, pedagang realtime, rute |
| `src/lib` | Logika murni: jarak, area ramai, format, klien API |
| `server/src` | API Fastify, WebSocket, skema Postgres |

### Cara kerja lokasi realtime

1. HP pedagang mengirim posisi lewat WebSocket `/live` tiap bergeser sekitar 10 m, dan tiap 30 detik saat diam.
2. Server menyimpan posisi terakhir di memori dan menyebarkan perubahannya paling banyak sekali per detik.
3. Postgres ditulis tiap 10 detik, supaya posisi tetap ada setelah server dinyalakan ulang.
4. Pedagang yang tidak terdengar selama 3 menit otomatis turun dari peta.

### Privasi

- Posisi pembeli tidak dikirim ke server KangKeliling. Saat meminta rute, titik awal dan tujuan dikirim ke server rute OpenStreetMap.
- Posisi pedagang hanya ada selama ia keliling. Begitu berhenti, posisinya dihapus dan riwayatnya tidak disimpan.

## Tes

```bash
npm test
npm run typecheck
cd server && npm install && npm test   # API harus sedang jalan
```

## Batasan saat ini

- Posisi pedagang terkirim selama aplikasinya terbuka. Pelacakan di latar belakang butuh development build.
- Gambar peta (OpenFreeMap) dan rute (OSRM milik FOSSGIS) masih lewat internet. Server rute itu untuk pemakaian ringan, jadi pasang sendiri sebelum rilis lewat `EXPO_PUBLIC_ROUTE_URL`.
- API lokal memakai HTTP. Untuk rilis, taruh di belakang HTTPS.
