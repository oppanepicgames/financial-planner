# Panduan Publish Finance Planner ke Vercel + Supabase Gratis

Panduan ini dibuat untuk pemula. Ikuti pelan-pelan dari atas ke bawah.

## 1. Yang Perlu Disiapkan

- Akun GitHub: https://github.com
- Akun Vercel: https://vercel.com
- Akun Supabase: https://supabase.com
- Akun Google Cloud Console: https://console.cloud.google.com

Paket gratis Vercel dan Supabase cukup untuk versi awal aplikasi ini.

## 2. Upload Project ke GitHub

1. Buka folder project ini di terminal.
2. Jalankan:

```bash
git init
git add .
git commit -m "Initial Finance Planner app"
```

3. Buat repository baru di GitHub, misalnya `finance-planner`.
4. Ikuti perintah dari GitHub untuk push, biasanya seperti ini:

```bash
git branch -M main
git remote add origin https://github.com/USERNAME/finance-planner.git
git push -u origin main
```

Ganti `USERNAME` dengan username GitHub kamu.

## 3. Buat Project Supabase

1. Masuk ke https://supabase.com.
2. Klik `New project`.
3. Isi:
   - Organization: pilih default.
   - Project name: `finance-planner`.
   - Database password: buat password kuat dan simpan.
   - Region: pilih yang paling dekat, misalnya Singapore.
4. Klik `Create new project`.
5. Tunggu sampai project selesai dibuat.

## 4. Buat Database Table dan RLS

1. Di Supabase, buka menu `SQL Editor`.
2. Klik `New query`.
3. Copy seluruh isi file [supabase/schema.sql](supabase/schema.sql).
4. Paste ke SQL Editor.
5. Klik `Run`.

Kalau berhasil, tabel ini akan dibuat:
- `profiles`
- `transactions`
- `categories`
- `financial_goals`

RLS juga sudah aktif, jadi user hanya bisa membaca dan mengubah data miliknya sendiri.

## 5. Ambil Supabase URL dan Anon Key

1. Di Supabase, buka `Project Settings`.
2. Buka `API`.
3. Copy:
   - `Project URL`
   - `anon public key`

Nanti dipakai sebagai environment variable di Vercel.

## 6. Aktifkan Google OAuth di Supabase

Supabase butuh Google Client ID dan Client Secret.

### 6.1 Buat OAuth App di Google Cloud

1. Buka https://console.cloud.google.com.
2. Buat project baru, misalnya `Finance Planner`.
3. Buka `APIs & Services` lalu `OAuth consent screen`.
4. Pilih `External`.
5. Isi nama aplikasi: `Finance Planner`.
6. Isi email support dan developer contact email.
7. Simpan sampai selesai.
8. Buka `APIs & Services` lalu `Credentials`.
9. Klik `Create Credentials`.
10. Pilih `OAuth client ID`.
11. Application type: `Web application`.
12. Name: `Finance Planner Web`.

Untuk sementara, isi redirect URI Supabase dulu:

```text
https://PROJECT_REF.supabase.co/auth/v1/callback
```

`PROJECT_REF` bisa dilihat di URL dashboard Supabase kamu. Contohnya kalau URL Supabase adalah:

```text
https://abcdxyz.supabase.co
```

Maka redirect URI-nya:

```text
https://abcdxyz.supabase.co/auth/v1/callback
```

13. Klik `Create`.
14. Copy `Client ID` dan `Client Secret`.

### 6.2 Masukkan Google OAuth ke Supabase

1. Di Supabase, buka `Authentication`.
2. Buka `Providers`.
3. Pilih `Google`.
4. Aktifkan Google provider.
5. Paste:
   - Client ID
   - Client Secret
6. Save.

## 7. Deploy ke Vercel

1. Masuk ke https://vercel.com.
2. Klik `Add New Project`.
3. Import repository GitHub `finance-planner`.
4. Framework preset akan terdeteksi sebagai `Next.js`.
5. Buka bagian `Environment Variables`.
6. Tambahkan:

```text
NEXT_PUBLIC_SUPABASE_URL=isi_dari_project_url_supabase
NEXT_PUBLIC_SUPABASE_ANON_KEY=isi_dari_anon_public_key_supabase
```

