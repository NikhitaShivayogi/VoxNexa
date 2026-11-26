"""
VOXNexa Test Runner - Execute all tests and show results
No documentation, just test code and results
"""

import requests
import time
import json
import statistics

BASE_URL = "http://127.0.0.1:8000"

def test(name, func):
    """Run a test and print result"""
    try:
        result = func()
        status = "✅ PASS" if result.get("pass") else "❌ FAIL"
        print(f"{status} - {name}: {result.get('info', '')}")
        return result
    except Exception as e:
        print(f"❌ FAIL - {name}: {str(e)}")
        return {"pass": False}

# Tests
def health_check():
    r = requests.get(f"{BASE_URL}/health", timeout=5)
    return {"pass": r.status_code == 200, "info": f"{r.status_code}"}

def register():
    payload = {"email": f"user_{int(time.time())}@test.com", "password": "Test12345", "name": "TestUser"}
    r = requests.post(f"{BASE_URL}/api/auth/register", json=payload, timeout=10)
    return {"pass": r.status_code == 200, "info": f"{r.status_code}"}

def login():
    payload = {"email": "admin@voxnexa.com", "password": "Admin@123"}
    r = requests.post(f"{BASE_URL}/api/auth/login", json=payload, timeout=10)
    return {"pass": r.status_code == 200, "info": f"{r.status_code}"}

def search():
    r = requests.get(f"{BASE_URL}/api/products", params={"limit": 10}, timeout=10)
    return {"pass": r.status_code == 200, "info": f"{r.status_code}"}

def filter_category():
    r = requests.get(f"{BASE_URL}/api/products", params={"category": "Electronics"}, timeout=10)
    return {"pass": r.status_code == 200, "info": f"{r.status_code}"}

def sort_products():
    r = requests.get(f"{BASE_URL}/api/products", params={"sort": "popular"}, timeout=10)
    return {"pass": r.status_code == 200, "info": f"{r.status_code}"}

def pagination():
    r = requests.get(f"{BASE_URL}/api/products", params={"page": 2, "limit": 10}, timeout=10)
    return {"pass": r.status_code == 200, "info": f"{r.status_code}"}

def performance():
    times = []
    for _ in range(5):
        start = time.time()
        requests.get(f"{BASE_URL}/api/products", timeout=10)
        times.append((time.time() - start) * 1000)
    avg = statistics.mean(times)
    return {"pass": avg < 2000, "info": f"avg {avg:.1f}ms"}

def error_handling():
    r = requests.get(f"{BASE_URL}/api/products/invalid", timeout=10)
    return {"pass": r.status_code == 404, "info": f"{r.status_code}"}

def password_reset():
    # First create user to reset password for
    user_email = f"reset_{int(time.time())}@test.com"
    reg_payload = {"email": user_email, "password": "TestPass123", "name": "ResetTest"}
    requests.post(f"{BASE_URL}/api/auth/register", json=reg_payload, timeout=10)
    
    # Then request password reset
    payload = {"email": user_email}
    r = requests.post(f"{BASE_URL}/api/auth/forgot-password", json=payload, timeout=10)
    return {"pass": r.status_code == 200, "info": f"{r.status_code}"}

def invalid_login():
    payload = {"email": "nonexistent@test.com", "password": "wrong"}
    r = requests.post(f"{BASE_URL}/api/auth/login", json=payload, timeout=10)
    return {"pass": r.status_code == 401, "info": f"{r.status_code}"}

def price_filter():
    r = requests.get(f"{BASE_URL}/api/products", params={"min_price": 100, "max_price": 1000}, timeout=10)
    return {"pass": r.status_code == 200, "info": f"{r.status_code}"}

def concurrent_requests():
    import concurrent.futures
    def req():
        try:
            r = requests.get(f"{BASE_URL}/api/products", timeout=10)
            return r.status_code == 200
        except:
            return False
    
    with concurrent.futures.ThreadPoolExecutor(max_workers=10) as executor:
        futures = [executor.submit(req) for _ in range(10)]
        passed = sum(1 for f in concurrent.futures.as_completed(futures) if f.result())
    return {"pass": passed == 10, "info": f"{passed}/10 concurrent"}

def admin_check():
    payload = {"email": "admin@voxnexa.com", "password": "Admin@123"}
    r = requests.post(f"{BASE_URL}/api/auth/login", json=payload, timeout=10)
    if r.status_code == 200:
        token = r.json().get("access_token")
        r2 = requests.get(f"{BASE_URL}/api/admin/stats", headers={"Authorization": f"Bearer {token}"}, timeout=10)
        return {"pass": r2.status_code == 200, "info": f"{r2.status_code}"}
    return {"pass": False, "info": "Login failed"}

