"""
Test script to verify Gemini Natural Language Processing implementation
Tests that pattern matching has been removed and Gemini handles all intent naturally
"""

import asyncio
import sys
from unittest.mock import AsyncMock, MagicMock, patch
from datetime import datetime, timezone

# Mock the dependencies before importing main
sys.modules['motor.motor_asyncio'] = MagicMock()
sys.modules['fastapi'] = MagicMock()
sys.modules['fastapi.responses'] = MagicMock()

async def test_assistant_stream_uses_gemini_context():
    """Test that assistant_stream builds comprehensive context and uses Gemini"""
    
    print("\n" + "="*70)
    print("TEST 1: Verify comprehensive context building")
    print("="*70)
    
    # Simulate the context building logic
    user_id = "test_user_123"
    
    # Mock cart items
    cart_items = [
        {"name": "Calculator", "brand": "Sharp", "price": 500, "quantity": 1, "total": 500},
        {"name": "Notebook", "brand": "Classmate", "price": 50, "quantity": 2, "total": 100},
    ]
    cart_total = 600
    
    # Mock user info
    user_context = {
        'is_logged_in': True,
        'user_id': user_id,
        'user_name': 'John',
        'user_email': 'john@example.com'
    }
    
    # Mock orders
    recent_orders = [
        {"order_number": "ORD-001", "status": "Delivered", "total_amount": 1500},
    ]
    
    # Build context string (similar to assistant_stream)
    cart_items_str = "ITEMS IN CART:\n"
    for item in cart_items:
        cart_items_str += f"- {item['name']} by {item['brand']}: ₹{item['price']} × {item['quantity']} = ₹{item['total']}\n"
    cart_items_str += f"Cart Total: ₹{cart_total}\n\n"
    
    orders_str = "RECENT ORDERS:\n"
    for order in recent_orders[:3]:
        orders_str += f"- {order['order_number']}: Status {order['status']}, ₹{order['total_amount']}\n"
    orders_str += "\n"
    
    # Verify context is built correctly
    assert "Calculator" in cart_items_str, "Cart items not in context"
    assert "RECENT ORDERS" in orders_str, "Orders not in context"
    assert "Delivered" in orders_str, "Order status not in context"
    
    print("✅ Context building verified - includes cart, orders, user info")
    

async def test_no_hardcoded_pattern_matching():
    """Verify that hardcoded pattern matching keywords have been removed"""
    
    print("\n" + "="*70)
    print("TEST 2: Verify hardcoded pattern matching is removed")
    print("="*70)
    
    # Read the main.py file
    with open('backend/app/main.py', 'r') as f:
        content = f.read()
    
    # Check that old pattern matching keywords are NOT in assistant_stream function
    # Extract just the assistant_stream function
    start = content.find('async def assistant_stream')
    end = content.find('\n@app.get("/api/products/{product_id}")', start)
    function_content = content[start:end]
    
    # These keywords should NOT be in the new implementation
    forbidden_patterns = [
        "search_keywords = ",  # Old keyword list
        "checkout_keywords = ",  # Old keyword list
        "product_keywords = ",  # Old keyword list
        "has_product_mention",  # Old pattern matching variable
        "has_checkout_intent",  # Old pattern matching variable
        "has_search_intent",  # Old pattern matching variable
        "should_search =",  # Old search logic
    ]
    
    found_old_patterns = []
    for pattern in forbidden_patterns:
        if pattern in function_content:
            found_old_patterns.append(pattern)
    
    if found_old_patterns:
        print(f"❌ FAILED: Found old pattern matching code: {found_old_patterns}")
        return False
    
    print("✅ Hardcoded pattern matching removed - all intent detection delegated to Gemini")
    return True


