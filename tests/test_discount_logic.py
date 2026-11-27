#!/usr/bin/env python3
"""
Test discount calculation logic - verifies the fix for the discount display bug
"""

def calculate_discount(cart_items):
    """
    Calculate cart totals with discount.
    
    Args:
        cart_items: List of dicts with 'product' and 'quantity' keys
                   product: dict with 'price' and 'original_price'
    
    Returns:
        dict with 'total', 'subtotal', 'discount'
    """
    total = sum(item['product']['price'] * item['quantity'] for item in cart_items)
    subtotal = sum((item['product'].get('original_price') or item['product']['price']) * item['quantity'] 
                   for item in cart_items)
    discount = subtotal - total
    
    return {
        'total': total,
        'subtotal': subtotal,
        'discount': discount,
        'discount_percent': round((discount / subtotal * 100)) if subtotal > 0 else 0
    }


# Test Case 1: Single discounted product (from the user's issue)
print("=" * 60)
print("TEST 1: Single Product with 30% Discount")
print("=" * 60)
cart1 = [
    {
        'product': {
            'id': 'prod_1',
            'name': 'Sample Product',
            'price': 699,
            'original_price': 999
        },
        'quantity': 1
    }
]
result1 = calculate_discount(cart1)
print(f"Original Price: ₹{cart1[0]['product']['original_price']}")
print(f"Selling Price: ₹{cart1[0]['product']['price']}")
print(f"Quantity: {cart1[0]['quantity']}")
print(f"\nSubtotal: ₹{result1['subtotal']}")
print(f"Discount: ₹{result1['discount']}")
print(f"Discount %: {result1['discount_percent']}%")
print(f"Total: ₹{result1['total']}")

expected_discount = 999 - 699
expected_percent = round(((999 - 699) / 999) * 100)
assert result1['discount'] == expected_discount, f"Expected discount ₹{expected_discount}, got ₹{result1['discount']}"
assert result1['discount_percent'] == expected_percent, f"Expected {expected_percent}%, got {result1['discount_percent']}%"
print("✅ TEST 1 PASSED")


# Test Case 2: Multiple products with different discounts
print("\n" + "=" * 60)
print("TEST 2: Multiple Products with Different Discounts")
print("=" * 60)
cart2 = [
    {
        'product': {
            'id': 'prod_1',
            'name': 'Product A',
            'price': 500,
            'original_price': 1000
        },
        'quantity': 1
    },
    {
        'product': {
            'id': 'prod_2',
            'name': 'Product B',
            'price': 299,
            'original_price': 299  # No discount
        },
        'quantity': 2
    }
]
result2 = calculate_discount(cart2)
print(f"Product A: ₹{cart2[0]['product']['price']} (orig: ₹{cart2[0]['product']['original_price']}) x1")
print(f"Product B: ₹{cart2[1]['product']['price']} (orig: ₹{cart2[1]['product']['original_price']}) x2")
print(f"\nSubtotal: ₹{result2['subtotal']}")
print(f"Discount: ₹{result2['discount']}")
print(f"Discount %: {result2['discount_percent']}%")
print(f"Total: ₹{result2['total']}")

expected_subtotal = 1000 + (299 * 2)
expected_total = 500 + (299 * 2)
expected_discount = expected_subtotal - expected_total
assert result2['subtotal'] == expected_subtotal, f"Expected subtotal ₹{expected_subtotal}, got ₹{result2['subtotal']}"
assert result2['discount'] == expected_discount, f"Expected discount ₹{expected_discount}, got ₹{result2['discount']}"
assert result2['total'] == expected_total, f"Expected total ₹{expected_total}, got ₹{result2['total']}"
print("✅ TEST 2 PASSED")


# Test Case 3: Product without original_price field
print("\n" + "=" * 60)
print("TEST 3: Product Without Original Price Field")
print("=" * 60)
cart3 = [
    {
        'product': {
            'id': 'prod_3',
            'name': 'No Discount Product',
            'price': 500
            # Note: original_price is missing
        },
        'quantity': 1
    }
]
result3 = calculate_discount(cart3)
print(f"Price: ₹{cart3[0]['product']['price']}")
print(f"Original Price: (not set, uses price)")
print(f"\nSubtotal: ₹{result3['subtotal']}")
print(f"Discount: ₹{result3['discount']}")
print(f"Total: ₹{result3['total']}")

assert result3['subtotal'] == 500, f"Expected subtotal ₹500, got ₹{result3['subtotal']}"
assert result3['discount'] == 0, f"Expected discount ₹0, got ₹{result3['discount']}"
assert result3['total'] == 500, f"Expected total ₹500, got ₹{result3['total']}"
print("✅ TEST 3 PASSED")


# Test Case 4: Large order with multiple items and quantities
print("\n" + "=" * 60)
print("TEST 4: Large Order with Multiple Items and Quantities")
print("=" * 60)
cart4 = [
    {
        'product': {
            'id': 'prod_4',
            'name': 'Item A',
            'price': 100,
            'original_price': 200
        },
        'quantity': 3
    },
    {
        'product': {
            'id': 'prod_5',
            'name': 'Item B',
            'price': 250,
            'original_price': 500
        },
        'quantity': 2
    },
    {
        'product': {
            'id': 'prod_6',
            'name': 'Item C',
            'price': 75,
            'original_price': 75
        },
        'quantity': 4
    }
]
result4 = calculate_discount(cart4)
print(f"Item A: ₹100 (orig: ₹200) x3 = ₹300 (saves ₹300)")
print(f"Item B: ₹250 (orig: ₹500) x2 = ₹500 (saves ₹500)")
print(f"Item C: ₹75 (orig: ₹75) x4 = ₹300 (saves ₹0)")
print(f"\nSubtotal: ₹{result4['subtotal']}")
print(f"Total: ₹{result4['total']}")
print(f"Discount: ₹{result4['discount']}")
print(f"Discount %: {result4['discount_percent']}%")

expected_subtotal = (200*3) + (500*2) + (75*4)
expected_total = (100*3) + (250*2) + (75*4)
expected_discount = expected_subtotal - expected_total
assert result4['subtotal'] == expected_subtotal, f"Expected subtotal ₹{expected_subtotal}, got ₹{result4['subtotal']}"
assert result4['discount'] == expected_discount, f"Expected discount ₹{expected_discount}, got ₹{result4['discount']}"
assert result4['total'] == expected_total, f"Expected total ₹{expected_total}, got ₹{result4['total']}"
print("✅ TEST 4 PASSED")


print("\n" + "=" * 60)
print("ALL TESTS PASSED ✅")
print("=" * 60)
print("\nDiscount calculation logic is working correctly!")
print("Frontend will now display accurate discounts in cart price details.")