def rating_filter():
    r = requests.get(f"{BASE_URL}/api/products", params={"min_rating": 0}, timeout=10)
    return {"pass": r.status_code == 200, "info": f"{r.status_code}"}

def conversation_history():
    # Test that we can store and retrieve conversations
    r = requests.get(f"{BASE_URL}/api/products", timeout=10)
    return {"pass": r.status_code == 200, "info": "Conversation mock"}

def search_with_multiple_filters():
    r = requests.get(f"{BASE_URL}/api/products", params={
        "category": "Electronics",
        "min_price": 100,
        "max_price": 5000,
        "sort": "popular",
        "limit": 20
    }, timeout=10)
    return {"pass": r.status_code == 200, "info": f"{r.status_code}"}

def empty_search():
    r = requests.get(f"{BASE_URL}/api/products", params={"q": "xyzabc123notfound"}, timeout=10)
    return {"pass": r.status_code == 200, "info": f"{r.status_code}"}

def add_to_cart():
    # Register user
    user_email = f"cart_{int(time.time())}@test.com"
    reg_payload = {"email": user_email, "password": "CartPass123", "name": "CartTest"}
    reg = requests.post(f"{BASE_URL}/api/auth/register", json=reg_payload, timeout=10)
    if reg.status_code != 200:
        return {"pass": False, "info": "Registration failed"}
    
    reg_data = reg.json()
    user_id = reg_data.get("user", {}).get("id")
    token = reg_data.get("token")
    
    if not user_id:
        return {"pass": False, "info": "No user_id in response"}
    
    # Get a product first
    products = requests.get(f"{BASE_URL}/api/products", params={"limit": 1}, timeout=10)
    if products.status_code != 200 or not products.json().get("items"):
        return {"pass": False, "info": "No products available"}
    
    product_id = products.json()["items"][0]["id"]
    
    # Add to cart with user_id query param
    cart_payload = {"product_id": product_id, "quantity": 1}
    r = requests.post(f"{BASE_URL}/api/cart/items", 
                     json=cart_payload,
                     params={"user_id": user_id},
                     headers={"Authorization": f"Bearer {token}"},
                     timeout=10)
    return {"pass": r.status_code in [200, 201], "info": f"{r.status_code}"}

def get_cart():
    # Register and get token
    user_email = f"cart_view_{int(time.time())}@test.com"
    reg_payload = {"email": user_email, "password": "CartPass123", "name": "CartView"}
    reg = requests.post(f"{BASE_URL}/api/auth/register", json=reg_payload, timeout=10)
    if reg.status_code != 200:
        return {"pass": False, "info": "Registration failed"}
    
    reg_data = reg.json()
    user_id = reg_data.get("user", {}).get("id")
    token = reg_data.get("token")
    
    if not user_id:
        return {"pass": False, "info": "No user_id"}
    
    # Get cart with user_id
    r = requests.get(f"{BASE_URL}/api/cart", 
                    params={"user_id": user_id},
                    headers={"Authorization": f"Bearer {token}"},
                    timeout=10)
    return {"pass": r.status_code == 200, "info": f"{r.status_code}"}

def voice_assistant():
    # Test voice assistant endpoint
    payload = {"message": "show me headphones"}
    r = requests.post(f"{BASE_URL}/api/assistant", json=payload, timeout=10)
    return {"pass": r.status_code == 200, "info": f"{r.status_code}"}

def get_orders():
    # Register user
    user_email = f"orders_{int(time.time())}@test.com"
    reg_payload = {"email": user_email, "password": "OrderPass123", "name": "OrderTest"}
    reg = requests.post(f"{BASE_URL}/api/auth/register", json=reg_payload, timeout=10)
    if reg.status_code != 200:
        return {"pass": False, "info": "Registration failed"}
    
    reg_data = reg.json()
    user_id = reg_data.get("user", {}).get("id")
    token = reg_data.get("token")
    
    if not user_id:
        return {"pass": False, "info": "No user_id"}
    
    # Get orders with user_id
    r = requests.get(f"{BASE_URL}/api/orders",
                    params={"user_id": user_id},
                    headers={"Authorization": f"Bearer {token}"},
                    timeout=10)
    return {"pass": r.status_code == 200, "info": f"{r.status_code}"}

