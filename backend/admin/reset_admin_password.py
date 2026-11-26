import asyncio
import getpass
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.db import collection
from app.main import hash_password


async def reset_admin_password() -> None:
    email = input("Admin email: ").strip().lower()
    password = getpass.getpass("New admin password: ")
    if len(password) < 8:
        raise SystemExit("Password must contain at least 8 characters.")
    if len(password.encode("utf-8")) > 72:
        raise SystemExit("Password must be 72 bytes or fewer.")
    result = await collection("users").update_one(
        {"email": email, "role": "admin"},
        {"$set": {"password_hash": hash_password(password)}},
    )
    if not result.matched_count:
        raise SystemExit("No admin account was found for this email.")
    print(f"Admin password updated for {email}. Sign in with the new password.")


if __name__ == "__main__":
    asyncio.run(reset_admin_password())
