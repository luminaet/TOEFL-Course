# Update: Broadcast + pengawasan diatur tutor

Ganti 4 file (lumina-camview.js, index.html, content-manager.html tidak berubah dari paket sebelumnya):
tutor.html, Code.gs, lumina-pretest.js, lumina-cam.js
Code.gs: tempel utuh > Deploy > New version (deployment yang sama).

## Pengawasan kini diatur tutor
- Tutor: menu Broadcast > "Pengamanan Pre-Test" > centang > Simpan. Wajib sudah menghubungkan folder Drive di menu Drive.
- Foto masuk ke folder Drive TUTOR (subfolder "Pengawasan Pre-Test"), bukan folder admin. Admin tetap bisa melihat di Rekap > Pengawasan Pre-Test; tutor lewat Mahasiswa saya > 📷.
- Mahasiswa tanpa kelas, atau kelas yang tutornya belum mengaktifkan, tidak diawasi. Melepas folder Drive otomatis menonaktifkan pengawasan.
- Teks persetujuan sudah diganti sesuai permintaan.

## Menu Broadcast (Panel Tutor)
1. Tautan grup WhatsApp per kelas (harus tautan chat.whatsapp.com/...).
2. Pengamanan Pre-Test (di atas).
3. Buat pemberitahuan: Latihan / Pre-Test / Materi / Akun login / Laporan mingguan. Pilih kelas, item, target, tenggat, jenis pesan (baru/pengingat), catatan. Pratinjau bisa diedit. Tombol: Salin & buka grup WhatsApp, Salin saja, Kirim lewat WhatsApp (pilih chat).
- Akun login: hanya nama + username, tanpa password.
- Laporan mingguan: tombol "Buat PDF laporan kelas" memakai laporan yang sudah ada (dialog cetak > Simpan sebagai PDF); PDF dilampirkan manual di grup. WhatsApp tidak mengizinkan lampiran otomatis dari web.
- Dari Mahasiswa saya: tombol "Kirim pemberitahuan / instruksi ke grup" di bawah daftar.

## Catatan
- Basis file: tutor.html, lumina-pretest.js, index.html dan content-manager.html versi lampiran Anda tanggal 9 Des pagi; Code.gs = versi saya (sudah memuat semua perubahan sebelumnya). Bila Anda mengubah file-file itu setelah itu, kirim versi terbaru agar saya gabungkan.
- Belum diuji di Apps Script/Drive/WhatsApp asli; diuji dengan simulasi (22 uji server, UI tutor 19 uji, alur mahasiswa).
