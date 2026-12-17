from flask import Blueprint, request, jsonify
from extensions import db
from models import Kurir

bp = Blueprint('kurir', __name__, url_prefix='/api/kurir')


@bp.route('', methods=['GET'])
def list_kurir():
    q = request.args.get('q', '')
    query = Kurir.query
    if q:
        query = query.filter(Kurir.nama.ilike(f'%{q}%'))
    items = query.order_by(Kurir.nama).all()
    return jsonify([k.to_dict() for k in items])


@bp.route('/<int:kid>', methods=['GET'])
def get_kurir(kid):
    k = Kurir.query.get_or_404(kid)
    return jsonify(k.to_dict())


@bp.route('', methods=['POST'])
def create_kurir():
    data = request.get_json()
    k = Kurir(
        nama=data['nama'],
        id_card=data.get('id_card'),
        telepon=data.get('telepon'),
    )
    db.session.add(k)
    db.session.commit()
    return jsonify(k.to_dict()), 201


@bp.route('/<int:kid>', methods=['PUT'])
def update_kurir(kid):
    k = Kurir.query.get_or_404(kid)
    data = request.get_json()
    k.nama    = data.get('nama',    k.nama)
    k.id_card = data.get('id_card', k.id_card)
    k.telepon = data.get('telepon', k.telepon)
    db.session.commit()
    return jsonify(k.to_dict())


@bp.route('/<int:kid>', methods=['DELETE'])
def delete_kurir(kid):
    k = Kurir.query.get_or_404(kid)
    db.session.delete(k)
    db.session.commit()
    return jsonify({'message': 'Kurir dihapus'})
