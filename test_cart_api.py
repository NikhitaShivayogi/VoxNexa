#!/usr/bin/env python3
"""
Cart API Integration Test
Tests the full cart API flow to ensure persistence works end-to-end
"""

import asyncio
import aiohttp
import json
from datetime import datetime

API_BASE = "http://127.0.0.1:8000"
TEST_USER_ID = "test-integration-user"

async def test_cart_api():
    async with aiohttp.ClientSession() as session:
        try:
            print("=" * 60)
            print("CART API INTEGRATION TEST")
            print("=" * 60)
            
            # 1. Get initial cart (should be empty)
            print(f"\n1️⃣  Getting initial cart for user {TEST_USER_ID}...")
            async with session.get(f"{API_BASE}/api/cart?user_id={TEST_USER_ID}") as resp:
                if resp.status != 200:
                    print(f"   ❌ Failed: HTTP {resp.status}")
                    return False
                cart = await resp.json()
                print(f"   ✅ Response: {json.dumps(cart, indent=6)}")
                if cart.get("items"):
                    print(f"   ⚠️  Cart not empty (has {len(cart['items'])} items)")
            
            # 2. Update cart with items (simulating PUT /api/cart)
            print(f"\n2️⃣  Saving cart with 2 items...")
            test_items = [
                {"product_id": "laptop-001", "quantity": 1},
                {"product_id": "mouse-002", "quantity": 2},
            ]
            payload = {"items": test_items}
            
            async with session.put(
                f"{API_BASE}/api/cart?user_id={TEST_USER_ID}",
                json=payload
            ) as resp:
                if resp.status != 200:
                    print(f"   ❌ Failed: HTTP {resp.status}")
                    text = await resp.text()
                    print(f"   Response: {text}")
                    return False
                cart_after_save = await resp.json()
                print(f"   ✅ Cart saved!")
                print(f"   Items in response: {len(cart_after_save.get('items', []))}")
                
                if len(cart_after_save.get('items', [])) != 2:
                    print(f"   ❌ Expected 2 items, got {len(cart_after_save.get('items', []))}")
                    return False
            
            # 3. Read cart back immediately (verify save worked)
            print(f"\n3️⃣  Reading cart back (immediate)...")
            async with session.get(f"{API_BASE}/api/cart?user_id={TEST_USER_ID}") as resp:
                if resp.status != 200:
                    print(f"   ❌ Failed: HTTP {resp.status}")
                    return False
                cart_read = await resp.json()
                items_count = len(cart_read.get('items', []))
                print(f"   ✅ Cart retrieved with {items_count} items")
                
                if items_count != 2:
                    print(f"   ❌ Expected 2 items, got {items_count}")
                    print(f"   Cart: {json.dumps(cart_read, indent=6)}")
                    return False
            
            # 4. Simulate page refresh - wait then read again
            print(f"\n4️⃣  Simulating page refresh (wait 2 sec then read)...")
            await asyncio.sleep(2)
            
            async with session.get(f"{API_BASE}/api/cart?user_id={TEST_USER_ID}") as resp:
                if resp.status != 200:
                    print(f"   ❌ Failed: HTTP {resp.status}")
                    return False
                cart_after_refresh = await resp.json()
                items_count = len(cart_after_refresh.get('items', []))
                print(f"   ✅ Cart still there with {items_count} items!")
                
                if items_count != 2:
                    print(f"   ❌ PERSISTENCE FAILED - expected 2 items, got {items_count}")
                    return False
                
                # Verify items are identical
                if cart_after_refresh.get('items') == test_items:
                    print(f"   ✅ Items are IDENTICAL to original")
                else:
                    print(f"   ⚠️  Items differ (but count is correct)")
                    print(f"   Original: {test_items}")
                    print(f"   Retrieved: {cart_after_refresh.get('items')}")
            
            # 5. Add a third item using PUT
            print(f"\n5️⃣  Adding a third item (via PUT with updated list)...")
            test_items.append({"product_id": "keyboard-003", "quantity": 1})
            payload = {"items": test_items}
            
            async with session.put(
                f"{API_BASE}/api/cart?user_id={TEST_USER_ID}",
                json=payload
            ) as resp:
                if resp.status != 200:
                    print(f"   ❌ Failed: HTTP {resp.status}")
                    return False
                cart = await resp.json()
                items_count = len(cart.get('items', []))
                print(f"   ✅ Cart updated with {items_count} items")
                
                if items_count != 3:
                    print(f"   ❌ Expected 3 items, got {items_count}")
                    return False
            
            # 6. Remove an item
            print(f"\n6️⃣  Removing first item (via PUT)...")
            remaining_items = test_items[1:]  # Remove first item
            payload = {"items": remaining_items}
            
            async with session.put(
                f"{API_BASE}/api/cart?user_id={TEST_USER_ID}",
                json=payload
            ) as resp:
                if resp.status != 200:
                    print(f"   ❌ Failed: HTTP {resp.status}")
                    return False
                cart = await resp.json()
                items_count = len(cart.get('items', []))
                print(f"   ✅ Cart updated with {items_count} items")
                
                if items_count != 2:
                    print(f"   ❌ Expected 2 items, got {items_count}")
                    return False
            
            # 7. Final verification - read one more time
            print(f"\n7️⃣  Final verification read...")
            async with session.get(f"{API_BASE}/api/cart?user_id={TEST_USER_ID}") as resp:
                if resp.status != 200:
                    print(f"   ❌ Failed: HTTP {resp.status}")
                    return False
                final_cart = await resp.json()
                items_count = len(final_cart.get('items', []))
                print(f"   ✅ Final cart has {items_count} items")
                
                if items_count != 2:
                    print(f"   ❌ Expected 2 items, got {items_count}")
                    return False
                
                print(f"   Final items: {json.dumps(final_cart.get('items', []), indent=6)}")
            
            print("\n" + "=" * 60)
            print("✅ ALL API TESTS PASSED - Cart persistence working!")
            print("=" * 60)
            return True
            
        except Exception as e:
            print(f"\n❌ TEST FAILED: {e}")
            import traceback
            traceback.print_exc()
            return False

if __name__ == "__main__":
    print("Waiting for API to be ready...")
    success = asyncio.run(test_cart_api())
    exit(0 if success else 1)