7. Klik `Deploy`.
8. Tunggu sampai selesai.

Setelah selesai, Vercel akan memberi URL seperti:

```text
https://finance-planner.vercel.app
```

## 8. Tambahkan URL Vercel ke Google dan Supabase

Setelah punya URL Vercel, lakukan ini supaya login Google jalan di production.

### Google Cloud

1. Buka Google Cloud Console.
2. Masuk ke OAuth Client yang tadi dibuat.
3. Tambahkan Authorized JavaScript origins:

```text
https://finance-planner.vercel.app
```

4. Authorized redirect URI tetap memakai callback Supabase:

```text
https://PROJECT_REF.supabase.co/auth/v1/callback
```

5. Save.

### Supabase

1. Buka Supabase.
2. Masuk ke `Authentication`.
3. Buka `URL Configuration`.
4. Isi `Site URL`:

```text
https://finance-planner.vercel.app
```

5. Tambahkan `Redirect URLs`:

```text
https://finance-planner.vercel.app
http://localhost:3000
```

6. Save.

## 9. Test Setelah Online

Cek ini satu per satu:

1. Buka URL Vercel.
2. Klik `Masuk dengan Google`.
3. Login dengan akun Google.
4. Pastikan kembali ke aplikasi.
5. Tambah transaksi.
6. Buka Statistik.
7. Klik `PDF`, harus membuka dialog print/save PDF.
8. Klik `Excel`, harus download file `.xls`.

## 10. Kalau Ada Error Umum

### Di halaman awal masih muncul "Supabase belum terbaca"

Artinya environment variable di Vercel belum benar, belum masuk ke environment `Production`, atau project belum di-redeploy setelah env diisi.

Di Vercel:

1. Buka project `finance-planner`.
2. Masuk `Settings`.
3. Buka `Environment Variables`.
4. Pastikan ada dua variabel ini persis:

```text
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY
```

5. Pastikan value-nya diambil dari Supabase:
   - `NEXT_PUBLIC_SUPABASE_URL` = `Project URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = `anon public key`
6. Pastikan environment mencakup `Production`.
7. Buka tab `Deployments`.
8. Klik titik tiga pada deployment terbaru.
9. Pilih `Redeploy`.

Setelah redeploy selesai, refresh URL Vercel.

### Tombol Google langsung masuk dashboard tanpa pilih akun

Versi terbaru aplikasi sudah memaksa Google menampilkan account chooser dengan parameter:

```text
prompt=select_account
```

Kalau sebelumnya kamu pernah masuk demo, bersihkan data browser:

1. Buka aplikasi di Vercel.
2. Tekan `F12`.
3. Buka tab `Application`.
4. Buka `Local Storage`.
5. Pilih domain aplikasi kamu.
6. Hapus item:

```text
finance-planner-demo-session
finance-planner-session
```

7. Refresh halaman.

### Login Google error redirect mismatch

Artinya URL redirect di Google atau Supabase belum sama.

Cek ulang:
- Google Authorized JavaScript origins memakai URL Vercel.
- Google Authorized redirect URI memakai callback Supabase.
- Supabase Site URL memakai URL Vercel.
- Supabase Redirect URLs berisi URL Vercel.

### Environment variable tidak terbaca

Di Vercel:
1. Buka project.
2. Masuk `Settings`.
3. Masuk `Environment Variables`.
4. Pastikan nama variabel tepat:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
5. Redeploy project.

### Database kosong atau gagal simpan

Saat ini aplikasi masih memakai data demo di browser. File `supabase/schema.sql` sudah menyiapkan database dan RLS, tetapi langkah berikutnya adalah menghubungkan operasi tambah/edit/hapus transaksi ke tabel Supabase secara penuh.

## 11. Checklist Singkat

- Project sudah ada di GitHub.
- Supabase project sudah dibuat.
- SQL schema sudah dijalankan.
- Google OAuth sudah aktif di Supabase.
- Environment variables sudah masuk di Vercel.
- Vercel deploy berhasil.
- URL Vercel sudah dimasukkan ke Google dan Supabase.
- Login Google sudah dites.
- Export PDF dan Excel sudah dites.
