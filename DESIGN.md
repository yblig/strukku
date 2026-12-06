# StrukKu — design
Interpretation: "aplikasi pembuat resep/receipt" = aplikasi **kasir & struk** untuk warung/toko kecil,
dicetak ke printer thermal Bluetooth (58/80 mm, ESC/POS, Bluetooth Classic SPP), plus pembukuan
pemasukan & pengeluaran. Harus mudah untuk ibu-ibu pemilik usaha tanpa terlihat "kekanak-kanakan":
tulisan besar & jelas, tombol besar, label kata + ikon, tanpa istilah teknis — tapi tampilannya
rapi seperti aplikasi bisnis profesional.

## Pitch
Kasir di HP: pilih barang → bayar → struk tercetak. Semua penjualan, pemasukan, dan pengeluaran
tercatat otomatis, laporan laba langsung jadi. Pengeluaran & laporan dikunci PIN.

## Navigasi
Tab bawah: Beranda · Riwayat · **Kasir** (tombol tengah besar) · Keuangan (PIN) · Menu
Stack di atas tab untuk detail/form. Tombol Back Android: tutup sheet/dialog → pop stack → ke Beranda → tekan 2x keluar.

## 40+ fitur
Kasir & struk
1. Kasir cepat: grid produk dengan kategori, ketuk = tambah
2. Item manual (nama + harga tanpa katalog)
3. Cari produk
4. Ubah jumlah, harga & diskon per item
5. Diskon total (% atau Rp)
6. Pajak/PPN % dan biaya layanan % (opsional)
7. Metode bayar: Tunai, QRIS, Transfer, E-Wallet
8. Hitung kembalian otomatis + tombol uang cepat (Uang pas, 10rb … 100rb)
9. Kasbon/utang (bayar nanti) dan pelunasan
10. Simpan pesanan (tahan/park) lalu lanjutkan nanti
11. Nama pelanggan & catatan pada transaksi
12. Nomor struk otomatis dengan awalan yang bisa diatur
13. Pratinjau struk mirip kertas thermal
14. Cetak struk via Bluetooth (ESC/POS)
15. Kertas 58 mm / 80 mm
16. Logo toko tercetak di struk (dithering hitam-putih)
17. Nama toko, alamat, telepon, teks header & footer bisa diubah
18. QR code di struk (mis. Instagram/WA/QRIS teks)
19. Jumlah salinan cetak (1–3) & potong kertas otomatis (80 mm)
20. Cetak ulang struk dari riwayat
21. Bagikan struk sebagai gambar (WhatsApp, dll)
22. Batalkan (void) transaksi dengan PIN, stok dikembalikan
Produk
23. Produk dengan kategori, warna & emoji
24. Stok + peringatan stok menipis
25. Harga modal → hitung laba
26. Kategori bisa ditambah/diubah
Keuangan
27. Catat pemasukan lain (bukan penjualan)
28. Catat pengeluaran berkategori (Bahan, Gaji, Listrik, Sewa, Transport, …)
29. PIN untuk membuka Keuangan/Pengeluaran
30. Pilihan kunci tambahan: Laporan, Pengaturan, Batal transaksi, saat buka aplikasi
31. Pertanyaan pemulihan jika lupa PIN
32. Ringkasan hari ini di Beranda (penjualan, pengeluaran, laba)
33. Grafik penjualan 7 hari
34. Laporan periode (hari ini, 7 hari, bulan ini, bulan lalu, semua)
35. Laba rugi (omzet − modal − pengeluaran + pemasukan lain)
36. Produk terlaris & rincian metode bayar
37. Cetak laporan / tutup kasir ke printer
38. Ekspor CSV (bisa dibuka di Excel/Sheets)
39. Backup & pulihkan data (file JSON)
40. Riwayat transaksi dengan cari & filter
41. Daftar pelanggan + total belanja & utang
Kenyamanan
42. Tulisan besar (mode mudah dibaca)
43. Mode gelap / terang / ikut sistem
44. Suara & getar bisa dimatikan
45. Sambung otomatis ke printer terakhir
46. Data contoh untuk mencoba

## Art direction
Palette "Kasir Hangat" (light): bg #F4F2ED, surface #FFFFFF, primary #0E7C66, primary-dark #095A4A,
accent #F2A93B, income #17A34A, expense #DC4B3E, text #1B2320, muted #6A7470, line #E6E2DA.
Dark: bg #0F1312, surface #19201E, primary #34C3A2, text #EEF2F0.
Font: Plus Jakarta Sans (UI, buatan Indonesia), JetBrains Mono (pratinjau struk).
Shapes: kartu radius 20, tombol radius 16, tinggi tombol ≥ 56 px, bayangan lembut.

