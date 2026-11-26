"""
Seed database with test products that have stock > 0
"""
import asyncio
import sys
from pathlib import Path
from datetime import datetime, timezone
from uuid import uuid4

sys.path.insert(0, str(Path(__file__).resolve().parents[0]))

from app.db import collection


async def seed_test_products():
    """Create test products with stock > 0"""
    products = collection("products")
    
    # Test data - walking sticks, books, electronics, etc.
    test_products = [
        {
            "id": str(uuid4()),
            "name": "Wooden Walking Stick",
            "brand": "NatureWalk",
            "category": "Sports & Outdoors",
            "price": 1299,
            "description": "Premium wooden walking stick with ergonomic grip. Lightweight and durable for daily use.",
            "image": "/uploads/walking-stick-1.jpg",
            "stock": 15,
            "rating": 4.5,
            "reviews": 42,
            "specs": ["Length: 90cm", "Material: Ash Wood", "Weight: 380g", "Grip: Cork"],
            "created_at": datetime.now(timezone.utc)
        },
        {
            "id": str(uuid4()),
            "name": "Folding Travel Walking Stick",
            "brand": "TravelGear",
            "category": "Sports & Outdoors",
            "price": 2499,
            "description": "Portable folding walking stick perfect for travelers. Folds to compact size with carrying case.",
            "image": "/uploads/walking-stick-2.jpg",
            "stock": 8,
            "rating": 4.2,
            "reviews": 28,
            "specs": ["Folds to 30cm", "Material: Aluminum", "Weight: 220g", "Max load: 100kg"],
            "created_at": datetime.now(timezone.utc)
        },
        {
            "id": str(uuid4()),
            "name": "Adjustable Aluminum Walking Stick",
            "brand": "MediCare",
            "category": "Sports & Outdoors",
            "price": 899,
            "description": "Height-adjustable aluminum walking stick for comfort and support. Medical grade quality.",
            "image": "/uploads/walking-stick-3.jpg",
            "stock": 25,
            "rating": 4.7,
            "reviews": 68,
            "specs": ["Adjustable: 65-85cm", "Material: Aluminum Alloy", "Weight: 290g", "Anti-slip base"],
            "created_at": datetime.now(timezone.utc)
        },
        {
            "id": str(uuid4()),
            "name": "Python Programming Book",
            "brand": "TechPress",
            "category": "Books",
            "price": 599,
            "description": "Complete guide to Python programming for beginners and experts.",
            "image": "/uploads/python-book.jpg",
            "stock": 50,
            "rating": 4.6,
            "reviews": 125,
            "specs": ["Pages: 850", "Author: Mark Stevens", "Edition: 3rd", "Paperback"],
            "created_at": datetime.now(timezone.utc)
        },
        {
            "id": str(uuid4()),
            "name": "Wireless Bluetooth Headphones",
            "brand": "AudioPro",
            "category": "Electronics",
            "price": 3999,
            "description": "High-quality wireless headphones with noise cancellation and 20-hour battery life.",
            "image": "/uploads/headphones-1.jpg",
            "stock": 20,
            "rating": 4.4,
            "reviews": 156,
            "specs": ["Battery: 20 hours", "Bluetooth 5.0", "Active Noise Cancellation", "Weight: 250g"],
            "created_at": datetime.now(timezone.utc)
        },
        {
            "id": str(uuid4()),
            "name": "USB-C Fast Charging Cable",
            "brand": "PowerLink",
            "category": "Electronics",
            "price": 299,
            "description": "Durable USB-C cable with fast charging support up to 100W.",
            "image": "/uploads/cable-1.jpg",
            "stock": 100,
            "rating": 4.3,
            "reviews": 89,
            "specs": ["Length: 2m", "Max Power: 100W", "Connector: USB-C", "Nylon Braided"],
            "created_at": datetime.now(timezone.utc)
        },
        {
            "id": str(uuid4()),
            "name": "Portable Power Bank",
            "brand": "EnergyMax",
            "category": "Electronics",
            "price": 1599,
            "description": "Compact 20000mAh power bank with dual USB ports.",
            "image": "/uploads/powerbank.jpg",
            "stock": 35,
            "rating": 4.5,
            "reviews": 203,
            "specs": ["Capacity: 20000mAh", "Ports: 2x USB", "Input: USB-C", "LED Display"],
            "created_at": datetime.now(timezone.utc)
        },
        {
            "id": str(uuid4()),
            "name": "Cotton T-Shirt",
            "brand": "ComfortWear",
            "category": "Clothing",
            "price": 499,
            "description": "100% organic cotton comfortable t-shirt in various colors.",
            "image": "/uploads/tshirt-1.jpg",
            "stock": 60,
            "rating": 4.2,
            "reviews": 94,
            "specs": ["Material: 100% Cotton", "Sizes: XS-XXL", "Machine Washable", "Colors: 5 options"],
            "created_at": datetime.now(timezone.utc)
        }
    ]
    
    try:
        # Clear existing test products (optional - comment out to keep existing products)
        # await products.delete_many({})
        
        # Insert test products
        result = await products.insert_many(test_products)
        print(f"✅ Successfully seeded {len(result.inserted_ids)} test products!")
        print("\nProducts added:")
        for product in test_products:
            print(f"  - {product['name']} ({product['brand']}) - ₹{product['price']} - Stock: {product['stock']}")
        
    except Exception as e:
        print(f"❌ Error seeding products: {e}")


if __name__ == "__main__":
    asyncio.run(seed_test_products())
