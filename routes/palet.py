from flask import Blueprint, request, jsonify
from extensions import db
from models import Palet

bp = Blueprint('palet', __name__, url_prefix='/api/palet')


@bp.route('', methods=['GET'])
def list_palet():
    q = request.args.get('q', '')
    query = Palet.query
    if q:
        query = query.filter(
            (Palet.kode.ilike(f'%{q}%')) | (Palet.nama.ilike(f'%{q}%'))
        )
    items = query.order_by(Palet.kode).all()
    return jsonify([p.to_dict() for p in items])


@bp.route('/<int:pid>', methods=['GET'])
def get_palet(pid):
    p = Palet.query.get_or_404(pid)
    return jsonify(p.to_dict())


@bp.route('', methods=['POST'])
def create_palet():
    data = request.get_json()
    if Palet.query.filter_by(kode=data.get('kode')).first():
        return jsonify({'error': 'Kode palet sudah ada'}), 400
    p = Palet(
        kode=data['kode'],
        nama=data['nama'],
        ukuran=data['ukuran'],
        status=data.get('status', 'tersedia'),
    )
    db.session.add(p)
    db.session.commit()
    return jsonify(p.to_dict()), 201


@bp.route('/<int:pid>', methods=['PUT'])
def update_palet(pid):
    p = Palet.query.get_or_404(pid)
    data = request.get_json()
    p.kode   = data.get('kode',   p.kode)
    p.nama   = data.get('nama',   p.nama)
    p.ukuran = data.get('ukuran', p.ukuran)
    p.status = data.get('status', p.status)
    db.session.commit()
    return jsonify(p.to_dict())


@bp.route('/<int:pid>', methods=['DELETE'])
def delete_palet(pid):
    p = Palet.query.get_or_404(pid)
    db.session.delete(p)
    db.session.commit()
    return jsonify({'message': 'Palet dihapus'})
