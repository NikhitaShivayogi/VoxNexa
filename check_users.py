import asyncio
from motor.motor_asyncio import AsyncMongoClient

async def check_users():
    client = AsyncMongoClient('mongodb://localhost:27017')
    db = client['voxnexa']
    users = await db['users'].find({}).to_list(length=10)
    print(f'Users in database: {len(users)}')
    for user in users:
        print(f'  - Email: {user.get("email")}, Name: {user.get("name")}')

asyncio.run(check_users())
