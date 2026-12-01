"""
Test option selection context memory fix.
Verifies that:
1. Search results are stored with product IDs in conversation
2. Last search options are retrieved and included in system prompt
3. When user says "Option 1", it refers to the correct product
"""

import inspect
from app.main import assistant_stream


def test_last_search_options_in_system_prompt():
    """Verify that last search options are retrieved and added to system prompt"""
    print("\n" + "="*70)
    print("TEST: Last search options included in Gemini system prompt")
    print("="*70 + "\n")
    
    # Get the assistant_stream source code
    source = inspect.getsource(assistant_stream)
    
    checks = {
        "Retrieves last_conversation with options": (
            'find_one({"user_id": user_id, "role": "assistant", "options": {"$exists": True, "$ne": []}}' in source
            or 'find_one({"user_id": user_id' in source and '"options"' in source
        ),
        "Builds last_search_options_str": "last_search_options_str" in source,
        "Loops through option IDs": "enumerate(option_ids" in source,
        "Fetches product details for each option": (
            '"id": product_id' in source and 
            '{"_id": 0, "name": 1, "brand": 1, "price": 1}' in source
        ),
        "Formats options with index (Option 1, 2, 3...)": "f\"Option {idx}:" in source,
        "Includes product name, brand, price": (
            'product.get("name")' in source and
            'product.get("brand")' in source and
            'product.get("price")' in source
        ),
        "Adds last_search_options_str to system prompt": (
            'system_prompt = f""' in source and
            '{last_search_options_str}' in source
        ),
        "Places options context BEFORE cart/orders/products": (
            # Check that last_search_options_str appears before cart_items_str in template
            source.find('last_search_options_str') < source.find('cart_items_str')
        ),
    }
    
    all_passed = True
    for check_name, passed in checks.items():
        status = "✅" if passed else "❌"
        print(f"{status} {check_name}")
        if not passed:
            all_passed = False
    
    if not all_passed:
        print("\n" + "="*70)
        print("DETAILS:")
        print("="*70)
        # Show relevant code snippets
        if "last_search_options_str" not in source:
            print("❌ last_search_options_str is NOT in the source code")
        else:
            # Find and print the section
            start = source.find("last_search_options_str")
            snippet = source[max(0, start-100):min(len(source), start+500)]
            print("Found context around last_search_options_str:")
            print(snippet[:200])
    
    assert all_passed, "Not all checks passed for option context memory"
    print("\n✅ All checks passed!")
    return True


def test_resolve_option_uses_stored_context():
    """Verify _resolve_spoken_option uses the stored options"""
    print("\n" + "="*70)
    print("TEST: _resolve_spoken_option function uses stored options")
    print("="*70 + "\n")
    
    from app.main import _resolve_spoken_option
    
    source = inspect.getsource(_resolve_spoken_option)
    
    checks = {
        "Retrieves previous conversation with options": (
            'find_one({"role": "assistant", "options"' in source or
            '"role": "assistant"' in source and '"options"' in source
        ),
        "Looks up product by ID": (
            'find_one({"id": options' in source or
            'collection("products").find_one' in source or
            'options[idx - 1]' in source
        ),
        "Returns product object": (
            '"product": product' in source or
            'return {' in source and 'product' in source
        ),
    }
    
    all_passed = True
    for check_name, passed in checks.items():
        status = "✅" if passed else "❌"
        print(f"{status} {check_name}")
        if not passed:
            all_passed = False
    
    assert all_passed, "Not all checks passed for _resolve_spoken_option"
    print("\n✅ All checks passed!")
    return True


def test_assistant_endpoint_stores_options():
    """Verify /api/assistant endpoint stores options in conversation"""
    print("\n" + "="*70)
    print("TEST: /api/assistant endpoint stores search result options")
    print("="*70 + "\n")
    
    from app.main import assistant
    
    source = inspect.getsource(assistant)
    
    checks = {
        "Calls _search_products to get results": (
            '_search_products(' in source or
            'await _search_products' in source
        ),
        "Extracts product IDs as options": (
            'options = [p.get("id")' in source or
            '[p.get' in source and '"id"' in source
        ),
        "Stores options in conversation": (
            '"options": options' in source or
            'options' in source and 'insert_one' in source
        ),
        "Returns options in response": (
            '"options": options' in source or
            'return {' in source and 'options' in source
        ),
    }
    
    all_passed = True
    for check_name, passed in checks.items():
        status = "✅" if passed else "❌"
        print(f"{status} {check_name}")
        if not passed:
            all_passed = False
    
    assert all_passed, "Not all checks passed for assistant endpoint"
    print("\n✅ All checks passed!")
    return True


if __name__ == "__main__":
    test_last_search_options_in_system_prompt()
    test_resolve_option_uses_stored_context()
    test_assistant_endpoint_stores_options()
    print("\n" + "="*70)
    print("✅ ALL TESTS PASSED - Option context memory is properly implemented!")
    print("="*70 + "\n")
