import asyncio
import getpass
import os
import sys
from pathlib import Path
from uuid import uuid4

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.db import collection
from app.main import hash_password


async def create_admin() -> None:
    email = os.environ.get("ADMIN_EMAIL") or input("Admin email: ").strip()
    password = os.environ.get("ADMIN_PASSWORD") or getpass.getpass("Admin password: ")
    name = os.environ.get("ADMIN_NAME") or input("Admin name [VoxNexa Administrator]: ").strip() or "VoxNexa Administrator"
    if not email or not password:
        raise SystemExit("Email and password are required.")
    if len(password) < 8:
        raise SystemExit("ADMIN_PASSWORD must contain at least 8 characters.")
    if len(password.encode("utf-8")) > 72:
        raise SystemExit("ADMIN_PASSWORD must be 72 bytes or fewer because bcrypt has a fixed limit.")
    existing = await collection("users").find_one({"email": email.lower()})
    if existing:
        if existing.get("role") == "admin":
            print(f"Admin account already exists for {email.lower()}. Use this account to sign in; no new account was created.")
            return
        raise SystemExit("A customer account already uses this email. Choose a different admin email.")
    await collection("users").insert_one({
        "id": str(uuid4()),
        "name": name,
        "email": email.lower(),
        "password_hash": hash_password(password),
        "role": "admin",
        "language": "en",
    })
    print(f"Admin account created for {email.lower()}")


if __name__ == "__main__":
    asyncio.run(create_admin())