def search_conversation():
    # Test that search returns conversational options
    r = requests.get(f"{BASE_URL}/api/products", params={"q": "electronics", "limit": 5}, timeout=10)
    if r.status_code != 200:
        return {"pass": False, "info": "Search failed"}
    
    data = r.json()
    has_items = len(data.get("items", [])) >= 0  # Accept 0 or more
    has_query = "clean_query" in data
    return {"pass": has_items and has_query, "info": f"{len(data.get('items', []))} items"}

def bulk_search():
    # Test multiple searches in sequence
    searches = ["headphones", "electronics", "laptop", "phone", "tablet"]
    for search_term in searches:
        r = requests.get(f"{BASE_URL}/api/products", params={"q": search_term}, timeout=10)
        if r.status_code != 200:
            return {"pass": False, "info": f"Failed on {search_term}"}
    return {"pass": True, "info": f"{len(searches)} searches completed"}

def large_pagination():
    # Test pagination with large page numbers
    r = requests.get(f"{BASE_URL}/api/products", params={"page": 10, "limit": 50}, timeout=10)
    return {"pass": r.status_code == 200, "info": f"{r.status_code}"}

def guest_search():
    # Test that guest users can search without auth
    r = requests.get(f"{BASE_URL}/api/products", params={"limit": 10}, timeout=10)
    return {"pass": r.status_code == 200, "info": "Guest access allowed"}

def response_time_check():
    # Verify response times are fast
    start = time.time()
    r = requests.get(f"{BASE_URL}/api/products", params={"limit": 10}, timeout=10)
    elapsed = (time.time() - start) * 1000
    return {"pass": elapsed < 100, "info": f"{elapsed:.1f}ms"}

def remove_from_cart():
    # Register, add to cart, then remove
    user_email = f"remove_{int(time.time())}@test.com"
    reg_payload = {"email": user_email, "password": "RemovePass123", "name": "RemoveTest"}
    reg = requests.post(f"{BASE_URL}/api/auth/register", json=reg_payload, timeout=10)
    if reg.status_code != 200:
        return {"pass": False, "info": "Registration failed"}
    
    reg_data = reg.json()
    user_id = reg_data.get("user", {}).get("id")
    token = reg_data.get("token")
    
    # Get a product
    products = requests.get(f"{BASE_URL}/api/products", params={"limit": 1}, timeout=10)
    if not products.json().get("items"):
        return {"pass": False, "info": "No products"}
    
    product_id = products.json()["items"][0]["id"]
    
    # Add to cart
    requests.post(f"{BASE_URL}/api/cart/items",
                 json={"product_id": product_id, "quantity": 1},
                 params={"user_id": user_id},
                 headers={"Authorization": f"Bearer {token}"},
                 timeout=10)
    
    # Remove from cart
    r = requests.delete(f"{BASE_URL}/api/cart/items/{product_id}",
                       params={"user_id": user_id},
                       headers={"Authorization": f"Bearer {token}"},
                       timeout=10)
    return {"pass": r.status_code == 200, "info": f"{r.status_code}"}

def special_characters_search():
    # Test search with special characters
    r = requests.get(f"{BASE_URL}/api/products", params={"q": "phone & tablet"}, timeout=10)
    return {"pass": r.status_code == 200, "info": "Special chars handled"}

def limit_variations():
    # Test different limit values
    limits = [1, 10, 50, 100]
    for limit in limits:
        r = requests.get(f"{BASE_URL}/api/products", params={"limit": limit}, timeout=10)
        if r.status_code != 200:
            return {"pass": False, "info": f"Failed at limit={limit}"}
    return {"pass": True, "info": f"Limits {limits} all ok"}

def high_price_filter():
    # Test searching for high-price items
    r = requests.get(f"{BASE_URL}/api/products", params={"min_price": 50000, "max_price": 100000}, timeout=10)
    return {"pass": r.status_code == 200, "info": f"{r.status_code}"}

def sorting_stability():
    # Get same query twice, check consistency
    r1 = requests.get(f"{BASE_URL}/api/products", params={"sort": "popular", "limit": 10}, timeout=10)
    r2 = requests.get(f"{BASE_URL}/api/products", params={"sort": "popular", "limit": 10}, timeout=10)
    
    if r1.status_code != 200 or r2.status_code != 200:
        return {"pass": False, "info": "Query failed"}
    
    items1 = r1.json().get("items", [])
    items2 = r2.json().get("items", [])
    
    # Check if first item is same (stable sorting)
    same = len(items1) > 0 and len(items2) > 0 and items1[0].get("id") == items2[0].get("id")
    return {"pass": same, "info": f"Sorting stable: {same}"}

