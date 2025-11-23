print("=== Starting Coffee Shop Backend ===")
print("Testing basic Python...")

from flask import Flask

print("Flask imported successfully!")

app = Flask(__name__)

@app.route('/')
def home():
    return "Coffee Shop Backend is WORKING!"

@app.route('/api/test')
def test_api():
    return {"status": "success", "message": "API is working!"}

if __name__ == '__main__':
    print("Server is about to start...")
    print("Open your browser and go to: http://localhost:5000")
    print("Press CTRL+C to stop the server")
    app.run(debug=True, port=5000)
    print("Server has stopped")