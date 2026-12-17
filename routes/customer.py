from flask import Blueprint, request, jsonify
from extensions import db
from models import Customer, Alamat, Transaksi, TransaksiPalet, Palet

bp = Blueprint('customer', __name__, url_prefix='/api/customer')


@bp.route('', methods=['GET'])
def list_customer():
    q = request.args.get('q', '')
    query = Customer.query
    if q:
        query = query.filter(
            (Customer.kode.ilike(f'%{q}%')) | (Customer.nama.ilike(f'%{q}%'))
        )
    items = query.order_by(Customer.nama).all()
    return jsonify([c.to_dict() for c in items])


@bp.route('/<int:cid>', methods=['GET'])
def get_customer(cid):
    c = Customer.query.get_or_404(cid)
    data = c.to_dict()
    data['alamat'] = [a.to_dict() for a in c.alamat]
    return jsonify(data)


@bp.route('', methods=['POST'])
def create_customer():
    data = request.get_json()
    if Customer.query.filter_by(kode=data.get('kode')).first():
        return jsonify({'error': 'Kode customer sudah ada'}), 400
    c = Customer(
        kode=data['kode'],
        nama=data['nama'],
        telepon=data.get('telepon'),
        email=data.get('email'),
    )
    db.session.add(c)
    db.session.commit()
    return jsonify(c.to_dict()), 201


@bp.route('/<int:cid>', methods=['PUT'])
def update_customer(cid):
    c = Customer.query.get_or_404(cid)
    data = request.get_json()
    c.kode    = data.get('kode',    c.kode)
    c.nama    = data.get('nama',    c.nama)
    c.telepon = data.get('telepon', c.telepon)
    c.email   = data.get('email',   c.email)
    db.session.commit()
    return jsonify(c.to_dict())


@bp.route('/<int:cid>', methods=['DELETE'])
def delete_customer(cid):
    c = Customer.query.get_or_404(cid)
    db.session.delete(c)
    db.session.commit()
    return jsonify({'message': 'Customer dihapus'})


# --- Alamat ---

@bp.route('/<int:cid>/alamat', methods=['GET'])
def list_alamat(cid):
    Customer.query.get_or_404(cid)
    items = Alamat.query.filter_by(customer_id=cid).all()
    return jsonify([a.to_dict() for a in items])


@bp.route('/<int:cid>/alamat', methods=['POST'])
def create_alamat(cid):
    Customer.query.get_or_404(cid)
    data = request.get_json()
    a = Alamat(
        customer_id=cid,
        nama=data['nama'],
        detail=data['detail'],
        latitude=data.get('latitude'),
        longitude=data.get('longitude'),
    )
    db.session.add(a)
    db.session.commit()
    return jsonify(a.to_dict()), 201


@bp.route('/<int:cid>/alamat/<int:aid>', methods=['PUT'])
def update_alamat(cid, aid):
    a = Alamat.query.filter_by(id=aid, customer_id=cid).first_or_404()
    data = request.get_json()
    a.nama      = data.get('nama',      a.nama)
    a.detail    = data.get('detail',    a.detail)
    a.latitude  = data.get('latitude',  a.latitude)
    a.longitude = data.get('longitude', a.longitude)
    db.session.commit()
    return jsonify(a.to_dict())


@bp.route('/<int:cid>/alamat/<int:aid>', methods=['DELETE'])
def delete_alamat(cid, aid):
    a = Alamat.query.filter_by(id=aid, customer_id=cid).first_or_404()
    db.session.delete(a)
    db.session.commit()
    return jsonify({'message': 'Alamat dihapus'})


# --- Palet Outstanding ---

def _get_outstanding(cid):
    """Return per-palet outstanding qty for a customer.
    For each submitted pengiriman to this customer, sum up qty sent
    and qty already returned across all linked pengembalian.
    Returns list of dicts grouped by palet."""

    # All submitted (non-draft) pengiriman for this customer
    pengiriman_list = Transaksi.query.filter_by(
        customer_id=cid, jenis='pengiriman', is_draft=False
    ).all()

    # Build map: palet_id -> {info, qty_kirim, qty_kembali, transaksi_ids}
    palet_map = {}

    for trx in pengiriman_list:
        # Sum returned qty from all pengembalian referencing this trx
        returned_map = {}
        refs = Transaksi.query.filter_by(transaksi_ref_id=trx.id, jenis='pengembalian').all()
        for ref in refs:
            for dp in ref.detail_palet:
                if dp.aksi == 'kembali':
                    returned_map[dp.palet_id] = returned_map.get(dp.palet_id, 0) + dp.qty

        for dp in trx.detail_palet:
            if dp.aksi != 'kirim':
                continue
            pid = dp.palet_id
            if pid not in palet_map:
                palet_map[pid] = {
                    'palet_id':   pid,
                    'kode':       dp.palet.kode,
                    'nama':       dp.palet.nama,
                    'ukuran':     dp.palet.ukuran,
                    'qty_kirim':  0,
                    'qty_kembali': 0,
                    'transaksi':  [],
                }
            qty_sent     = dp.qty
            qty_returned = returned_map.get(pid, 0)
            qty_sisa     = qty_sent - qty_returned

            palet_map[pid]['qty_kirim']   += qty_sent
            palet_map[pid]['qty_kembali'] += qty_returned
            if qty_sisa > 0:
                palet_map[pid]['transaksi'].append({
                    'transaksi_id': trx.id,
                    'tgl_kirim':    trx.tgl_kirim.strftime('%Y-%m-%d %H:%M') if trx.tgl_kirim else None,
                    'qty_sisa':     qty_sisa,
                })

    result = []
    for item in palet_map.values():
        item['qty_sisa'] = item['qty_kirim'] - item['qty_kembali']
        if item['qty_sisa'] > 0:
            result.append(item)

    return sorted(result, key=lambda x: x['kode'])


@bp.route('/<int:cid>/palet_outstanding', methods=['GET'])
def palet_outstanding(cid):
    Customer.query.get_or_404(cid)
    return jsonify(_get_outstanding(cid))


@bp.route('/ringkasan_palet', methods=['GET'])
def ringkasan_palet():
    """Summary of outstanding palet across all customers — for dashboard."""
    customers = Customer.query.order_by(Customer.nama).all()
    result = []
    total_outstanding = 0

    for c in customers:
        outstanding = _get_outstanding(c.id)
        total = sum(o['qty_sisa'] for o in outstanding)
        if total > 0:
            result.append({
                'customer_id':   c.id,
                'customer_nama': c.nama,
                'total_sisa':    total,
                'detail':        outstanding,
            })
        total_outstanding += total

    result.sort(key=lambda x: x['total_sisa'], reverse=True)
    return jsonify({
        'total_palet_diluar': total_outstanding,
        'customers': result,
    })
