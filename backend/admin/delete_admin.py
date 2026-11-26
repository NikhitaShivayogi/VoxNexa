import asyncio
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.db import collection


async def delete_admin() -> None:
    """Delete a specific admin account by email"""
    email = input("Enter admin email to delete: ").strip().lower()
    
    if not email:
        print("Email is required.")
        return
    
    # Find the admin
    admin = await collection("users").find_one({"email": email, "role": "admin"})
    
    if not admin:
        print(f"❌ No admin account found with email: {email}")
        return
    
    # Confirm deletion
    confirm = input(f"⚠️  Are you sure you want to delete admin '{admin.get('name')}' ({email})? Type 'yes' to confirm: ").strip().lower()
    
    if confirm != 'yes':
        print("❌ Deletion cancelled.")
        return
    
    # Delete the admin
    result = await collection("users").delete_one({"email": email, "role": "admin"})
    
    if result.deleted_count > 0:
        print(f"✅ Admin account deleted: {email}")
    else:
        print(f"❌ Failed to delete admin account.")


async def delete_all_admins() -> None:
    """Delete ALL admin accounts"""
    # List all admins first
    admins = await collection("users").find({"role": "admin"}).to_list(None)
    
    if not admins:
        print("No admin accounts found.")
        return
    
    print(f"\n⚠️  Found {len(admins)} admin account(s):")
    for admin in admins:
        print(f"  - {admin.get('name')} <{admin.get('email')}>")
    
    # Confirm deletion
    confirm = input(f"\n⚠️  Are you sure you want to DELETE ALL {len(admins)} admin accounts? Type 'DELETE ALL' to confirm: ").strip()
    
    if confirm != 'DELETE ALL':
        print("❌ Deletion cancelled.")
        return
    
    # Delete all admins
    result = await collection("users").delete_many({"role": "admin"})
    
    print(f"✅ Deleted {result.deleted_count} admin account(s).")


async def main():
    print("\n🔧 VoxNexa Admin Account Manager")
    print("=" * 40)
    print("1. Delete specific admin account")
    print("2. Delete ALL admin accounts")
    print("3. Cancel")
    print("=" * 40)
    
    choice = input("\nEnter your choice (1-3): ").strip()
    
    if choice == '1':
        await delete_admin()
    elif choice == '2':
        await delete_all_admins()
    elif choice == '3':
        print("Cancelled.")
    else:
        print("Invalid choice.")


if __name__ == "__main__":
    asyncio.run(main())