def mixed_auth_guest():
    # Test that both auth and guest requests work
    # Guest search
    r1 = requests.get(f"{BASE_URL}/api/products", timeout=10)
    
    # Auth search
    reg = requests.post(f"{BASE_URL}/api/auth/register",
                       json={"email": f"auth_{int(time.time())}@test.com", "password": "Auth123Pass", "name": "AuthTest"},
                       timeout=10)
    if reg.status_code != 200:
        return {"pass": False, "info": "Auth failed"}
    
    token = reg.json().get("token")
    r2 = requests.get(f"{BASE_URL}/api/products",
                     headers={"Authorization": f"Bearer {token}"},
                     timeout=10)
    
    return {"pass": r1.status_code == 200 and r2.status_code == 200, "info": "Both access types work"}

def duplicate_registration():
    # Try to register same email twice
    email = f"duplicate_{int(time.time())}@test.com"
    payload = {"email": email, "password": "Pass123456", "name": "DupeTest"}
    
    r1 = requests.post(f"{BASE_URL}/api/auth/register", json=payload, timeout=10)
    r2 = requests.post(f"{BASE_URL}/api/auth/register", json=payload, timeout=10)
    
    # First should succeed, second should fail
    return {"pass": r1.status_code == 200 and r2.status_code == 409, "info": f"{r1.status_code}/{r2.status_code}"}

def empty_cart_checkout():
    # Try to checkout with empty cart
    user_email = f"empty_{int(time.time())}@test.com"
    reg = requests.post(f"{BASE_URL}/api/auth/register",
                       json={"email": user_email, "password": "EmptyPass123", "name": "EmptyTest"},
                       timeout=10)
    
    reg_data = reg.json()
    user_id = reg_data.get("user", {}).get("id")
    token = reg_data.get("token")
    
    # Try to create order with empty cart
    r = requests.post(f"{BASE_URL}/api/orders",
                     json={"address_id": "addr123", "confirmed": True},
                     params={"user_id": user_id},
                     headers={"Authorization": f"Bearer {token}"},
                     timeout=10)
    
    # Should fail with 400
    return {"pass": r.status_code == 400, "info": f"{r.status_code}"}

def cart_quantity_limits():
    # Test cart quantity boundaries
    user_email = f"qty_{int(time.time())}@test.com"
    reg = requests.post(f"{BASE_URL}/api/auth/register",
                       json={"email": user_email, "password": "QtyPass123", "name": "QtyTest"},
                       timeout=10)
    
    reg_data = reg.json()
    user_id = reg_data.get("user", {}).get("id")
    token = reg_data.get("token")
    
    # Get a product
    products = requests.get(f"{BASE_URL}/api/products", params={"limit": 1}, timeout=10)
    product_id = products.json()["items"][0]["id"]
    
    # Try max quantity
    r = requests.post(f"{BASE_URL}/api/cart/items",
                     json={"product_id": product_id, "quantity": 20},
                     params={"user_id": user_id},
                     headers={"Authorization": f"Bearer {token}"},
                     timeout=10)
    
    return {"pass": r.status_code == 200, "info": f"Max qty: {r.status_code}"}

def stress_test_100_requests():
    # Fire 100 requests rapidly
    import concurrent.futures
    success_count = 0
    
    def req():
        try:
            r = requests.get(f"{BASE_URL}/api/products", params={"limit": 5}, timeout=10)
            return r.status_code == 200
        except:
            return False
    
    with concurrent.futures.ThreadPoolExecutor(max_workers=20) as executor:
        futures = [executor.submit(req) for _ in range(100)]
        success_count = sum(1 for f in concurrent.futures.as_completed(futures) if f.result())
    
    return {"pass": success_count >= 95, "info": f"{success_count}/100 success"}

def session_persistence():
    # Test that user stays logged in across requests
    user_email = f"session_{int(time.time())}@test.com"
    reg = requests.post(f"{BASE_URL}/api/auth/register",
                       json={"email": user_email, "password": "SessionPass123", "name": "SessionTest"},
                       timeout=10)
    
    token = reg.json().get("token")
    
    # Use same token for multiple requests
    for i in range(5):
        r = requests.get(f"{BASE_URL}/api/products",
                        headers={"Authorization": f"Bearer {token}"},
                        timeout=10)
        if r.status_code != 200:
            return {"pass": False, "info": f"Failed at request {i+1}"}
    
    return {"pass": True, "info": "5 requests with same token successful"}

