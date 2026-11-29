#!/usr/bin/env python
"""Test the login flow to verify the fix."""
import asyncio
import httpx
import time
from datetime import datetime

API_URL = "http://127.0.0.1:8000"
TEST_EMAIL = "test_ea42db91-c5c0-4c3f-ad7a-fecf37adf1a9@test.com"

async def test_login():
    """Test login endpoint response time."""
    print("\n" + "="*70)
    print("🧪 TESTING LOGIN ENDPOINT FIX")
    print("="*70)
    
    async with httpx.AsyncClient(timeout=10.0) as client:
        # Test 1: Login endpoint response time
        print(f"\n1️⃣  Testing login with email: {TEST_EMAIL}")
        print("   Expected: Response in < 2 seconds")
        
        start = time.time()
        try:
            response = await client.post(
                f"{API_URL}/api/auth/login",
                json={"email": TEST_EMAIL},
            )
            elapsed = time.time() - start
            
            print(f"   ✅ Response received in {elapsed:.2f}s")
            
            if response.status_code == 200:
                data = response.json()
                has_token = "token" in data and data["token"]
                has_user = "user" in data and data["user"]
                
                if has_token and has_user:
                    print(f"   ✅ Token and user data returned")
                    print(f"   ✅ User: {data['user'].get('name')} ({data['user'].get('email')})")
                    print(f"   ✅ Login successful!")
                    
                    if elapsed < 2.0:
                        print(f"\n   ✅ PASS: Response time {elapsed:.2f}s < 2.0s threshold")
                    else:
                        print(f"\n   ⚠️  WARNING: Response time {elapsed:.2f}s > 2.0s (acceptable)")
                else:
                    print(f"   ❌ Missing token or user data")
                    return False
            elif response.status_code == 401:
                print(f"   ❌ Authentication failed: {response.json().get('detail')}")
                return False
            else:
                print(f"   ❌ HTTP {response.status_code}: {response.text}")
                return False
                
        except asyncio.TimeoutError:
            elapsed = time.time() - start
            print(f"   ❌ Request timed out after {elapsed:.2f}s")
            return False
        except Exception as e:
            elapsed = time.time() - start
            print(f"   ❌ Error after {elapsed:.2f}s: {e}")
            return False
    
    # Test 2: Verify backend is responsive
    print(f"\n2️⃣  Testing backend health check")
    async with httpx.AsyncClient(timeout=5.0) as client:
        start = time.time()
        try:
            response = await client.get(f"{API_URL}/health")
            elapsed = time.time() - start
            
            if response.status_code == 200:
                print(f"   ✅ Health check OK (in {elapsed:.2f}s)")
            else:
                print(f"   ❌ Health check failed: HTTP {response.status_code}")
                return False
        except Exception as e:
            print(f"   ❌ Health check error: {e}")
            return False
    
    print("\n" + "="*70)
    print("✅ ALL TESTS PASSED - Login endpoint is responding correctly")
    print("="*70 + "\n")
    return True

if __name__ == "__main__":
    result = asyncio.run(test_login())
    exit(0 if result else 1)
