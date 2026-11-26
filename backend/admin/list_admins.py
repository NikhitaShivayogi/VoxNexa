import asyncio
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.db import collection


async def list_admins() -> None:
    admins = await collection("users").find(
        {"role": "admin"},
        {"_id": 0, "id": 1, "name": 1, "email": 1, "role": 1},
    ).to_list(100)
    print(f"Admin accounts: {len(admins)}")
    for admin in admins:
        print(f"- {admin.get('name', 'Unnamed')} <{admin.get('email', 'no email')}>")


if __name__ == "__main__":
    asyncio.run(list_admins())
