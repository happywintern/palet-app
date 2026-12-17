from flask import Blueprint, request, jsonify
from datetime import datetime
from extensions import db
from models import Transaksi, TransaksiPalet, Palet

bp = Blueprint('transaksi', __name__, url_prefix='/api/transaksi')

STATUS_FLOW = [
    'menunggu_pengiriman',
    'dalam_pengiriman',
    'sebagian_dikembalikan',
    'selesai',
]


def _parse_dt(val):
    if not val:
        return None
    for fmt in ('%Y-%m-%dT%H:%M', '%Y-%m-%d %H:%M', '%Y-%m-%d'):
        try:
            return datetime.strptime(val, fmt)
        except ValueError:
            continue
    return None


@bp.route('', methods=['GET'])
def list_transaksi():
    status  = request.args.get('status')
    cust_id = request.args.get('customer_id')
    jenis   = request.args.get('jenis')
    q = Transaksi.query
    if status:
        q = q.filter_by(status=status)
    if cust_id:
        q = q.filter_by(customer_id=cust_id)
    if jenis:
        q = q.filter_by(jenis=jenis)
    items = q.order_by(Transaksi.dibuat_pada.desc()).all()
    return jsonify([t.to_dict() for t in items])


@bp.route('/ringkasan', methods=['GET'])
def ringkasan():
    total       = Transaksi.query.count()
    menunggu    = Transaksi.query.filter_by(status='menunggu_pengiriman').count()
    dalam_kirim = Transaksi.query.filter_by(status='dalam_pengiriman').count()
    sebagian    = Transaksi.query.filter_by(status='sebagian_dikembalikan').count()
    selesai     = Transaksi.query.filter_by(status='selesai').count()
    return jsonify({
        'total': total,
        'menunggu_pengiriman': menunggu,
        'dalam_pengiriman': dalam_kirim,
        'sebagian_dikembalikan': sebagian,
        'selesai': selesai,
    })


@bp.route('/<int:tid>', methods=['GET'])
def get_transaksi(tid):
    t = Transaksi.query.get_or_404(tid)
    data = t.to_dict()
    data['palet'] = [
        {
            'id': dp.id,
            'palet_id': dp.palet_id,
            'kode': dp.palet.kode,
            'nama': dp.palet.nama,
            'ukuran': dp.palet.ukuran,
            'aksi': dp.aksi,
            'qty': dp.qty,
        }
        for dp in t.detail_palet
    ]
    return jsonify(data)


@bp.route('/<int:tid>/palet_kirim', methods=['GET'])
def get_palet_kirim(tid):
    t = Transaksi.query.get_or_404(tid)
    if t.jenis != 'pengiriman':
        return jsonify({'error': 'Transaksi bukan pengiriman'}), 400

    returned_map = {}
    refs = Transaksi.query.filter_by(transaksi_ref_id=tid, jenis='pengembalian').all()
    for ref in refs:
        for dp in ref.detail_palet:
            if dp.aksi == 'kembali':
                returned_map[dp.palet_id] = returned_map.get(dp.palet_id, 0) + dp.qty

    result = []
    for dp in t.detail_palet:
        if dp.aksi == 'kirim':
            already_returned = returned_map.get(dp.palet_id, 0)
            sisa = dp.qty - already_returned
            result.append({
                'palet_id': dp.palet_id,
                'kode': dp.palet.kode,
                'nama': dp.palet.nama,
                'ukuran': dp.palet.ukuran,
                'qty_kirim': dp.qty,
                'qty_sudah_kembali': already_returned,
                'qty_sisa': sisa,
            })

    return jsonify({
        'transaksi_id': t.id,
        'customer_nama': t.customer.nama if t.customer else None,
        'tgl_kirim': t.tgl_kirim.strftime('%Y-%m-%d %H:%M') if t.tgl_kirim else None,
        'palet': result,
    })


@bp.route('', methods=['POST'])
def create_transaksi():
    data = request.get_json()

    jenis = data['jenis']
    transaksi_ref_id = data.get('transaksi_ref_id')
    if jenis == 'pengembalian' and not transaksi_ref_id:
        return jsonify({'error': 'Pengembalian harus menyertakan ID transaksi pengiriman'}), 400
    if jenis == 'pengembalian' and transaksi_ref_id:
        ref = Transaksi.query.get(transaksi_ref_id)
        if not ref or ref.jenis != 'pengiriman':
            return jsonify({'error': 'ID transaksi referensi tidak ditemukan atau bukan pengiriman'}), 400

    t = Transaksi(
        customer_id=data['customer_id'],
        alamat_id=data['alamat_id'],
        jenis=jenis,
        status=data.get('status', 'menunggu_pengiriman'),
        tgl_kirim=_parse_dt(data.get('tgl_kirim')),
        tgl_kembali=_parse_dt(data.get('tgl_kembali')),
        jumlah_kirim=data.get('jumlah_kirim', 0),
        jumlah_kembali=data.get('jumlah_kembali', 0),
        kurir_kirim_id=data.get('kurir_kirim_id'),
        kurir_kembali_id=data.get('kurir_kembali_id'),
        transaksi_ref_id=transaksi_ref_id,
        catatan=data.get('catatan'),
        is_draft=data.get('is_draft', True),
    )
    db.session.add(t)
    db.session.flush()

    total_kirim = 0
    for item in data.get('palet_kirim', []):
        pid = item['palet_id']
        qty = int(item.get('qty', 1))
        db.session.add(TransaksiPalet(transaksi_id=t.id, palet_id=pid, aksi='kirim', qty=qty))
        palet = Palet.query.get(pid)
        if palet:
            palet.status = 'tidak_tersedia'
        total_kirim += qty

    total_kembali = 0
    for item in data.get('palet_kembali', []):
        pid = item['palet_id']
        qty = int(item.get('qty', 1))
        db.session.add(TransaksiPalet(transaksi_id=t.id, palet_id=pid, aksi='kembali', qty=qty))
        palet = Palet.query.get(pid)
        if palet:
            palet.status = 'tersedia'
        total_kembali += qty

    if not data.get('jumlah_kirim'):
        t.jumlah_kirim = total_kirim
    if not data.get('jumlah_kembali'):
        t.jumlah_kembali = total_kembali

    db.session.commit()
    return jsonify(t.to_dict()), 201


