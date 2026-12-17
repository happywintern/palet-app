# PaletManager

Aplikasi web untuk mencatat pengiriman dan pengembalian palet per customer.

## Stack

- **Backend** — Python 3 + Flask + SQLAlchemy
- **Database** — MariaDB (via PyMySQL)
- **Frontend** — Vanilla JS SPA (tanpa framework)

## Fitur

- **Dashboard** — statistik ringkasan dan 10 transaksi terkini
- **Palet** — CRUD palet dengan status `tersedia` / `tidak_tersedia`
- **Customer** — CRUD customer + manajemen alamat dengan koordinat GPS
- **Kurir** — CRUD kurir (nama, NIK, telepon)
- **Transaksi Pengiriman** — buat pengiriman dengan pilih palet + qty per jenis, sistem draft/submit (draft bisa diedit, submitted terkunci kecuali status)
- **Transaksi Pengembalian** — terhubung ke transaksi pengiriman via ID referensi, auto-fill customer & alamat, qty kembali per palet dibatasi sisa yang belum dikembalikan
- **Inline status** — ubah status langsung dari tabel tanpa buka form

## Cara Menjalankan

### 1. Buat database di MariaDB

```sql
CREATE DATABASE palet_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

### 2. Konfigurasi database

Edit `config.py` atau set environment variable:

```
DB_HOST     = localhost
DB_PORT     = 3306
DB_USER     = root
DB_PASSWORD = (password MariaDB kamu)
DB_NAME     = palet_db
```

### 3. Install dependensi

```bash
pip install -r requirements.txt
```

### 4. Jalankan aplikasi

```bash
py app.py
```

Buka browser → http://localhost:5000

Tabel database dibuat otomatis saat pertama kali dijalankan.

### 5. Seed data dummy (opsional)

```bash
curl -X POST http://localhost:5000/api/seed
```

Atau via browser/Postman: `POST http://localhost:5000/api/seed`

Akan menambahkan 10 palet, 5 kurir, dan 5 customer dengan alamat. Aman dipanggil berkali-kali (skip data yang sudah ada).

## Migrasi Manual (jika sudah ada database lama)

Jika upgrade dari versi sebelumnya, jalankan SQL berikut di MariaDB:

```sql
-- Tambah kolom baru
ALTER TABLE transaksi ADD COLUMN transaksi_ref_id INT NULL;
ALTER TABLE transaksi ADD COLUMN is_draft TINYINT(1) NOT NULL DEFAULT 1;
ALTER TABLE transaksi_palet ADD COLUMN qty INT NOT NULL DEFAULT 1;

-- FK untuk transaksi_ref_id dengan ON DELETE SET NULL
ALTER TABLE transaksi
  ADD CONSTRAINT fk_transaksi_ref
    FOREIGN KEY (transaksi_ref_id) REFERENCES transaksi(id) ON DELETE SET NULL;

-- Update enum status palet
ALTER TABLE palet MODIFY COLUMN status VARCHAR(50) NOT NULL DEFAULT 'tersedia';
UPDATE palet SET status = 'tidak_tersedia' WHERE status IN ('terkirim', 'sebagian_kembali', 'kembali');
ALTER TABLE palet MODIFY COLUMN status ENUM('tersedia', 'tidak_tersedia') NOT NULL DEFAULT 'tersedia';
```

## Struktur File

```
palet-app/
├── app.py              # Entry point Flask + registrasi blueprint
├── config.py           # Konfigurasi database
├── extensions.py       # Instance SQLAlchemy
├── models.py           # Semua model database
├── requirements.txt    # Dependensi Python
├── context.md          # Dokumentasi teknis lengkap
│
├── routes/
│   ├── palet.py        # API /api/palet
│   ├── customer.py     # API /api/customer + /alamat
│   ├── kurir.py        # API /api/kurir
│   ├── transaksi.py    # API /api/transaksi (pengiriman & pengembalian)
│   └── seed.py         # POST /api/seed — data dummy
│
├── templates/
│   └── index.html      # Shell HTML SPA
│
└── static/
    ├── css/style.css
    └── js/app.js
```

## API Singkat

| Method | URL | Keterangan |
|---|---|---|
| GET | `/api/palet` | List palet |
| GET | `/api/customer` | List customer |
| GET | `/api/kurir` | List kurir |
| GET | `/api/transaksi` | List transaksi (`?jenis=`, `?status=`) |
| GET | `/api/transaksi/<id>/palet_kirim` | Palet + sisa qty dari satu pengiriman |
| POST | `/api/transaksi` | Buat transaksi |
| PATCH | `/api/transaksi/<id>/status` | Update status saja |
| POST | `/api/seed` | Insert data dummy |

Lihat `context.md` untuk dokumentasi lengkap semua endpoint dan payload.
