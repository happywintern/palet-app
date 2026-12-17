# PaletManager — Project Context

## What This Is

PaletManager is a web app for tracking wooden/plastic/metal pallets that go out to customers and come back. It records who has which pallets, how many, via which courier, and flags when pallets are overdue or only partially returned.

## Stack

| Layer | Tech |
|---|---|
| Backend | Python 3 + Flask |
| ORM | Flask-SQLAlchemy |
| Database | MariaDB (via PyMySQL) |
| Frontend | Vanilla JS SPA (no framework) |
| Styling | Custom CSS (CSS variables, no utility framework) |

## Running the Project

```bash
# 1. Create the database in MariaDB
CREATE DATABASE palet_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

# 2. Configure credentials in config.py (or set env vars DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME)

# 3. Install dependencies
pip install -r requirements.txt

# 4. Start the server
py app.py
# → http://localhost:5000

# 5. Seed dummy data (run once after first start)
# POST http://localhost:5000/api/seed
```

Tables are auto-created by SQLAlchemy on startup (`db.create_all()`).

## File Structure

```
palet-app/
├── app.py              # App factory, blueprint registration, entry point
├── config.py           # DB config (reads from env or hardcoded defaults)
├── extensions.py       # Shared SQLAlchemy instance (db = SQLAlchemy())
├── models.py           # All database models
├── requirements.txt    # Python dependencies
├── context.md          # This file
│
├── routes/
│   ├── palet.py        # GET/POST/PUT/DELETE /api/palet
│   ├── customer.py     # GET/POST/PUT/DELETE /api/customer + nested /alamat
│   ├── kurir.py        # GET/POST/PUT/DELETE /api/kurir
│   ├── transaksi.py    # Full transaction logic (pengiriman + pengembalian)
│   └── seed.py         # POST /api/seed — inserts dummy data (idempotent)
│
├── templates/
│   └── index.html      # SPA shell — all content injected by JS
│
└── static/
    ├── css/style.css   # Full custom CSS (layout, components, badges, modals)
    └── js/app.js       # Entire frontend: router, all pages, all forms
```

## Database Models

### `Palet`
Represents one physical pallet unit.

| Field | Type | Notes |
|---|---|---|
| `id` | Integer PK | |
| `kode` | String(50) | Unique identifier, e.g. `PLT-001` |
| `nama` | String(100) | Type name, e.g. `Palet Kayu Standard` |
| `ukuran` | String(50) | Dimensions, e.g. `120x80` |
| `status` | Enum | `tersedia` / `terkirim` / `sebagian_kembali` / `kembali` |

### `Customer`
Company or individual receiving pallets.

| Field | Type | Notes |
|---|---|---|
| `id` | Integer PK | |
| `kode` | String(50) | Unique, e.g. `CUST-001` |
| `nama` | String(150) | |
| `telepon` | String(30) | Nullable |
| `email` | String(150) | Nullable |
| — | relationship | Has many `Alamat` |

### `Alamat`
Delivery addresses belonging to a customer. One customer can have multiple.

| Field | Type | Notes |
|---|---|---|
| `id` | Integer PK | |
| `customer_id` | FK → customer | |
| `nama` | String(100) | Label, e.g. `Gudang Utara` |
| `detail` | Text | Full address string |
| `latitude` | Numeric(10,7) | Optional GPS |
| `longitude` | Numeric(10,7) | Optional GPS |

### `Kurir`
Delivery driver / courier.

| Field | Type | Notes |
|---|---|---|
| `id` | Integer PK | |
| `nama` | String(150) | |
| `id_card` | String(50) | NIK or ID number, nullable |
| `telepon` | String(30) | Nullable |

### `Transaksi`
One delivery or return event.

| Field | Type | Notes |
|---|---|---|
| `id` | Integer PK | |
| `customer_id` | FK → customer | |
| `alamat_id` | FK → alamat | |
| `jenis` | Enum | `pengiriman` or `pengembalian` |
| `status` | Enum | `menunggu_pengiriman` / `dalam_pengiriman` / `sebagian_dikembalikan` / `selesai` |
| `tgl_kirim` | DateTime | Nullable |
| `tgl_kembali` | DateTime | Nullable |
| `jumlah_kirim` | Integer | Auto-summed from `TransaksiPalet` |
| `jumlah_kembali` | Integer | Auto-summed from `TransaksiPalet` |
| `kurir_kirim_id` | FK → kurir | Nullable |
| `kurir_kembali_id` | FK → kurir | Nullable |
| `transaksi_ref_id` | FK → transaksi | Pengembalian links back to its source pengiriman |
| `catatan` | Text | Free notes, nullable |
| `dibuat_pada` | DateTime | Auto set to UTC now |

### `TransaksiPalet`
Junction table: which pallets are involved in a transaction, how many, and in which direction.

| Field | Type | Notes |
|---|---|---|
| `id` | Integer PK | |
| `transaksi_id` | FK → transaksi | |
| `palet_id` | FK → palet | |
| `aksi` | Enum | `kirim` or `kembali` |
| `qty` | Integer | How many of this pallet type, default 1 |

## API Endpoints

### Palet — `/api/palet`
| Method | URL | Description |
|---|---|---|
| GET | `/api/palet` | List all; `?q=` searches kode/nama |
| GET | `/api/palet/<id>` | Single palet |
| POST | `/api/palet` | Create; requires `kode`, `nama`, `ukuran` |
| PUT | `/api/palet/<id>` | Update |
| DELETE | `/api/palet/<id>` | Delete |

