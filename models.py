from datetime import datetime
from extensions import db


class Palet(db.Model):
    __tablename__ = 'palet'

    id      = db.Column(db.Integer, primary_key=True)
    kode    = db.Column(db.String(50), unique=True, nullable=False)
    nama    = db.Column(db.String(100), nullable=False)
    ukuran  = db.Column(db.String(50), nullable=False)   # e.g. 120x80, 110x110
    status  = db.Column(
        db.Enum('tersedia', 'tidak_tersedia'),
        nullable=False, default='tersedia'
    )

    def to_dict(self):
        return {
            'id': self.id,
            'kode': self.kode,
            'nama': self.nama,
            'ukuran': self.ukuran,
            'status': self.status,
        }


class Customer(db.Model):
    __tablename__ = 'customer'

    id      = db.Column(db.Integer, primary_key=True)
    kode    = db.Column(db.String(50), unique=True, nullable=False)
    nama    = db.Column(db.String(150), nullable=False)
    telepon = db.Column(db.String(30))
    email   = db.Column(db.String(150))

    alamat  = db.relationship('Alamat', backref='customer', lazy=True)

    def to_dict(self):
        return {
            'id': self.id,
            'kode': self.kode,
            'nama': self.nama,
            'telepon': self.telepon,
            'email': self.email,
        }


class Alamat(db.Model):
    __tablename__ = 'alamat'

    id          = db.Column(db.Integer, primary_key=True)
    customer_id = db.Column(db.Integer, db.ForeignKey('customer.id'), nullable=False)
    nama        = db.Column(db.String(100), nullable=False)   # label, e.g. "Gudang Utara"
    detail      = db.Column(db.Text, nullable=False)
    latitude    = db.Column(db.Numeric(10, 7))
    longitude   = db.Column(db.Numeric(10, 7))

    def to_dict(self):
        return {
            'id': self.id,
            'customer_id': self.customer_id,
            'nama': self.nama,
            'detail': self.detail,
            'latitude': float(self.latitude) if self.latitude else None,
            'longitude': float(self.longitude) if self.longitude else None,
        }


class Kurir(db.Model):
    __tablename__ = 'kurir'

    id       = db.Column(db.Integer, primary_key=True)
    nama     = db.Column(db.String(150), nullable=False)
    id_card  = db.Column(db.String(50))          # NIK / ID identitas
    telepon  = db.Column(db.String(30))

    def to_dict(self):
        return {
            'id': self.id,
            'nama': self.nama,
            'id_card': self.id_card,
            'telepon': self.telepon,
        }


class Transaksi(db.Model):
    __tablename__ = 'transaksi'

    id                  = db.Column(db.Integer, primary_key=True)
    customer_id         = db.Column(db.Integer, db.ForeignKey('customer.id'), nullable=False)
    alamat_id           = db.Column(db.Integer, db.ForeignKey('alamat.id'), nullable=False)
    jenis               = db.Column(
        db.Enum('pengiriman', 'pengembalian'),
        nullable=False
    )
    status              = db.Column(
        db.Enum(
            'menunggu_pengiriman',
            'dalam_pengiriman',
            'sebagian_dikembalikan',
            'selesai'
        ),
        nullable=False, default='menunggu_pengiriman'
    )
    tgl_kirim           = db.Column(db.DateTime)
    tgl_kembali         = db.Column(db.DateTime)
    jumlah_kirim        = db.Column(db.Integer, default=0)
    jumlah_kembali      = db.Column(db.Integer, default=0)
    kurir_kirim_id      = db.Column(db.Integer, db.ForeignKey('kurir.id'))
    kurir_kembali_id    = db.Column(db.Integer, db.ForeignKey('kurir.id'))
    transaksi_ref_id    = db.Column(db.Integer, db.ForeignKey('transaksi.id', ondelete='SET NULL'), nullable=True)
    catatan             = db.Column(db.Text)
    is_draft            = db.Column(db.Boolean, nullable=False, default=True)
    dibuat_pada         = db.Column(db.DateTime, default=datetime.utcnow)

    customer        = db.relationship('Customer', backref='transaksi')
    alamat          = db.relationship('Alamat',   backref='transaksi')
    kurir_kirim     = db.relationship('Kurir', foreign_keys=[kurir_kirim_id])
    kurir_kembali   = db.relationship('Kurir', foreign_keys=[kurir_kembali_id])
    transaksi_ref   = db.relationship('Transaksi', foreign_keys=[transaksi_ref_id], remote_side='Transaksi.id')

    def to_dict(self):
        return {
            'id': self.id,
            'customer_id': self.customer_id,
            'customer_nama': self.customer.nama if self.customer else None,
            'alamat_id': self.alamat_id,
            'alamat_nama': self.alamat.nama if self.alamat else None,
            'jenis': self.jenis,
            'status': self.status,
            'tgl_kirim': self.tgl_kirim.strftime('%Y-%m-%d %H:%M') if self.tgl_kirim else None,
            'tgl_kembali': self.tgl_kembali.strftime('%Y-%m-%d %H:%M') if self.tgl_kembali else None,
            'jumlah_kirim': self.jumlah_kirim,
            'jumlah_kembali': self.jumlah_kembali,
            'kurir_kirim_id': self.kurir_kirim_id,
            'kurir_kirim_nama': self.kurir_kirim.nama if self.kurir_kirim else None,
            'kurir_kembali_id': self.kurir_kembali_id,
            'kurir_kembali_nama': self.kurir_kembali.nama if self.kurir_kembali else None,
            'transaksi_ref_id': self.transaksi_ref_id,
            'catatan': self.catatan,
            'is_draft': self.is_draft,
            'dibuat_pada': self.dibuat_pada.strftime('%Y-%m-%d %H:%M') if self.dibuat_pada else None,
        }


class TransaksiPalet(db.Model):
    """Detail palet per transaksi (many-to-many)."""
    __tablename__ = 'transaksi_palet'

    id           = db.Column(db.Integer, primary_key=True)
    transaksi_id = db.Column(db.Integer, db.ForeignKey('transaksi.id'), nullable=False)
    palet_id     = db.Column(db.Integer, db.ForeignKey('palet.id'), nullable=False)
    aksi         = db.Column(db.Enum('kirim', 'kembali'), nullable=False)
    qty          = db.Column(db.Integer, nullable=False, default=1)

    transaksi = db.relationship('Transaksi', backref=db.backref('detail_palet', cascade='all, delete-orphan'))
    palet     = db.relationship('Palet',     backref='riwayat')