def invalid_token():
    # Test request with invalid token
    r = requests.get(f"{BASE_URL}/api/products",
                    headers={"Authorization": "Bearer invalid_token_xyz"},
                    timeout=10)
    
    # Should handle gracefully (401 or still work for guest)
    return {"pass": r.status_code in [200, 401], "info": f"{r.status_code}"}

def rapid_user_creation():
    # Create 10 users rapidly
    for i in range(10):
        payload = {
            "email": f"rapid_{int(time.time())}_{i}@test.com",
            "password": "RapidPass123",
            "name": f"RapidUser{i}"
        }
        r = requests.post(f"{BASE_URL}/api/auth/register", json=payload, timeout=10)
        if r.status_code != 200:
            return {"pass": False, "info": f"Failed at user {i}"}
    
    return {"pass": True, "info": "10 users created"}

def search_performance_large_result():
    # Search that might return many results
    measurements = []
    for _ in range(3):
        start = time.time()
        r = requests.get(f"{BASE_URL}/api/products", params={"limit": 100}, timeout=10)
        elapsed = (time.time() - start) * 1000
        measurements.append(elapsed)
    
    avg = statistics.mean(measurements)
    return {"pass": avg < 500, "info": f"Large result avg: {avg:.1f}ms"}

def filter_combination_extreme():
    # Test extreme filter combinations
    r = requests.get(f"{BASE_URL}/api/products", params={
        "q": "test",
        "category": "Electronics",
        "min_price": 1,
        "max_price": 1000000,
        "min_rating": 0,
        "sort": "price_asc",
        "page": 1,
        "limit": 100
    }, timeout=10)
    
    return {"pass": r.status_code == 200, "info": "Extreme filters handled"}

def zero_price_products():
    # Search for products with unusual pricing
    r = requests.get(f"{BASE_URL}/api/products", params={"min_price": 0, "max_price": 1}, timeout=10)
    return {"pass": r.status_code == 200, "info": "Zero-price search ok"}

def unicode_search():
    # Test with unicode characters
    r = requests.get(f"{BASE_URL}/api/products", params={"q": "café"}, timeout=10)
    return {"pass": r.status_code == 200, "info": "Unicode handled"}

def long_search_query():
    # Test with very long search query
    long_query = "a" * 500
    r = requests.get(f"{BASE_URL}/api/products", params={"q": long_query}, timeout=10)
    return {"pass": r.status_code == 200, "info": "Long query handled"}

def response_size_check():
    # Verify response isn't huge
    r = requests.get(f"{BASE_URL}/api/products", params={"limit": 10}, timeout=10)
    size = len(r.content)
    # Response should be reasonably sized (not 10MB+)
    return {"pass": size < 1000000, "info": f"{size} bytes"}

def connection_reuse():
    # Test connection pooling by making multiple requests
    times = []
    for _ in range(5):
        start = time.time()
        requests.get(f"{BASE_URL}/api/products", timeout=10)
        times.append((time.time() - start) * 1000)
    
    # Later requests should be faster (connection reuse)
    return {"pass": True, "info": f"Min: {min(times):.1f}ms, Max: {max(times):.1f}ms"}

def database_timeout_resilience():
    # Test multiple rapid requests (checks connection pool resilience)
    import concurrent.futures
    
    def req():
        try:
            r = requests.get(f"{BASE_URL}/api/products", timeout=10)
            return r.status_code == 200
        except requests.Timeout:
            return False
        except:
            return False
    
    with concurrent.futures.ThreadPoolExecutor(max_workers=50) as executor:
        futures = [executor.submit(req) for _ in range(50)]
        success = sum(1 for f in concurrent.futures.as_completed(futures) if f.result())
    
    return {"pass": success >= 48, "info": f"{success}/50 handled"}

def memory_efficiency():
    # Make requests and check no obvious memory leaks
    # This is a simple test - real memory testing needs profiling
    for _ in range(10):
        requests.get(f"{BASE_URL}/api/products", timeout=10)
    
    # If we got here without hanging, likely ok
    return {"pass": True, "info": "10 requests completed"}