### Customer — `/api/customer`
| Method | URL | Description |
|---|---|---|
| GET | `/api/customer` | List; `?q=` searches kode/nama |
| GET | `/api/customer/<id>` | Single customer + embedded `alamat` list |
| POST | `/api/customer` | Create; requires `kode`, `nama` |
| PUT | `/api/customer/<id>` | Update |
| DELETE | `/api/customer/<id>` | Delete |
| GET | `/api/customer/<id>/alamat` | List addresses |
| POST | `/api/customer/<id>/alamat` | Add address; requires `nama`, `detail` |
| PUT | `/api/customer/<id>/alamat/<aid>` | Update address |
| DELETE | `/api/customer/<id>/alamat/<aid>` | Delete address |

### Kurir — `/api/kurir`
| Method | URL | Description |
|---|---|---|
| GET | `/api/kurir` | List; `?q=` searches nama |
| GET | `/api/kurir/<id>` | Single kurir |
| POST | `/api/kurir` | Create; requires `nama` |
| PUT | `/api/kurir/<id>` | Update |
| DELETE | `/api/kurir/<id>` | Delete |

### Transaksi — `/api/transaksi`
| Method | URL | Description |
|---|---|---|
| GET | `/api/transaksi` | List; `?status=`, `?jenis=`, `?customer_id=` filters |
| GET | `/api/transaksi/ringkasan` | Dashboard counts per status |
| GET | `/api/transaksi/<id>` | Full detail including palet list with qty |
| GET | `/api/transaksi/<id>/palet_kirim` | Palet sent in a pengiriman, with remaining return qty — used to pre-fill the pengembalian form |
| POST | `/api/transaksi` | Create; see payload shape below |
| PUT | `/api/transaksi/<id>` | Update; palet lists are fully replaced if provided |
| PATCH | `/api/transaksi/<id>/status` | Override status directly |
| DELETE | `/api/transaksi/<id>` | Delete; restores palet status to `tersedia` |

### Seed — `/api/seed`
| Method | URL | Description |
|---|---|---|
| POST | `/api/seed` | Insert dummy kurir, customer, alamat, palet. Idempotent — skips existing records. |

## Transaction Payload Shapes

**POST /api/transaksi — Pengiriman**
```json
{
  "customer_id": 1,
  "alamat_id": 2,
  "jenis": "pengiriman",
  "status": "menunggu_pengiriman",
  "tgl_kirim": "2026-12-16T09:00",
  "kurir_kirim_id": 1,
  "catatan": "Hati-hati fragile",
  "palet_kirim": [
    { "palet_id": 1, "qty": 5 },
    { "palet_id": 3, "qty": 2 }
  ]
}
```

**POST /api/transaksi — Pengembalian**
```json
{
  "customer_id": 1,
  "alamat_id": 2,
  "jenis": "pengembalian",
  "transaksi_ref_id": 7,
  "status": "menunggu_pengiriman",
  "tgl_kembali": "2026-12-20T14:00",
  "kurir_kembali_id": 2,
  "catatan": "",
  "palet_kembali": [
    { "palet_id": 1, "qty": 3 }
  ]
}
```

`transaksi_ref_id` is required for `pengembalian`. `jumlah_kirim` / `jumlah_kembali` are auto-computed from the palet lists — no need to send them manually.

## Palet Status Lifecycle

```
tersedia
  ↓  (pengiriman created — palet_kirim)
terkirim
  ↓  (pengembalian created — palet_kembali)
kembali

  ↑  (pengiriman deleted — restores all kirim palets)
tersedia
```

Transaction status auto-advances based on return counts:
- `jumlah_kembali > 0` and `< jumlah_kirim` → `sebagian_dikembalikan`
- `jumlah_kembali >= jumlah_kirim` → `selesai`
- Can also be forced at any time via `PATCH /api/transaksi/<id>/status`

## Frontend Architecture

Single HTML shell (`index.html`) with one `<div id="content">` that is fully replaced by JavaScript on each navigation. One shared modal used for all forms. No JS framework — plain `fetch`, DOM manipulation, and ES2020.

**Router:** `document.querySelectorAll('.nav-item')` — each link reads `data-page` and calls the matching function: `dashboard()`, `palet()`, `customer()`, `kurir()`, `transaksi()`.

**Key frontend functions in `app.js`:**

| Function | What it does |
|---|---|
| `dashboard()` | Stat cards + last 10 transactions |
| `transaksi()` | Transaction list page with Pengiriman / Pengembalian split buttons |
| `openPengirimanForm(id)` | Pengiriman form with per-palet checkbox + qty table |
| `openReturStep1()` | Asks user for the source pengiriman transaction ID |
| `loadReturForm()` | Fetches `/palet_kirim` for the referenced transaction, opens pengembalian form |
| `openReturForm(id, refId, refData)` | Pengembalian form pre-filled with palet sisa qty |
| `togglePaletQty(cb)` / `togglePaletQtyRet(cb)` | Enable/disable qty input when checkbox is toggled |
| `onCustChange(custId)` | Dynamically reloads alamat dropdown when customer changes |
| `openStatusForm(id, current)` | Quick status override modal |
| `viewTrx(id)` | Detail modal with palet chips showing `×qty` |

## Known Constraints / Design Decisions

- Palet `status` is a single global flag — a palet can only be `terkirim` to one place at a time. The qty per transaction is tracked in `TransaksiPalet.qty`, but the palet record itself has no quantity concept (each row = one physical unit type).
- Deleting a pengiriman restores all its sent pallets to `tersedia`, but does **not** cascade-delete related pengembalian transactions.
- The seed endpoint (`POST /api/seed`) is safe to call multiple times — it checks for existing `kode`/`nama` before inserting.
- `db.create_all()` runs on every startup. Schema changes requiring column additions/drops need to be applied manually in MariaDB (no migration tool is set up).
