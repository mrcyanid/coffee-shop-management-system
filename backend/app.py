print("=== Coffee Shop Management System ===")
print("Initializing backend server...")

from flask import Flask, request, jsonify
from flask_sqlalchemy import SQLAlchemy
from flask_cors import CORS
from datetime import datetime

print("All imports successful!")

# Create Flask app
app = Flask(__name__)
CORS(app)

# Database configuration
app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///coffee_shop.db'
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
app.config['SECRET_KEY'] = 'your-secret-key-here'

# Initialize database
db = SQLAlchemy(app)
print("Database initialized!")

# Define models
class Product(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    category = db.Column(db.String(50), nullable=False)
    price = db.Column(db.Float, nullable=False)
    cost = db.Column(db.Float, nullable=False)
    stock = db.Column(db.Integer, default=0)
    is_available = db.Column(db.Boolean, default=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id': self.id,
            'name': self.name,
            'category': self.category,
            'price': self.price,
            'cost': self.cost,
            'stock': self.stock
        }

class Order(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    customer_name = db.Column(db.String(100))
    table_number = db.Column(db.Integer)
    status = db.Column(db.String(20), default='pending')
    total_amount = db.Column(db.Float, default=0.0)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    completed_at = db.Column(db.DateTime)
    
    items = db.relationship('OrderItem', backref='order', lazy=True, cascade='all, delete-orphan')

class OrderItem(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    order_id = db.Column(db.Integer, db.ForeignKey('order.id'), nullable=False)
    product_id = db.Column(db.Integer, db.ForeignKey('product.id'), nullable=False)
    quantity = db.Column(db.Integer, nullable=False)
    price = db.Column(db.Float, nullable=False)
    
    product = db.relationship('Product')

print("Models defined!")

# Create tables and sample data
with app.app_context():
    db.create_all()
    print("Database tables created!")
    
    # Create sample products if none exist
    if Product.query.count() == 0:
        sample_products = [
            {'name': 'Espresso', 'category': 'Coffee', 'price': 3.50, 'cost': 1.00, 'stock': 100},
            {'name': 'Cappuccino', 'category': 'Coffee', 'price': 4.50, 'cost': 1.50, 'stock': 100},
            {'name': 'Latte', 'category': 'Coffee', 'price': 5.00, 'cost': 1.75, 'stock': 100},
            {'name': 'Americano', 'category': 'Coffee', 'price': 4.00, 'cost': 1.25, 'stock': 100},
            {'name': 'Croissant', 'category': 'Food', 'price': 3.00, 'cost': 1.00, 'stock': 50},
            {'name': 'Muffin', 'category': 'Food', 'price': 2.50, 'cost': 0.75, 'stock': 50},
            {'name': 'Sandwich', 'category': 'Food', 'price': 6.50, 'cost': 2.50, 'stock': 30},
        ]
        
        for product_data in sample_products:
            product = Product(**product_data)
            db.session.add(product)
        
        db.session.commit()
        print("Sample products created!")

# Routes
@app.route('/')
def home():
    return '''
    <h1>☕ Coffee Shop Management System</h1>
    <p>Backend server is running successfully!</p>
    <h3>Available API Endpoints:</h3>
    <ul>
        <li><a href="/api/test">/api/test</a> - API Test</li>
        <li><a href="/api/products">/api/products</a> - Get Products</li>
        <li><a href="/api/orders">/api/orders</a> - Get Orders</li>
        <li><a href="/api/dashboard/stats">/api/dashboard/stats</a> - Dashboard Stats</li>
    </ul>
    <h3>Frontend:</h3>
    <p>Run the frontend and go to: <a href="http://localhost:8000">http://localhost:8000</a></p>
    '''

@app.route('/api/test')
def test():
    return jsonify({"status": "success", "message": "Coffee Shop API is working!"})

# Product Routes
@app.route('/api/products', methods=['GET'])
def get_products():
    try:
        products = Product.query.filter_by(is_available=True).all()
        return jsonify([product.to_dict() for product in products])
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/products', methods=['POST'])
def create_product():
    try:
        data = request.get_json()
        product = Product(
            name=data['name'],
            category=data['category'],
            price=float(data['price']),
            cost=float(data['cost']),
            stock=int(data['stock'])
        )
        db.session.add(product)
        db.session.commit()
        return jsonify({'message': 'Product created successfully', 'id': product.id})
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# Order Routes
@app.route('/api/orders', methods=['POST'])
def create_order():
    try:
        data = request.get_json()
        
        # Create order
        order = Order(
            customer_name=data.get('customer_name', 'Walk-in Customer'),
            table_number=data.get('table_number'),
            status='pending'
        )
        db.session.add(order)
        db.session.flush()
        
        # Add order items
        total_amount = 0
        for item in data['items']:
            product = Product.query.get(item['product_id'])
            if product and product.stock >= item['quantity']:
                order_item = OrderItem(
                    order_id=order.id,
                    product_id=item['product_id'],
                    quantity=item['quantity'],
                    price=product.price
                )
                total_amount += product.price * item['quantity']
                
                # Update stock
                product.stock -= item['quantity']
                db.session.add(order_item)
        
        order.total_amount = total_amount
        db.session.commit()
        
        return jsonify({
            'message': 'Order created successfully', 
            'order_id': order.id,
            'total_amount': total_amount
        })
    except Exception as e:
        db.session.rollback()
        return jsonify({"error": str(e)}), 500

@app.route('/api/orders', methods=['GET'])
def get_orders():
    try:
        orders = Order.query.order_by(Order.created_at.desc()).all()
        orders_data = []
        for order in orders:
            order_data = {
                'id': order.id,
                'customer_name': order.customer_name,
                'table_number': order.table_number,
                'status': order.status,
                'total_amount': order.total_amount,
                'created_at': order.created_at.isoformat(),
                'items': []
            }
            for item in order.items:
                order_data['items'].append({
                    'product_name': item.product.name,
                    'quantity': item.quantity,
                    'price': item.price
                })
            orders_data.append(order_data)
        
        return jsonify(orders_data)
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/orders/<int:order_id>/complete', methods=['POST'])
def complete_order(order_id):
    try:
        order = Order.query.get(order_id)
        if not order:
            return jsonify({"error": "Order not found"}), 404
            
        order.status = 'completed'
        order.completed_at = datetime.utcnow()
        db.session.commit()
        return jsonify({'message': 'Order completed successfully'})
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# Inventory Routes
@app.route('/api/inventory', methods=['GET'])
def get_inventory():
    try:
        products = Product.query.all()
        return jsonify([product.to_dict() for product in products])
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/inventory/<int:product_id>/update', methods=['POST'])
def update_inventory(product_id):
    try:
        data = request.get_json()
        product = Product.query.get(product_id)
        if not product:
            return jsonify({"error": "Product not found"}), 404
        
        action = data.get('action', 'add')
        quantity = int(data['quantity'])
        reason = data.get('reason', 'Manual adjustment')
        
        if action == 'add':
            product.stock += quantity
        elif action == 'remove':
            product.stock = max(0, product.stock - quantity)
        
        db.session.commit()
        return jsonify({'message': 'Inventory updated successfully', 'new_stock': product.stock})
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# Dashboard Routes
@app.route('/api/dashboard/stats', methods=['GET'])
def get_dashboard_stats():
    try:
        total_products = Product.query.count()
        total_orders = Order.query.count()
        pending_orders = Order.query.filter_by(status='pending').count()
        completed_orders = Order.query.filter_by(status='completed').count()
        
        # Today's revenue
        today = datetime.utcnow().date()
        today_orders = Order.query.filter(
            Order.status == 'completed'
        ).all()
        
        today_revenue = sum(order.total_amount for order in today_orders)
        
        return jsonify({
            'total_products': total_products,
            'total_orders': total_orders,
            'pending_orders': pending_orders,
            'completed_orders': completed_orders,
            'today_revenue': round(today_revenue, 2)
        })
    except Exception as e:
        return jsonify({"error": str(e)}), 500

print("All routes defined!")

# Start the server
if __name__ == '__main__':
    print("=" * 60)
    print("🚀 COFFEE SHOP MANAGEMENT SYSTEM - BACKEND SERVER")
    print("=" * 60)
    print("📍 Server URL: http://localhost:5000")
    print("📍 API Base: http://localhost:5000/api")
    print("📍 Frontend: http://localhost:8000 (run separately)")
    print("=" * 60)
    print("📊 Available Endpoints:")
    print("   • GET  /api/products - Get all products")
    print("   • POST /api/orders - Create new order")
    print("   • GET  /api/orders - Get all orders")
    print("   • GET  /api/dashboard/stats - Get dashboard statistics")
    print("=" * 60)
    print("Press CTRL+C to stop the server")
    print("=" * 60)
    
    app.run(debug=True, host='0.0.0.0', port=5000)