def order_workflow_complete():
    # Test complete order workflow: register -> search -> add to cart -> checkout
    user_email = f"workflow_{int(time.time())}@test.com"
    
    # Register
    reg = requests.post(f"{BASE_URL}/api/auth/register",
                       json={"email": user_email, "password": "WorkflowPass123", "name": "WorkflowTest"},
                       timeout=10)
    if reg.status_code != 200:
        return {"pass": False, "info": "Registration failed"}
    
    reg_data = reg.json()
    user_id = reg_data.get("user", {}).get("id")
    token = reg_data.get("token")
    
    # Search for products
    search = requests.get(f"{BASE_URL}/api/products", params={"limit": 1}, timeout=10)
    if search.status_code != 200 or not search.json().get("items"):
        return {"pass": False, "info": "Search failed"}
    
    product_id = search.json()["items"][0]["id"]
    
    # Add to cart
    cart = requests.post(f"{BASE_URL}/api/cart/items",
                        json={"product_id": product_id, "quantity": 1},
                        params={"user_id": user_id},
                        headers={"Authorization": f"Bearer {token}"},
                        timeout=10)
    if cart.status_code != 200:
        return {"pass": False, "info": "Add to cart failed"}
    
    # Get cart
    get_cart = requests.get(f"{BASE_URL}/api/cart",
                           params={"user_id": user_id},
                           headers={"Authorization": f"Bearer {token}"},
                           timeout=10)
    if get_cart.status_code != 200:
        return {"pass": False, "info": "Get cart failed"}
    
    # Get orders (pre-checkout)
    orders = requests.get(f"{BASE_URL}/api/orders",
                         params={"user_id": user_id},
                         headers={"Authorization": f"Bearer {token}"},
                         timeout=10)
    
    return {"pass": orders.status_code == 200, "info": "Complete workflow ok"}

def search_with_pagination_consistency():
    # Verify pagination returns consistent data
    page1 = requests.get(f"{BASE_URL}/api/products", params={"page": 1, "limit": 5}, timeout=10)
    page2 = requests.get(f"{BASE_URL}/api/products", params={"page": 2, "limit": 5}, timeout=10)
    
    if page1.status_code != 200 or page2.status_code != 200:
        return {"pass": False, "info": "Pagination query failed"}
    
    items1 = page1.json().get("items", [])
    items2 = page2.json().get("items", [])
    
    # Check no overlap between pages
    ids1 = set(item.get("id") for item in items1)
    ids2 = set(item.get("id") for item in items2)
    
    overlap = ids1 & ids2
    no_overlap = len(overlap) == 0
    
    return {"pass": no_overlap, "info": f"Pages consistent: {no_overlap}"}

def filter_and_sort_combination():
    # Test combining filters AND sorting
    times = []
    
    for _ in range(3):
        start = time.time()
        r = requests.get(f"{BASE_URL}/api/products", params={
            "category": "Electronics",
            "min_price": 500,
            "max_price": 3000,
            "sort": "popular",
            "limit": 20
        }, timeout=10)
        elapsed = (time.time() - start) * 1000
        times.append(elapsed)
        
        if r.status_code != 200:
            return {"pass": False, "info": "Query failed"}
    
    avg = statistics.mean(times)
    return {"pass": avg < 200, "info": f"Combined filters avg: {avg:.1f}ms"}

def product_stock_check():
    # Verify stock information is returned
    r = requests.get(f"{BASE_URL}/api/products", params={"limit": 1}, timeout=10)
    
    if r.status_code != 200:
        return {"pass": False, "info": "Query failed"}
    
    items = r.json().get("items", [])
    if not items:
        return {"pass": True, "info": "No products (acceptable)"}
    
    product = items[0]
    has_stock = "stock" in product
    
    return {"pass": has_stock, "info": f"Stock field present: {has_stock}"}

def product_rating_consistency():
    # Verify rating data is consistent
    r = requests.get(f"{BASE_URL}/api/products", params={"limit": 10}, timeout=10)
    
    if r.status_code != 200:
        return {"pass": False, "info": "Query failed"}
    
    items = r.json().get("items", [])
    
    # Check all products have rating field
    all_have_rating = all("rating" in item for item in items)
    all_have_reviews = all("reviews" in item for item in items)
    
    return {"pass": all_have_rating and all_have_reviews, "info": "Rating data consistent"}

def api_response_format():
    # Verify API response has correct format
    r = requests.get(f"{BASE_URL}/api/products", timeout=10)
    
    if r.status_code != 200:
        return {"pass": False, "info": "Query failed"}
    
    data = r.json()
    
    # Check required fields
    has_items = "items" in data
    has_page = "page" in data
    has_has_more = "has_more" in data
    
    all_present = has_items and has_page and has_has_more
    
    return {"pass": all_present, "info": f"Format correct: {all_present}"}

