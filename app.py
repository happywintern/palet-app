from flask import Flask, render_template
from config import Config
from extensions import db


def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)

    db.init_app(app)

    from routes.palet     import bp as palet_bp
    from routes.customer  import bp as customer_bp
    from routes.kurir     import bp as kurir_bp
    from routes.transaksi import bp as transaksi_bp
    from routes.seed      import bp as seed_bp

    app.register_blueprint(palet_bp)
    app.register_blueprint(customer_bp)
    app.register_blueprint(kurir_bp)
    app.register_blueprint(transaksi_bp)
    app.register_blueprint(seed_bp)

    @app.route('/')
    def index():
        return render_template('index.html')

    with app.app_context():
        db.create_all()

    return app


if __name__ == '__main__':
    app = create_app()
    app.run(debug=True, host='0.0.0.0', port=5000)
