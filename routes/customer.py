from flask import Blueprint, request, jsonify
from extensions import db
from models import Customer, Alamat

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