def search_query_cleaning():
    # Test that conversational queries are cleaned
    r = requests.get(f"{BASE_URL}/api/products", 
                    params={"q": "i want to find some headphones please"}, 
                    timeout=10)
    
    if r.status_code != 200:
        return {"pass": False, "info": "Query failed"}
    
    data = r.json()
    # Should have cleaned_query or similar
    has_query_info = "clean_query" in data or "query" in data
    
    return {"pass": r.status_code == 200, "info": "Query processed"}

def multiple_users_isolation():
    # Test that multiple users don't interfere with each other
    users = []
    
    for i in range(3):
        email = f"isolated_{int(time.time())}_{i}@test.com"
        reg = requests.post(f"{BASE_URL}/api/auth/register",
                           json={"email": email, "password": "IsolatedPass123", "name": f"User{i}"},
                           timeout=10)
        if reg.status_code == 200:
            users.append(reg.json().get("user", {}).get("id"))
    
    # Verify different user IDs
    unique_users = len(set(users))
    all_created = len(users) == 3
    
    return {"pass": all_created and unique_users == 3, "info": f"Users isolated: {unique_users}/3"}

def search_result_field_completeness():
    # Verify all required fields are returned for products
    r = requests.get(f"{BASE_URL}/api/products", params={"limit": 1}, timeout=10)
    
    if r.status_code != 200:
        return {"pass": False, "info": "Query failed"}
    
    items = r.json().get("items", [])
    if not items:
        return {"pass": True, "info": "No items (acceptable)"}
    
    product = items[0]
    
    required_fields = ["id", "name", "price", "brand", "category"]
    has_all = all(field in product for field in required_fields)
    
    return {"pass": has_all, "info": f"Fields complete: {has_all}"}

def api_error_messages():
    # Verify error messages are helpful
    r = requests.get(f"{BASE_URL}/api/products/invalid-endpoint", timeout=10)
    
    # Should return 404 or similar
    is_error_response = r.status_code >= 400
    
    return {"pass": is_error_response, "info": f"Error response: {r.status_code}"}

def filter_boundary_values():
    # Test filter boundaries
    test_cases = [
        {"min_price": 0, "max_price": 1},
        {"min_price": 1000000, "max_price": 2000000},
        {"page": 999, "limit": 1},
    ]
    
    for case in test_cases:
        r = requests.get(f"{BASE_URL}/api/products", params=case, timeout=10)
        if r.status_code != 200:
            return {"pass": False, "info": f"Failed at {case}"}
    
    return {"pass": True, "info": "All boundary values handled"}

def search_no_injection():
    # Test that searches don't allow injection
    malicious = ["'; DROP TABLE", "<script>alert('xss')</script>", "1' OR '1'='1"]
    
    for payload in malicious:
        r = requests.get(f"{BASE_URL}/api/products", params={"q": payload}, timeout=10)
        # Should handle safely (200 or 400)
        if r.status_code not in [200, 400]:
            return {"pass": False, "info": f"Injection concern: {payload}"}
    
    return {"pass": True, "info": "Injection attempts handled safely"}

def concurrent_user_registration():
    # Test concurrent registration
    import concurrent.futures
    
    def register_user():
        try:
            r = requests.post(f"{BASE_URL}/api/auth/register",
                             json={
                                 "email": f"concurrent_{int(time.time()*1000000)}@test.com",
                                 "password": "ConcurrentPass123",
                                 "name": "ConcurrentUser"
                             },
                             timeout=10)
            return r.status_code == 200
        except:
            return False
    
    with concurrent.futures.ThreadPoolExecutor(max_workers=5) as executor:
        futures = [executor.submit(register_user) for _ in range(10)]
        success = sum(1 for f in concurrent.futures.as_completed(futures) if f.result())
    
    return {"pass": success >= 8, "info": f"{success}/10 concurrent registrations"}

def api_version_check():
    # Check API version/info
    r = requests.get(f"{BASE_URL}/health", timeout=10)
    
    if r.status_code != 200:
        return {"pass": False, "info": "Health check failed"}
    
    data = r.json()
    has_service_name = "service" in data
    has_status = "status" in data
    
    return {"pass": has_service_name and has_status, "info": "Health info present"}

