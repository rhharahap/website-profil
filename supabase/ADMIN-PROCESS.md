# Operasional pesanan KITAKANIKAH

## Aktivasi pertama
1. Buka Supabase project `kitakannikah`.
2. Buka SQL Editor > New query.
3. Salin seluruh isi file `20261223_invitation_orders.sql` dari folder ini, lalu tekan Run.
4. Pastikan tabel `invitation_orders` berhasil dibuat.

## Memeriksa dan menyetujui pesanan
1. Buka Table Editor > `invitation_orders`.
2. Pesanan baru masuk dengan status `pending`.
3. Periksa nama pemesan, WhatsApp, jenis produk, desain, dan isi undangan.
4. Setelah pratinjau dikirim dan pemesan menyetujui isi, ubah kolom `status` menjadi `approved`.
5. Salin nilai `public_token`. Tautan untuk dibagikan adalah:
   `https://feature-supabase-auth-migration-website-profil.vindictivesquad.workers.dev/undangan.html?token=TOKEN`
6. Ganti TOKEN dengan nilai `public_token` dari baris pesanan.

## Batasan akses
- Pembeli tidak perlu login.
- Tautan hanya menampilkan undangan yang statusnya `approved`.
- Halaman undangan hanya menyediakan perubahan `recipient_name`.
- Isi undangan dan desain tidak dapat diubah melalui tautan publik.
- Jangan mengubah status menjadi `approved` sebelum pemesan menyetujui pratinjau.
