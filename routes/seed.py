from flask import Blueprint, jsonify
from extensions import db
from models import Palet, Customer, Alamat, Kurir

bp = Blueprint('seed', __name__, url_prefix='/api/seed')


@bp.route('', methods=['POST'])
def seed():
    """Insert dummy data for palet, customer, and kurir.
    Safe to call multiple times — skips existing records by kode/nama."""

    # ── Palet ──────────────────────────────────────────
    palets = [
        {'kode': 'PLT-001', 'nama': 'Palet Kayu Standard',   'ukuran': '120x80',  'status': 'tersedia'},
        {'kode': 'PLT-002', 'nama': 'Palet Kayu Standard',   'ukuran': '120x80',  'status': 'tersedia'},
        {'kode': 'PLT-003', 'nama': 'Palet Kayu Standard',   'ukuran': '120x80',  'status': 'tersedia'},
        {'kode': 'PLT-004', 'nama': 'Palet Plastik Euro',    'ukuran': '120x100', 'status': 'tersedia'},
        {'kode': 'PLT-005', 'nama': 'Palet Plastik Euro',    'ukuran': '120x100', 'status': 'tersedia'},
        {'kode': 'PLT-006', 'nama': 'Palet Plastik Euro',    'ukuran': '120x100', 'status': 'tersedia'},
        {'kode': 'PLT-007', 'nama': 'Palet Besi Heavy Duty', 'ukuran': '110x110', 'status': 'tersedia'},
        {'kode': 'PLT-008', 'nama': 'Palet Besi Heavy Duty', 'ukuran': '110x110', 'status': 'tersedia'},
        {'kode': 'PLT-009', 'nama': 'Palet Kayu Mini',       'ukuran': '80x60',   'status': 'tersedia'},
        {'kode': 'PLT-010', 'nama': 'Palet Kayu Mini',       'ukuran': '80x60',   'status': 'tersedia'},
    ]
    for p in palets:
        if not Palet.query.filter_by(kode=p['kode']).first():
            db.session.add(Palet(**p))

    # ── Kurir ──────────────────────────────────────────
    kurirs = [
        {'nama': 'Budi Santoso',    'id_card': '3271012345678901', 'telepon': '081234567890'},
        {'nama': 'Agus Rahmat',     'id_card': '3271019876543210', 'telepon': '082345678901'},
        {'nama': 'Siti Nurhaliza',  'id_card': '3271015566778899', 'telepon': '083456789012'},
        {'nama': 'Rudi Hermawan',   'id_card': '3271011122334455', 'telepon': '085678901234'},
        {'nama': 'Dewi Kartika',    'id_card': '3271016677889900', 'telepon': '087890123456'},
    ]
    for k in kurirs:
        if not Kurir.query.filter_by(nama=k['nama']).first():
            db.session.add(Kurir(**k))

    db.session.flush()

    # ── Customer ───────────────────────────────────────
    customers_data = [
        {
            'kode': 'CUST-001', 'nama': 'PT Maju Bersama',
            'telepon': '021-55512345', 'email': 'gudang@majubersama.co.id',
            'alamat': [
                {'nama': 'Gudang Utama',   'detail': 'Jl. Industri Raya No. 12, Cikarang, Bekasi',    'latitude': -6.3135,  'longitude': 107.1446},
                {'nama': 'Gudang Cabang',  'detail': 'Jl. Pahlawan No. 5, Cibitung, Bekasi',          'latitude': -6.2694,  'longitude': 107.1711},
            ]
        },
        {
            'kode': 'CUST-002', 'nama': 'CV Sumber Rejeki',
            'telepon': '022-66678901', 'email': 'order@sumberrejeki.com',
            'alamat': [
                {'nama': 'Kantor Pusat',   'detail': 'Jl. Asia Afrika No. 88, Bandung',               'latitude': -6.9218,  'longitude': 107.6069},
            ]
        },
        {
            'kode': 'CUST-003', 'nama': 'Toko Sejahtera Abadi',
            'telepon': '031-77789012', 'email': 'tsabadi@gmail.com',
            'alamat': [
                {'nama': 'Toko Utama',     'detail': 'Jl. Pemuda No. 33, Surabaya',                   'latitude': -7.2756,  'longitude': 112.7352},
                {'nama': 'Gudang Surabaya','detail': 'Kawasan Industri SIER, Jl. Rungkut Industri 10','latitude': -7.3192,  'longitude': 112.7764},
            ]
        },
        {
            'kode': 'CUST-004', 'nama': 'PT Logistik Nusantara',
            'telepon': '024-88890123', 'email': 'ops@logisnusa.id',
            'alamat': [
                {'nama': 'Depo Semarang',  'detail': 'Jl. Siliwangi No. 100, Semarang',               'latitude': -6.9939,  'longitude': 110.4203},
            ]
        },
        {
            'kode': 'CUST-005', 'nama': 'UD Berkah Jaya',
            'telepon': '0274-99901234', 'email': None,
            'alamat': [
                {'nama': 'Toko Yogyakarta','detail': 'Jl. Malioboro No. 77, Yogyakarta',              'latitude': -7.7928,  'longitude': 110.3659},
            ]
        },
    ]
    for cd in customers_data:
        if not Customer.query.filter_by(kode=cd['kode']).first():
            c = Customer(kode=cd['kode'], nama=cd['nama'], telepon=cd['telepon'], email=cd['email'])
            db.session.add(c)
            db.session.flush()
            for a in cd['alamat']:
                db.session.add(Alamat(customer_id=c.id, **a))

    db.session.commit()
    return jsonify({'message': 'Seed berhasil. Data dummy telah ditambahkan.'}), 201