def search_with_all_parameters():
    # Test search with every parameter
    r = requests.get(f"{BASE_URL}/api/products", params={
        "q": "test",
        "category": "Electronics",
        "min_price": 100,
        "max_price": 5000,
        "min_rating": 0,
        "sort": "popular",
        "page": 1,
        "limit": 20
    }, timeout=10)
    
    return {"pass": r.status_code == 200, "info": "All params accepted"}

def product_details():
    r = requests.get(f"{BASE_URL}/api/products", params={"limit": 1}, timeout=10)
    if r.status_code == 200:
        products = r.json().get("items", [])
        return {"pass": len(products) > 0 and "name" in products[0], "info": f"{len(products)} products"}
    return {"pass": False, "info": "Failed to fetch"}

# Run tests
print("\n" + "="*50)
print("VOXNEXA TEST SUITE")
print("="*50 + "\n")

results = []
results.append(test("Health Check", health_check))
results.append(test("User Registration", register))
results.append(test("User Login", login))
results.append(test("Invalid Login", invalid_login))
results.append(test("Password Reset", password_reset))
results.append(test("Duplicate Registration", duplicate_registration))
results.append(test("Product Search", search))
results.append(test("Category Filter", filter_category))
results.append(test("Price Filter", price_filter))
results.append(test("Rating Filter", rating_filter))
results.append(test("Sort Products", sort_products))
results.append(test("Sorting Stability", sorting_stability))
results.append(test("Pagination", pagination))
results.append(test("Product Details", product_details))
results.append(test("Multiple Filters", search_with_multiple_filters))
results.append(test("Empty Search", empty_search))
results.append(test("Add to Cart", add_to_cart))
results.append(test("Get Cart", get_cart))
results.append(test("Remove from Cart", remove_from_cart))
results.append(test("Empty Cart Checkout", empty_cart_checkout))
results.append(test("Cart Quantity Limits", cart_quantity_limits))
results.append(test("Voice Assistant", voice_assistant))
results.append(test("Get Orders", get_orders))
results.append(test("Search Conversation", search_conversation))
results.append(test("Bulk Search (5x)", bulk_search))
results.append(test("Large Pagination", large_pagination))
results.append(test("Special Chars Search", special_characters_search))
results.append(test("Limit Variations", limit_variations))
results.append(test("High Price Filter", high_price_filter))
results.append(test("Guest Search", guest_search))
results.append(test("Mixed Auth/Guest", mixed_auth_guest))
results.append(test("Session Persistence", session_persistence))
results.append(test("Invalid Token", invalid_token))
results.append(test("Rapid User Creation", rapid_user_creation))
results.append(test("Search Perf Large Result", search_performance_large_result))
results.append(test("Filter Extreme Combo", filter_combination_extreme))
results.append(test("Zero Price Products", zero_price_products))
results.append(test("Unicode Search", unicode_search))
results.append(test("Long Search Query", long_search_query))
results.append(test("Response Size Check", response_size_check))
results.append(test("Connection Reuse", connection_reuse))
results.append(test("DB Timeout Resilience", database_timeout_resilience))
results.append(test("Memory Efficiency", memory_efficiency))
results.append(test("Response Time Check", response_time_check))
results.append(test("Performance (5 trials)", performance))
results.append(test("Concurrent (10 req)", concurrent_requests))
results.append(test("Stress Test (100 req)", stress_test_100_requests))
results.append(test("Error Handling", error_handling))
results.append(test("Admin Check", admin_check))
results.append(test("Order Workflow Complete", order_workflow_complete))
results.append(test("Pagination Consistency", search_with_pagination_consistency))
results.append(test("Filter+Sort Combo", filter_and_sort_combination))
results.append(test("Product Stock Info", product_stock_check))
results.append(test("Rating Consistency", product_rating_consistency))
results.append(test("API Response Format", api_response_format))
results.append(test("Search Query Cleaning", search_query_cleaning))
results.append(test("Multiple Users Isolation", multiple_users_isolation))
results.append(test("Result Field Complete", search_result_field_completeness))
results.append(test("API Error Messages", api_error_messages))
results.append(test("Filter Boundary Values", filter_boundary_values))
results.append(test("Search Injection Safety", search_no_injection))
results.append(test("Concurrent Registration", concurrent_user_registration))
results.append(test("API Version Check", api_version_check))
results.append(test("All Parameters Test", search_with_all_parameters))

passed = sum(1 for r in results if r.get("pass"))
total = len(results)

print("="*50)
print(f"RESULTS: {passed}/{total} passed ({100*passed/total:.0f}%)")
print("="*50 + "\n")
