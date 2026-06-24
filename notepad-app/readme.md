# NOTAPAD - Catatan Mobile Offline

Aplikasi catatan mobile berbasis web/PWA dengan tampilan responsif untuk Android. Data akun, profil, foto profil, setelan, dan catatan tersimpan lokal di perangkat menggunakan `localStorage`.

## Fitur Utama

- Loading in-page sebelum masuk login dengan logo dan judul NOTAPAD.
- Login lokal per akun dengan PIN.
- Catatan dipisahkan per akun agar data akun A dan akun B tidak bercampur atau terduplikat.
- Tambah, edit, hapus, cari, filter, dan urutkan catatan.
- Kalender, tanggal, hari, dan waktu real-time.
- Mode terang/gelap auto-save.
- Ukuran teks normal/besar auto-save.
- Profil akun dari pojok kanan atas halaman utama.
- Ganti foto profil dari galeri perangkat.
- Hapus foto profil dengan konfirmasi mengambang.
- Bottom navigation tetap terkunci di bawah layar.
- Header halaman dibuat sticky dan diberi jarak aman dari status bar bawaan HP.
- Bottom sheet tambah catatan muncul halus dari bawah ke atas dan menutup halus ke bawah.
- Bottom sheet bisa ditutup dengan tombol X atau drag handle ke bawah.
- Notifikasi NOTAPAD menggunakan Web Notification API dengan ikon aplikasi dan audio `auughhh.mp3` saat notifikasi dipicu dari dalam aplikasi.

## Catatan Notifikasi Android

Versi ini adalah aplikasi web/PWA. Browser Android mengatur izin notifikasi melalui pengaturan browser/PWA. Jika izin notifikasi dimatikan dari pengaturan Android, aplikasi tidak akan mengirim notifikasi sampai izin diaktifkan kembali.

Web Notification API tidak memiliki dukungan penuh untuk mengganti suara notifikasi sistem Android secara langsung. Karena itu file `auughhh.mp3` diputar oleh aplikasi saat notifikasi dibuat. Untuk suara notifikasi sistem Android yang benar-benar memakai channel notifikasi bawaan, project perlu dibungkus menjadi APK native/Capacitor dan memakai Android Notification Channel.

## Cara Menjalankan

1. Ekstrak ZIP.
2. Buka folder project.
3. Jalankan server lokal:

```bash
python -m http.server 8000
```

4. Buka browser ke:

```text
http://localhost:8000
```

5. Login dengan nama pengguna dan PIN minimal 4 angka.

## Struktur File

```text
index.html
styles.css
app.js
manifest.webmanifest
sw.js
icon.svg
assets/
  notapad-logo.png
  notapad-title.png
  icon-192.png
  icon-512.png
  auughhh.mp3
```
