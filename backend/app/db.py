from motor.motor_asyncio import AsyncIOMotorClient
from .config import settings

client = AsyncIOMotorClient(settings.mongodb_uri, serverSelectionTimeoutMS=1200)
database = client[settings.echo_mongodb_db]


def collection(name: str):
    return database[name]