@bp.route('/<int:tid>', methods=['PUT'])
def update_transaksi(tid):
    t = Transaksi.query.get_or_404(tid)
    data = request.get_json()

    # Submitted (non-draft) pengiriman: only allow status update
    if not t.is_draft and t.jenis == 'pengiriman':
        new_status = data.get('status')
        if new_status and new_status in STATUS_FLOW:
            t.status = new_status
        db.session.commit()
        return jsonify(t.to_dict())

    t.customer_id      = data.get('customer_id',     t.customer_id)
    t.alamat_id        = data.get('alamat_id',        t.alamat_id)
    t.jenis            = data.get('jenis',            t.jenis)
    t.status           = data.get('status',           t.status)
    t.tgl_kirim        = _parse_dt(data.get('tgl_kirim'))   if 'tgl_kirim'   in data else t.tgl_kirim
    t.tgl_kembali      = _parse_dt(data.get('tgl_kembali')) if 'tgl_kembali' in data else t.tgl_kembali
    t.jumlah_kirim     = data.get('jumlah_kirim',     t.jumlah_kirim)
    t.jumlah_kembali   = data.get('jumlah_kembali',   t.jumlah_kembali)
    t.kurir_kirim_id   = data.get('kurir_kirim_id',   t.kurir_kirim_id)
    t.kurir_kembali_id = data.get('kurir_kembali_id', t.kurir_kembali_id)
    t.transaksi_ref_id = data.get('transaksi_ref_id', t.transaksi_ref_id)
    t.catatan          = data.get('catatan',          t.catatan)
    if 'is_draft' in data:
        t.is_draft = data['is_draft']

    if 'palet_kirim' in data:
        for dp in list(t.detail_palet):
            if dp.aksi == 'kirim':
                dp.palet.status = 'tersedia'
                db.session.delete(dp)
        db.session.flush()
        total_kirim = 0
        for item in data['palet_kirim']:
            pid = item['palet_id']
            qty = int(item.get('qty', 1))
            db.session.add(TransaksiPalet(transaksi_id=t.id, palet_id=pid, aksi='kirim', qty=qty))
            palet = Palet.query.get(pid)
            if palet:
                palet.status = 'tidak_tersedia'
            total_kirim += qty
        t.jumlah_kirim = total_kirim

    if 'palet_kembali' in data:
        for dp in list(t.detail_palet):
            if dp.aksi == 'kembali':
                db.session.delete(dp)
        db.session.flush()
        total_kembali = 0
        for item in data['palet_kembali']:
            pid = item['palet_id']
            qty = int(item.get('qty', 1))
            db.session.add(TransaksiPalet(transaksi_id=t.id, palet_id=pid, aksi='kembali', qty=qty))
            palet = Palet.query.get(pid)
            if palet:
                palet.status = 'tersedia'
            total_kembali += qty
        t.jumlah_kembali = total_kembali

    if t.jumlah_kembali > 0 and t.jumlah_kembali < t.jumlah_kirim:
        if t.status not in ('selesai',):
            t.status = 'sebagian_dikembalikan'
    elif t.jumlah_kembali >= t.jumlah_kirim and t.jumlah_kirim > 0:
        t.status = 'selesai'

    db.session.commit()
    return jsonify(t.to_dict())


@bp.route('/<int:tid>/status', methods=['PATCH'])
def update_status(tid):
    t = Transaksi.query.get_or_404(tid)
    data = request.get_json()
    new_status = data.get('status')
    if new_status not in STATUS_FLOW:
        return jsonify({'error': 'Status tidak valid'}), 400
    t.status = new_status
    db.session.commit()
    return jsonify(t.to_dict())


@bp.route('/<int:tid>', methods=['DELETE'])
def delete_transaksi(tid):
    t = Transaksi.query.get_or_404(tid)
    for dp in t.detail_palet:
        if dp.aksi == 'kirim':
            dp.palet.status = 'tersedia'
    db.session.delete(t)
    db.session.commit()
    return jsonify({'message': 'Transaksi dihapus'})
