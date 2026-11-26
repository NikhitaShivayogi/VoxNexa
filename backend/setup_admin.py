import asyncio
import sys
from pathlib import Path
from datetime import datetime, timezone
from uuid import uuid4

sys.path.insert(0, str(Path(__file__).resolve().parents[0]))

from app.db import collection
from app.main import hash_password


async def setup_default_admin():
    """Create default admin account"""
    users = collection("users")
    
    # Email to set up
    email = "admin@voxnexa.com"
    password = "Admin@123"
    
    # Check if admin already exists
    existing = await users.find_one({"email": email, "role": "admin"})
    
    if existing:
        print(f"❌ Admin with email {email} already exists")
        print(f"Name: {existing.get('name')}")
        
        # Update password
        try:
            password_hash = hash_password(password)
            await users.update_one(
                {"email": email, "role": "admin"},
                {"$set": {"password_hash": password_hash}}
            )
            print(f"✅ Password reset to: {password}")
        except Exception as e:
            print(f"❌ Error updating password: {e}")
        return
    
    # Create new admin
    try:
        password_hash = hash_password(password)
        admin = {
            "id": str(uuid4()),
            "name": "Admin",
            "email": email,
            "password_hash": password_hash,
            "role": "admin",
            "created_at": datetime.now(timezone.utc)
        }
        
        await users.insert_one(admin)
        print("✅ Admin account created successfully!")
        print(f"📧 Email: {email}")
        print(f"🔐 Password: {password}")
        
    except Exception as e:
        print(f"❌ Error creating admin: {e}")


if __name__ == "__main__":
    asyncio.run(setup_default_admin())
