import asyncio
import bcrypt
from pymongo import MongoClient

async def add_test_user():
    # Use pymongo directly (synchronous)
    client = MongoClient('mongodb://localhost:27017')
    db = client['voxnexa']
    
    # Create test user
    hashed_pwd = bcrypt.hashpw(b'password123', bcrypt.gensalt())
    
    user = {
        'name': 'Rohit Kumar',
        'email': 'rohit@gmail.com',
        'password_hash': hashed_pwd,
    }
    
    # Check if user exists
    existing = db['users'].find_one({'email': user['email']})
    if existing:
        print(f"User {user['email']} already exists")
    else:
        result = db['users'].insert_one(user)
        print(f"Created user: {user['email']} with ID: {result.inserted_id}")
    
    # List all users
    users = list(db['users'].find({}))
    print(f"\nTotal users in database: {len(users)}")
    for u in users:
        print(f"  - {u['email']}: {u['name']}")

asyncio.run(add_test_user())