## Audio
SFX: tap, add (pop), remove, cash (bayar), success, print, error, toggle, whoosh. Tanpa musik (aplikasi kerja).

## Save data
storage key `db` (versi skema 1): settings, products, categories, sales, finance, customers, held, counters.

## v1.4 — 40 fitur tambahan (Menu → Fitur Lainnya)
Nama pelanggan sekarang opsional di semua alur (termasuk bayar nanti / kasbon).

Kasir & pembayaran
47. Kalkulator di kasir, hasil langsung jadi item
48. Scan barcode / QR produk pakai kamera
49. Pintasan keyboard (F2 cari, F4 kalkulator, F7 scan, F8 manual, F9 bayar, F10 tahan)
50. Catatan per item (dicetak di nota)
51. Kode voucher promo (persen / rupiah, minimal belanja, tanggal, kuota)
52. Poin member otomatis tiap belanja
53. Tukar poin jadi potongan
54. Saldo deposit pelanggan (isi / kembalikan)
55. Bayar pakai saldo
56. Gambar QRIS toko tampil saat bayar QRIS
57. Info rekening di halaman bayar & nota
58. Cap LUNAS / BELUM LUNAS di nota
Laundry & pesanan
59. Layanan kilat (+% & selesai hari ini)
60. Jumlah potong pakaian di nota
61. Pilihan pewangi
62. Minimal order per layanan (misal min 3 kg)
63. Lama pengerjaan per layanan → estimasi selesai otomatis
64. Foto kondisi barang (IndexedDB, maks 3)
65. Nomor rak penyimpanan
66. Antar ke rumah
67. Pengingat cucian lama belum diambil + WA
68. Template pesan WhatsApp bisa diubah
Pelanggan
69. Grup pelanggan + filter
70. Ulang tahun + ucapan WA
71. Catatan / kebiasaan pelanggan muncul di kasir
72. Broadcast promo WA per grup
73. Impor pelanggan dari CSV
Keuangan & laporan
74. Anggaran pengeluaran per kategori + peringatan
75. Tagihan rutin bulanan
76. Utang ke supplier
77. Hitung uang laci per lembar / koin
78. Bandingkan dengan periode sebelumnya
79. Pelanggan terbaik
80. Kalender penjualan
81. Rekap harian ke WhatsApp pemilik
Produk & aplikasi
82. Cetak label harga + QR
83. Pencarian global
84. Tugas harian
85. Riwayat aktivitas
86. Pusat pengingat di Beranda

## v1.5 — 20 fitur keren
87. Layar pelanggan (pesanan, total & QRIS untuk pembeli)
88. Suara total, kembalian & terima kasih (text-to-speech, angka dibaca dalam kata)
89. Warna aplikasi (hijau, biru, ungu, pink, oranye, toska, hitam)
90. Konfeti saat target harian tercapai
91. Promo otomatis per hari / jam
92. Diskon otomatis per grup pelanggan
93. Jadwal jemput rutin + WA "otw jemput"
94. Rute antar + Google Maps
95. Pelanggan lama tidak datang + WA sapa
96. Perkiraan omzet akhir bulan
97. Grafik omzet 12 bulan
98. Produk paling untung (30 hari)
99. Produk tidak laku (30 hari)
100. Statistik cucian masuk hari ini (kg, potong, nota)
101. Rating kepuasan pelanggan + ringkasan
102. Catatan komplain + penyelesaian
103. Daftar harga: kirim WA / salin / cetak
104. Struk hemat kertas
105. Hitung mundur estimasi selesai
106. Layar penuh untuk tablet kasir
Tombol scan otomatis disembunyikan di mode laundry (bisa dinyalakan di Tampilan & Suara).

## v1.6 — Aplikasi Kasir & Owner + sinkron
- Dua APK dari satu kode (VITE_ROLE): StrukKu Kasir (com.yblig.strukku) & StrukKu Owner (com.yblig.strukku.owner).
- Kasir: kasir, cucian, pelanggan, nota hari ini. Tanpa keuangan, laporan, arsip lama.
- Owner: beranda ringkas, arsip semua nota, laporan (tombol tengah), keuangan, analisis, ubah harga/produk. Tanpa kasir.
- Web: peran dipilih di Menu → Sinkron Kasir & Owner (Lengkap / Kasir / Owner).
- Sinkron: /api/sync (Vercel Function) + Vercel Blob privat stores/<kode>/db.json. Rekaman per id, last-write-wins,
  tombstone untuk hapus, ETag ifMatch untuk penulisan bersamaan. Kode sambung = kode toko 8 + kunci 16 (QR).
- Otomatis tiap 10 menit, saat dibuka/ditutup (jeda min 3 menit kasir, 1 menit owner) supaya kuota gratis cukup.