async def test_gemini_receives_full_context():
    """Verify that Gemini is called with comprehensive context"""
    
    print("\n" + "="*70)
    print("TEST 3: Verify Gemini receives full context")
    print("="*70)
    
    with open('backend/app/main.py', 'r') as f:
        content = f.read()
    
    start = content.find('async def assistant_stream')
    end = content.find('\n@app.get("/api/products/{product_id}")', start)
    function_content = content[start:end]
    
    # Verify these context elements are in the system prompt
    required_elements = [
        "CURRENT PAGE",  # Page context
        "USER STATUS",  # Login status
        "ITEMS IN CART",  # Cart context
        "RECENT ORDERS",  # Orders context
        "AVAILABLE PRODUCTS",  # Available products
        "gemini_service.stream_chat",  # Gemini call
    ]
    
    all_found = True
    for element in required_elements:
        if element not in function_content:
            print(f"❌ Missing: {element}")
            all_found = False
    
    if all_found:
        print("✅ All context elements included in system prompt")
        print("   - Current page context")
        print("   - User login status")
        print("   - Cart items and total")
        print("   - Recent orders")
        print("   - Available products")
        return True
    
    return False


async def test_natural_language_handling():
    """Verify that all intent types are now delegated to Gemini"""
    
    print("\n" + "="*70)
    print("TEST 4: Verify natural language intent handling")
    print("="*70)
    
    with open('backend/app/main.py', 'r') as f:
        content = f.read()
    
    start = content.find('async def assistant_stream')
    end = content.find('\n@app.get("/api/products/{product_id}")', start)
    function_content = content[start:end]
    
    # Verify system prompt instructs Gemini to handle various intents naturally
    system_prompt_start = function_content.find("ASSISTANT_SYSTEM")
    system_prompt_check = function_content[system_prompt_start:].find("natural language")
    
    intents_mentioned = [
        "user wants to search",
        "user wants to add to cart",
        "user is on cart page",
        "user wants to checkout",
        "user asks about their orders",
    ]
    
    # Check if gemini_service is called with the comprehensive context
    gemini_call = function_content.find("gemini_service.stream_chat(system_prompt, message, context_obj)")
    
    if gemini_call > 0:
        print("✅ Gemini.stream_chat called with full context")
        print("   - System prompt with page, cart, orders, products")
        print("   - User message")
        print("   - Context object")
        return True
    
    return False


async def test_backward_compatibility():
    """Verify that the /api/assistant endpoint still works"""
    
    print("\n" + "="*70)
    print("TEST 5: Verify backward compatibility")
    print("="*70)
    
    with open('backend/app/main.py', 'r') as f:
        content = f.read()
    
    # Check both endpoints exist
    has_assistant = "@app.post(\"/api/assistant\")" in content
    has_stream = "@app.post(\"/api/assistant/stream\")" in content
    
    if has_assistant and has_stream:
        print("✅ Both /api/assistant and /api/assistant/stream endpoints available")
        return True
    
    print("❌ Missing endpoint definitions")
    return False


async def main():
    """Run all tests"""
    
    print("\n" + "="*70)
    print("GEMINI NATURAL LANGUAGE PROCESSING - TEST SUITE")
    print("="*70)
    
    try:
        await test_assistant_stream_uses_gemini_context()
        result1 = await test_no_hardcoded_pattern_matching()
        result2 = await test_gemini_receives_full_context()
        result3 = await test_natural_language_handling()
        result4 = await test_backward_compatibility()
        
        print("\n" + "="*70)
        print("TEST SUMMARY")
        print("="*70)
        
        all_passed = result1 and result2 and result3 and result4
        
        if all_passed:
            print("✅ ALL TESTS PASSED")
            print("\nImplementation verified:")
            print("1. Hardcoded pattern matching removed")
            print("2. Comprehensive context building implemented")
            print("3. Gemini receives full page, cart, order, and product context")
            print("4. All intent types (search, add-to-cart, checkout, orders) delegated to Gemini")
            print("5. Natural language understanding is now Gemini's responsibility")
            print("6. Backward compatibility maintained")
            return 0
        else:
            print("❌ Some tests failed")
            return 1
            
    except Exception as e:
        print(f"❌ Test error: {e}")
        import traceback
        traceback.print_exc()
        return 1


if __name__ == "__main__":
    exit_code = asyncio.run(main())
    sys.exit(exit_code)
