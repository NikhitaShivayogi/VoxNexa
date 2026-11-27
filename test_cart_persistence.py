#!/usr/bin/env python3
"""
Cart Persistence Test
Tests that cart data persists correctly to MongoDB and can be retrieved
"""

import asyncio
import json
from motor.motor_asyncio import AsyncIOMotorClient

async def test_cart_persistence():
    # Connect to MongoDB
    client = AsyncIOMotorClient("mongodb://127.0.0.1:27017/?authSource=admin", serverSelectionTimeoutMS=5000)
    db = client["voxnexa"]
    carts_collection = db["carts"]
    
    try:
        # Test setup
        test_user_id = "test-user-12345"
        test_items = [
            {"product_id": "prod-001", "quantity": 2},
            {"product_id": "prod-002", "quantity": 1},
        ]
        
        print("=" * 60)
        print("CART PERSISTENCE TEST")
        print("=" * 60)
        
        # 1. Clear any existing test data
        print("\n1️⃣  Clearing old test data...")
        delete_result = await carts_collection.delete_one({"user_id": test_user_id})
        print(f"   Deleted {delete_result.deleted_count} old cart(s)")
        
        # 2. Save cart to database (simulating PUT /api/cart)
        print("\n2️⃣  Saving cart to database...")
        update_result = await carts_collection.update_one(
            {"user_id": test_user_id},
            {"$set": {"user_id": test_user_id, "items": test_items}},
            upsert=True
        )
        print(f"   Matched: {update_result.matched_count}")
        print(f"   Modified: {update_result.modified_count}")
        print(f"   Upserted ID: {update_result.upserted_id}")
        
        # 3. Read cart from database (simulating GET /api/cart)
        print("\n3️⃣  Reading cart from database (immediate)...")
        cart = await carts_collection.find_one({"user_id": test_user_id}, {"_id": 0})
        if cart:
            print(f"   ✅ Cart found!")
            print(f"   User ID: {cart.get('user_id')}")
            print(f"   Items count: {len(cart.get('items', []))}")
            print(f"   Items: {json.dumps(cart.get('items', []), indent=6)}")
        else:
            print(f"   ❌ Cart NOT found!")
            return False
        
        # 4. Simulate page refresh - wait a moment then read again
        print("\n4️⃣  Simulating page refresh (reading again after 1 second)...")
        await asyncio.sleep(1)
        cart_after_refresh = await carts_collection.find_one({"user_id": test_user_id}, {"_id": 0})
        if cart_after_refresh:
            print(f"   ✅ Cart still found after refresh!")
            print(f"   Items: {json.dumps(cart_after_refresh.get('items', []), indent=6)}")
            
            # Verify the items match
            if cart_after_refresh.get('items') == test_items:
                print(f"   ✅ Items are IDENTICAL to original")
            else:
                print(f"   ❌ Items DIFFER from original")
                return False
        else:
            print(f"   ❌ Cart LOST after refresh!")
            return False
        
        # 5. Test adding more items (simulating another $push)
        print("\n5️⃣  Adding another item to cart...")
        new_item = {"product_id": "prod-003", "quantity": 3}
        push_result = await carts_collection.update_one(
            {"user_id": test_user_id},
            {"$push": {"items": new_item}}
        )
        print(f"   Matched: {push_result.matched_count}, Modified: {push_result.modified_count}")
        
        cart_after_push = await carts_collection.find_one({"user_id": test_user_id}, {"_id": 0})
        print(f"   Items after push: {len(cart_after_push.get('items', []))}")
        print(f"   Items: {json.dumps(cart_after_push.get('items', []), indent=6)}")
        
        if len(cart_after_push.get('items', [])) == 3:
            print(f"   ✅ All 3 items present")
        else:
            print(f"   ❌ Expected 3 items, got {len(cart_after_push.get('items', []))}")
            return False
        
        # 6. Test removing an item
        print("\n6️⃣  Removing an item from cart...")
        pull_result = await carts_collection.update_one(
            {"user_id": test_user_id},
            {"$pull": {"items": {"product_id": "prod-001"}}}
        )
        print(f"   Matched: {pull_result.matched_count}, Modified: {pull_result.modified_count}")
        
        cart_after_pull = await carts_collection.find_one({"user_id": test_user_id}, {"_id": 0})
        print(f"   Items after pull: {len(cart_after_pull.get('items', []))}")
        print(f"   Items: {json.dumps(cart_after_pull.get('items', []), indent=6)}")
        
        if len(cart_after_pull.get('items', [])) == 2:
            print(f"   ✅ Correct number of items remaining")
        else:
            print(f"   ❌ Expected 2 items, got {len(cart_after_pull.get('items', []))}")
            return False
        
        print("\n" + "=" * 60)
        print("✅ ALL TESTS PASSED - Cart persistence working!")
        print("=" * 60)
        return True
        
    except Exception as e:
        print(f"\n❌ TEST FAILED: {e}")
        import traceback
        traceback.print_exc()
        return False
    finally:
        client.close()

if __name__ == "__main__":
    success = asyncio.run(test_cart_persistence())
    exit(0 if success else 1)
