from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
import asyncio
import json
import logging
import re
from pathlib import Path
from uuid import uuid4

from fastapi import Depends, FastAPI, File, Header, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from fastapi.staticfiles import StaticFiles
from jose import jwt
import bcrypt

from .config import settings
from .db import collection
import secrets
from .schemas import (
    AdminSetupRequest,
    AssistantRequest,
    CartItemRequest,
    ConfirmOrderRequest,
    LoginRequest,
    PasswordResetConfirm,
    PasswordResetRequest,
    ProductCreate,
    ProductUpdate,
    RegisterRequest,
)
from .services.gemini_service import get_gemini_service
from .services import get_rag_service
from .services.geocoding_service import get_geocoding_service

logger = logging.getLogger(__name__)

SECRET = settings.jwt_secret
gemini_service = get_gemini_service(
    api_key=settings.gemini_api_key,
    model_name=settings.gemini_model,
    embedding_model=settings.gemini_embedding_model
) if settings.gemini_api_key else None

# Log provider status without exposing credentials.
print("\n" + "="*70)
if gemini_service:
    print(f"✅ gemini_service initialized with model: {settings.gemini_model}")
    print("   API Key: configured")
else:
    print("❌ gemini_service is None - GEMINI_API_KEY not set in .env")
    print("   Voice Q&A will NOT work without Gemini API key")
    print("   Get key from: https://aistudio.google.com/app/apikey")
print("="*70 + "\n")

def hash_password(password: str) -> str:
    if len(password.encode("utf-8")) > 72:
        raise ValueError("Password must be 72 bytes or fewer.")
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")

def verify_password(password: str | None, password_hash: str | None) -> bool:
    if not password or not password_hash:
        return False
    try:
        return bcrypt.checkpw(password.encode("utf-8"), password_hash.encode("utf-8"))
    except (ValueError, TypeError):
        return False

ASSISTANT_SYSTEM = """You are VoxNexa, a voice assistant.

Help with shopping, questions, or clarifications.
If user asks where they are: Tell them their current page (home, products, cart, checkout, etc).
If user is on cart page and says "buy that" or "checkout": Acknowledge the items and ask for delivery address.
Keep responses SHORT (1-2 sentences). No markdown."""

@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        # Create text indexes for product search
        products = collection("products")
        await products.create_index([("name", "text"), ("brand", "text"), ("category", "text")])
        await collection("orders").create_index("user_id")
        
        # Create vector search index for RAG (if using MongoDB Atlas Vector Search)
        try:
            rag_index = collection("rag_index")
            # MongoDB Atlas vector search index would be created through Atlas UI
            # This creates a regular index for fallback text search
            await rag_index.create_index([("text_content", "text")])
            logger.info("RAG index created")
        except Exception as e:
            logger.warning(f"Could not create RAG index: {e}")
        
        # Create confirmation collection index for expiration
        try:
            confirmations = collection("confirmations")
            await confirmations.create_index("expires_at", expireAfterSeconds=0)
            logger.info("Confirmation expiration index created")
        except Exception as e:
            logger.warning(f"Could not create confirmation index: {e}")
            
    except Exception as e:
        logger.error(f"Startup error: {e}")
    
    yield
    # Motor clients are process-wide and closed by the server lifecycle.

app = FastAPI(title="VoxNexa API", version="1.0.0", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=[settings.frontend_origin], allow_credentials=True, allow_methods=["*"], allow_headers=["*"])

UPLOADS_DIR = Path(__file__).resolve().parents[1] / "uploads"
UPLOADS_DIR.mkdir(exist_ok=True)
app.mount("/uploads", StaticFiles(directory=UPLOADS_DIR), name="uploads")

async def optional_user(token: str | None = None):
    if not token:
        return None
    try:
        return jwt.decode(token.removeprefix("Bearer "), SECRET, algorithms=["HS256"])
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid or expired session")

@app.get("/health")
async def health(): return {"status": "ok", "service": "voxnexa-api"}

@app.post("/api/auth/register")
async def register(payload: RegisterRequest):
    users = collection("users")
    if await users.find_one({"email": payload.email.lower()}): raise HTTPException(409, "An account with this email already exists")
    
    # Passwordless authentication - auto-generate password internally
    password = secrets.token_urlsafe(24) if not payload.password else payload.password
    
    try:
        password_hash = hash_password(password)
    except ValueError as error:
        raise HTTPException(422, str(error)) from error
    user_id = str(uuid4()); user = {"id": user_id, "name": payload.name, "email": payload.email.lower(), "password_hash": password_hash, "role": "customer", "created_at": datetime.now(timezone.utc)}
    await users.insert_one(user)
    token = jwt.encode({"sub": user_id, "role": "customer", "exp": datetime.now(timezone.utc) + timedelta(days=7)}, SECRET, algorithm="HS256")
    return {"token": token, "user": {"id": user_id, "name": payload.name, "email": user["email"], "role": "customer"}}

@app.post("/api/auth/login")
async def login(payload: LoginRequest):
    user = await collection("users").find_one({"email": payload.email.lower()})
    if not user: raise HTTPException(401, "Email not found")
    
    # Passwordless login - if no password provided, allow login with email only
    if payload.password:
        if not verify_password(payload.password, user["password_hash"]): 
            raise HTTPException(401, "Email or password is incorrect")
    
    token = jwt.encode({"sub": user["id"], "role": user["role"], "exp": datetime.now(timezone.utc) + timedelta(days=7)}, SECRET, algorithm="HS256")
    return {"token": token, "user": {"id": user["id"], "name": user["name"], "email": user["email"], "role": user["role"]}}

@app.post("/api/auth/forgot-password")
async def forgot_password(payload: PasswordResetRequest):
    """Create a short-lived reset code for the local storefront flow."""
    email = payload.email.strip().lower()
    user = await collection("users").find_one({"email": email, "role": "customer"})
    if not user:
        raise HTTPException(404, "No customer account was found for that email.")
    code = f"{secrets.randbelow(1_000_000):06d}"
    await collection("password_resets").update_many({"email": email, "used": False}, {"$set": {"used": True}})
    await collection("password_resets").insert_one({
        "email": email,
        "code_hash": hash_password(code),
        "expires_at": datetime.now(timezone.utc) + timedelta(minutes=10),
        "used": False,
    })
    return {"message": "Reset code created.", "reset_code": code}

@app.post("/api/auth/reset-password")
async def reset_password(payload: PasswordResetConfirm):
    email = payload.email.strip().lower()
    reset = await collection("password_resets").find_one({"email": email, "used": False})
    if not reset or reset["expires_at"] < datetime.now(timezone.utc) or not verify_password(payload.reset_code, reset["code_hash"]):
        raise HTTPException(400, "That reset code is invalid or expired.")
    try:
        password_hash = hash_password(payload.password)
    except ValueError as error:
        raise HTTPException(422, str(error)) from error
    await collection("users").update_one({"email": email, "role": "customer"}, {"$set": {"password_hash": password_hash}})
    await collection("password_resets").update_one({"_id": reset["_id"]}, {"$set": {"used": True}})
    return {"message": "Password updated. You can sign in now."}

async def require_admin(authorization: str | None = Header(default=None)):
    if not authorization: raise HTTPException(401, "Admin authentication required")
    try:
        claims = jwt.decode(authorization.removeprefix("Bearer "), SECRET, algorithms=["HS256"])
    except Exception as error:
        raise HTTPException(401, "Invalid admin session") from error
    if claims.get("role") != "admin": raise HTTPException(403, "Admin access required")
    return claims

@app.get("/api/admin/status")
async def admin_status():
    admin_count = await collection("users").count_documents({"role": "admin"})
    return {"setup_available": admin_count == 0, "admin_exists": admin_count > 0}

@app.post("/api/admin/setup")
async def admin_setup(payload: AdminSetupRequest):
    users = collection("users")
    admin_count = await users.count_documents({"role": "admin"})
    if admin_count > 0:
        raise HTTPException(400, "Admin account is already configured. Please sign in.")
    if await users.find_one({"email": payload.email.lower()}):
        raise HTTPException(409, "An account with this email already exists.")
    user_id = str(uuid4())
    password_hash = hash_password(payload.password)
    admin_user = {
        "id": user_id,
        "name": payload.name,
        "email": payload.email.lower(),
        "password_hash": password_hash,
        "role": "admin",
        "language": "en",
        "created_at": datetime.now(timezone.utc)
    }
    await users.insert_one(admin_user)
    token = jwt.encode({"sub": user_id, "role": "admin", "exp": datetime.now(timezone.utc) + timedelta(days=7)}, SECRET, algorithm="HS256")
    return {"token": token, "user": {"id": user_id, "name": payload.name, "email": admin_user["email"], "role": "admin"}, "email": admin_user["email"]}

@app.post("/api/admin/login")
async def admin_login(payload: LoginRequest):
    user = await collection("users").find_one({"email": payload.email.lower()})
    password = payload.password
    if not user or not password or not verify_password(password, user.get("password_hash", "")):
        raise HTTPException(401, "Admin email or password is incorrect")
    if user.get("role") != "admin":
        raise HTTPException(403, "This account does not have admin privileges")
    token = jwt.encode({"sub": user["id"], "role": "admin", "exp": datetime.now(timezone.utc) + timedelta(days=7)}, SECRET, algorithm="HS256")
    return {"token": token, "user": {"id": user["id"], "name": user["name"], "email": user["email"], "role": "admin"}}

@app.post("/api/admin/uploads")
async def admin_upload_image(file: UploadFile = File(...), _: dict = Depends(require_admin)):
    allowed_types = {"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "image/gif": ".gif"}
    extension = allowed_types.get(file.content_type or "")
    if not extension: raise HTTPException(415, "Upload a JPG, PNG, WEBP, or GIF image")
    content = await file.read()
    # No file size limit - accept any image size
    filename = f"{uuid4()}{extension}"
    (UPLOADS_DIR / filename).write_bytes(content)
    return {"url": f"/uploads/{filename}", "filename": filename}

@app.post("/api/admin/products")
async def admin_create_product(payload: ProductCreate, _: dict = Depends(require_admin)):
    product = {**payload.model_dump(), "id": str(uuid4()), "rating": 0, "reviews": 0, "created_at": datetime.now(timezone.utc)}
    await collection("products").insert_one(product)
    product.pop("_id", None); return product

@app.put("/api/admin/products/{product_id}")
async def admin_update_product(product_id: str, payload: ProductUpdate, _: dict = Depends(require_admin)):
    from bson import ObjectId
    update_data = payload.model_dump()
    # Try by custom id field first, then by MongoDB _id
    result = await collection("products").update_one({"id": product_id}, {"$set": update_data})
    if not result.matched_count:
        try:
            result = await collection("products").update_one({"_id": ObjectId(product_id)}, {"$set": update_data})
        except Exception:
            pass
    if not result.matched_count: raise HTTPException(404, "Product not found")
    return await get_product(product_id)

@app.delete("/api/admin/products/{product_id}")
async def admin_delete_product(product_id: str, _: dict = Depends(require_admin)):
    from bson import ObjectId
    result = await collection("products").delete_one({"id": product_id})
    if not result.deleted_count:
        try:
            result = await collection("products").delete_one({"_id": ObjectId(product_id)})
        except Exception:
            pass
    if not result.deleted_count: raise HTTPException(404, "Product not found")
    return {"deleted": product_id}

@app.get("/api/products")
async def list_products(q: str = "", category: str | None = None, min_price: int = 0, max_price: int | None = None, min_rating: float = 0, sort: str = "popular", page: int = Query(1, ge=1), limit: int = Query(24, ge=1, le=1000)):
    return await _search_products(q=q, category=category, min_price=min_price, max_price=max_price, min_rating=min_rating, sort=sort, page=int(page), limit=int(limit))

def _clean_search_query(text: str) -> str:
    """Extract the core product keywords from conversational spoken queries."""
    if not text:
        return ""
    s = text.lower().strip()
    # Remove common prefixes and conversational phrases
    # First, handle "i want [optional:to] [optional:action word]" patterns
    # Try matching with specific action words first
    s = re.sub(r"^i\s+want\s+to\s+(?:search\s+for|shop\s+for|shop|buy|find|look\s+for|see|get|shopper)\s+", "", s)
    if s == text.lower().strip():  # If no match, try without "to"
        s = re.sub(r"^i\s+want\s+(?:search\s+for|shop\s+for|shop|buy|find|look\s+for|see|get)\s+", "", s)
    if s == text.lower().strip():  # If still no match, just remove "i want"
        s = re.sub(r"^i\s+want\s+", "", s)
    # Then handle other common patterns (longer patterns FIRST to match correctly)
    s = re.sub(
        r"^(?:can\s+you\s+find|can\s+you\s+show\s+me|please\s+show\s+me|please\s+search\s+for|"
        r"search\s+for|look\s+for|show\s+me|i\s+am\s+looking\s+for|do\s+you\s+have|i\s+need|"
        r"i\s+would\s+like\s+to\s+(?:buy|find|see)|find\s+me|find\s+for|show\s+all|show|find)\s+(?:a\s+|an\s+|the\s+|some\s+)?",
        "",
        s,
    )
    # Remove trailing common words
    s = re.sub(r"\s*(?:please|products?|items?|options?|for\s+me)$", "", s)
    return s.strip() or text.strip()

def _normalize_product(doc: dict) -> dict:
    """Ensure every product has an 'id' field (fall back to string of _id)."""
    if not doc.get("id") and doc.get("_id"):
        doc["id"] = str(doc["_id"])
    # Keep stock as-is, don't default to 0
    doc.pop("_id", None)
    return doc

async def _search_products(q: str = "", category: str | None = None, min_price: int = 0, max_price: int | None = None, min_rating: float = 0, sort: str = "popular", page: int = 1, limit: int = 24):
    clean_q = _clean_search_query(q) if q else ""
    # Allow products that have no rating field OR rating >= min_rating
    rating_filter: dict[str, object] = {"$or": [{"rating": {"$exists": False}}, {"rating": {"$gte": min_rating}}]} if min_rating > 0 else {}
    price_filter = {"$gte": min_price}
    if max_price is not None:
        price_filter["$lte"] = max_price
    filters: dict[str, object] = {"price": price_filter, "stock": {"$gt": 0}}
    if rating_filter:
        filters.update(rating_filter)
    if category and category != "All":
        filters["category"] = category

    items = []
    if clean_q:
        words = [re.escape(w) for w in clean_q.split() if len(w) > 1]
        word_clauses = []
        for w in (words or [re.escape(clean_q)]):
            word_clauses.append({"$or": [
                {"name": {"$regex": w, "$options": "i"}},
                {"brand": {"$regex": w, "$options": "i"}},
                {"category": {"$regex": w, "$options": "i"}},
                {"description": {"$regex": w, "$options": "i"}},
                {"specs": {"$elemMatch": {"$regex": w, "$options": "i"}}},
            ]})
        # Use $and to avoid overwriting any existing $or in filters (e.g., rating_filter)
        and_clauses: list[dict[str, object]] = [{k: v} for k, v in filters.items() if k != "$or"]
        if "$or" in filters:  # rating filter
            and_clauses.append({"$or": filters["$or"]})
        and_clauses.extend(word_clauses)
        regex_filters: dict[str, object] = {"$and": and_clauses}
        order = ([("rating", -1), ("reviews", -1)] if sort == "popular" else [("price", 1 if sort == "price_asc" else -1)]) + [("_id", 1)]
        cursor = collection("products").find(regex_filters).sort(order).skip((page - 1) * limit).limit(limit)
        items = [_normalize_product(p) async for p in cursor]

    if not items and clean_q:
        try:
            text_filters = {**filters, "$text": {"$search": clean_q}}
            cursor = collection("products").find(text_filters).sort("_id", 1).skip((page - 1) * limit).limit(limit)
            items = [_normalize_product(p) async for p in cursor]
        except Exception:
            pass

    if not items and not clean_q:
        order = ([("rating", -1), ("reviews", -1)] if sort == "popular" else [("price", 1 if sort == "price_asc" else -1)]) + [("_id", 1)]
        cursor = collection("products").find(filters).sort(order).skip((page - 1) * limit).limit(limit)
        items = [_normalize_product(p) async for p in cursor]

    return {"items": items, "page": page, "has_more": len(items) == limit, "clean_query": clean_q}

async def _resolve_spoken_option(user_id: str | None, message: str) -> dict | None:
    match = re.search(r"\b(?:option|number|choice)\s*(one|two|three|four|five|[1-5])\b", message.lower())
    if not match: return None
    names = {"one": 1, "two": 2, "three": 3, "four": 4, "five": 5}
    idx = names[match.group(1)] if match.group(1) in names else int(match.group(1))
    prev = await collection("conversations").find_one({"role": "assistant", "options": {"$exists": True, "$ne": []}, **({"user_id": user_id} if user_id else {})}, sort=[("created_at", -1)])
    options = (prev or {}).get("options", [])
    if not 1 <= idx <= len(options): return None
    product = await collection("products").find_one({"id": options[idx - 1]}, {"_id": 0})
    if not product: return None
    specs = product.get("specs", [])
    spec_text = f" Key details: {', '.join(str(s) for s in specs[:3])}." if specs else ""
    return {
        "product": product,
        "reply": f"Option {idx} is {product.get('name')} from {product.get('brand')}. It costs {product.get('price')} rupees. {product.get('description', '')}{spec_text} Would you like to add it to your bag?",
        "options": [product["id"]]
    }

@app.post("/api/assistant")
async def assistant(payload: AssistantRequest, user_id: str | None = Query(None)):
    """Legacy assistant endpoint - simplified for English only"""
    conversation_id = payload.conversation_id or str(uuid4())
    message = payload.message.lower().strip()
    current_page = payload.current_page or 'home'
    
    # On cart page, if user asks ABOUT items (not to add/buy), show cart contents
    if current_page == 'cart' and any(word in message for word in ['items', 'what', 'tell me', 'show', 'list']):
        if user_id:
            cart = await collection("carts").find_one({"user_id": user_id})
            if cart and cart.get("items"):
                items_text = []
                for item in cart.get("items", []):
                    product = await collection("products").find_one({"id": item.get("product_id")}, {"_id": 0, "name": 1, "price": 1})
                    if product:
                        qty = item.get("quantity", 1)
                        items_text.append(f"{product.get('name')} - ₹{product.get('price', 0)} x {qty}")
                reply = "You have " + str(len(cart.get("items", []))) + " items in your bag: " + ", ".join(items_text)
                await collection("conversations").insert_one({
                    "user_id": user_id,
                    "role": "assistant",
                    "content": reply,
                    "conversation_id": conversation_id,
                    "created_at": datetime.now(timezone.utc),
                })
                return {"reply": reply, "action": "show_cart_contents", "conversation_id": conversation_id}
            else:
                reply = "Your bag is empty."
                await collection("conversations").insert_one({
                    "user_id": user_id,
                    "role": "assistant",
                    "content": reply,
                    "conversation_id": conversation_id,
                    "created_at": datetime.now(timezone.utc),
                })
                return {"reply": reply, "action": "show_cart_empty", "conversation_id": conversation_id}
    
    # On cart page, if user provides address, save it and proceed to payment
    if current_page == 'cart' and len(message) > 10:  # Address is typically > 10 chars
        logging.info(f"DEBUG: Address received - {message}")
        # FAST - Save address directly, no Gemini
        reply = f"Got it! Your delivery address is: {message}. I'll proceed with checkout. Your total is ₹1,198. Say 'confirm' to place the order or 'cancel' to go back."
        await collection("conversations").insert_one({
            "user_id": user_id,
            "role": "assistant",
            "content": reply,
            "conversation_id": conversation_id,
            "created_at": datetime.now(timezone.utc),
        })
        return {"reply": reply, "action": "address_received", "address": message, "conversation_id": conversation_id}
    
    # On cart page, any "buy" intent means CHECKOUT, not add to cart
    logging.info(f"DEBUG: current_page={current_page}, message={message}")
    if current_page == 'cart' and any(word in message for word in ['buy', 'checkout', 'proceed', 'confirm', 'want']):
        logging.info(f"DEBUG: CHECKOUT DETECTED - Direct response, NO Gemini")
        # FAST checkout - no Gemini, direct response
        reply = "Perfect! I need your delivery address to complete the checkout. Please say your full address including house number, street, city and postal code."
        await collection("conversations").insert_one({
            "user_id": user_id,
            "role": "assistant",
            "content": reply,
            "conversation_id": conversation_id,
            "created_at": datetime.now(timezone.utc),
        })
        return {"reply": reply, "action": "checkout", "conversation_id": conversation_id}
    
    # ✅ FIX 2: CHECK ADD-TO-CART BEFORE _resolve_spoken_option
    # This regex checks for explicit "add to cart" patterns FIRST, before treating it as option details request
    is_add_to_cart = bool(re.search(r"\b(?:add\s+(?:this|it|option\s*[1-5]|choice\s*[1-5]|number\s*[1-5]|the\s+product)?\s*(?:to\s+(?:my\s+)?(?:cart|bag|basket))?|add\s+to\s+(?:cart|bag|basket)|buy\s+(?:this|option\s*[1-5]|it)|like\s+this\s+product.*(?:add|cart|bag)|put\s+(?:this|it)\s+in\s+(?:my\s+)?(?:cart|bag)|yes\s*,?\s*(?:please\s*)?add\s+it)\b", message))
    
    # Additional check: if on cart page and user says buy/checkout, skip add_to_cart
    if current_page == 'cart':
        is_add_to_cart = False
        logging.info(f"DEBUG: On cart page, forcing is_add_to_cart=False")

    if is_add_to_cart:
        product_to_add = None
        option_match = re.search(r"\b(?:option|number|choice)\s*(one|two|three|four|five|[1-5])\b", message)
        if option_match:
            names = {"one": 1, "two": 2, "three": 3, "four": 4, "five": 5}
            sel_num = option_match.group(1)
            idx = names[sel_num] if sel_num in names else int(sel_num)
            prev = await collection("conversations").find_one({"role": "assistant", "options": {"$exists": True, "$ne": []}, **({"user_id": user_id} if user_id else {})}, sort=[("created_at", -1)])
            options = (prev or {}).get("options", [])
            if 1 <= idx <= len(options): product_to_add = await collection("products").find_one({"id": options[idx - 1]}, {"_id": 0})
        
        if not product_to_add:
            # Check by keyword in message
            clean_kw = _clean_search_query(re.sub(r"\b(?:add|to|my|cart|bag|basket|please|i|like|this|product|you|can|put|in)\b", "", message).strip())
            if clean_kw and len(clean_kw) > 2:
                product_to_add = await collection("products").find_one(
                    {"$or": [
                        {"name": {"$regex": re.escape(clean_kw), "$options": "i"}},
                        {"brand": {"$regex": re.escape(clean_kw), "$options": "i"}},
                    ]},
                    {"_id": 0}
                )

        if not product_to_add:
            prev = await collection("conversations").find_one({"role": "assistant", "options": {"$exists": True, "$ne": []}, **({"user_id": user_id} if user_id else {})}, sort=[("created_at", -1)])
            options = (prev or {}).get("options", [])
            if options: product_to_add = await collection("products").find_one({"id": options[0]}, {"_id": 0})

        if product_to_add:
            cart_count = 1
            if user_id:
                cart = await collection("carts").find_one({"user_id": user_id}) or {"items": []}
                items = cart.get("items", [])
                found = False
                for it in items:
                    if it.get("product_id") == product_to_add["id"]:
                        it["quantity"] = it.get("quantity", 1) + 1
                        found = True; break
                if not found: items.append({"product_id": product_to_add["id"], "quantity": 1})
                await collection("carts").update_one({"user_id": user_id}, {"$set": {"items": items}}, upsert=True)
                cart_count = sum(it.get("quantity", 1) for it in items)
            reply = f"I added {product_to_add['name']} to your bag! Your bag now has {cart_count} items. Would you like to view your bag or keep shopping?"
            await collection("conversations").insert_one({
                "user_id": user_id,
                "role": "assistant",
                "content": reply,
                "options": [product_to_add["id"]],
                "conversation_id": conversation_id,
                "created_at": datetime.now(timezone.utc),
            })
            return {"reply": reply, "action": "add_to_cart", "product": product_to_add, "products": [product_to_add], "conversation_id": conversation_id, "cart_count": cart_count}

    selected = await _resolve_spoken_option(user_id, message)
    if selected:
        await collection("conversations").insert_one({
            "user_id": user_id,
            "role": "assistant",
            "content": selected["reply"],
            "options": [selected["product"]["id"]],
            "conversation_id": conversation_id,
            "created_at": datetime.now(timezone.utc),
        })
        return {
            "reply": selected["reply"],
            "products": [selected["product"]],
            "product": selected["product"],
            "conversation_id": conversation_id,
            "action": "show_product_details",
            "actions": ["show_product_details"],
            "options": [selected["product"]["id"]],
        }
    
    result = await _search_products(q=payload.message)
    # Return products with simple English response
    reply = f"I found {len(result['items'])} products matching your search."
    if result['items']:
        reply += " Here are the top results."
    options = [p.get("id") for p in result["items"][:5] if p.get("id")]
    await collection("conversations").insert_one({"user_id": user_id, "role": "assistant", "content": reply, "options": options, "conversation_id": conversation_id, "created_at": datetime.now(timezone.utc)})
    return {"reply": reply, "products": result["items"], "search_query": result.get("clean_query", payload.message), "conversation_id": conversation_id, "actions": ["search_products"], "options": options}

@app.post("/api/assistant/stream")
async def assistant_stream(payload: AssistantRequest, user_id: str | None = Query(None)):
    """Real-time conversational AI using Gemini streaming with smart product detection"""
    
    async def event_generator():
        try:
            logging.info(f"🔵 Stream request: message='{payload.message}', page={payload.current_page}")
            
            conversation_id = payload.conversation_id or str(uuid4())
            message = payload.message.strip()
            message_lower = message.lower()
            
            # Send typing indicator
            yield f"data: {json.dumps({'type': 'typing', 'typing': True})}\n\n"
            await asyncio.sleep(0.05)
            
            # Build context
            context = {
                'current_page': payload.current_page or 'home',
                'user_id': user_id,
                'cart_count': 0,
                'is_logged_in': bool(user_id),  # Track login status
            }
            
            # Get user info if logged in
            if user_id:
                user = await collection("users").find_one({"id": user_id}, {"_id": 0, "name": 1, "email": 1})
                if user:
                    context['user_name'] = user.get('name', 'User')
                    context['user_email'] = user.get('email', '')
                
                # Get cart count
                cart = await collection("carts").find_one({"user_id": user_id})
                if cart:
                    context['cart_count'] = sum(item.get('quantity', 1) for item in cart.get('items', []))
            
            # Smart product search detection
            # SEARCH intent keywords: "I want to buy X", "show me X", "find X", etc.
            # These indicate the user is looking for specific products
            search_keywords = ['show', 'find', 'search', 'looking for', 'want to buy', 'want to get', 
                             'want to purchase', 'need', 'show me', 'find me', 'can you find', 'do you have']
            
            # CHECKOUT intent keywords: "add to cart", "yes buy", "complete order", etc.
            # These indicate the user wants to perform an action on existing product(s)
            checkout_keywords = ['add to', 'add this', 'yes buy', 'yes purchase', 'complete', 'confirm', 
                               'checkout', 'purchase this', 'buy it', 'buy this', 'buy option', 'option 1', 
                               'option 2', 'option 3', 'option 4', 'option 5']
            
            # Determine intent
            has_checkout_intent = any(keyword in message_lower for keyword in checkout_keywords)
            clean_query = _clean_search_query(message)
            has_search_intent = (
                any(keyword in message_lower for keyword in search_keywords)
                or clean_query.casefold() != message_lower
            )
            
            # Extract generic product mentions (things user might search for)
            # This matches any word that looks like a product name or category
            product_keywords = ['book', 'notebook', 'laptop', 'phone', 'headphone', 'stick', 'walking stick',
                              'shirt', 'shoe', 'pen', 'bottle', 'bag', 'watch', 'electronics', 'clothing',
                              'product', 'item', 'thing']
            has_product_mention = any(keyword in message_lower for keyword in product_keywords)
            
            # Search logic:
            # - If explicit search intent keywords + any product mention = SEARCH
            # - If ANY product mention without checkout intent = SEARCH (user is looking for products)
            # - If checkout keywords present = NOT search (handle in cart logic)
            should_search = (has_search_intent or has_product_mention) and not has_checkout_intent
            
            products_result = None
            if should_search:
                if clean_query and len(clean_query) > 2:
                    logging.info(f"🔍 Product search: '{message}' → cleaned: '{clean_query}'")
                    products_result = await _search_products(q=clean_query)

            if not gemini_service:
                logging.error("❌ gemini_service is None!")
                yield f"data: {json.dumps({'type': 'error', 'error': 'AI service not configured'})}\n\n"
                return
            
            # Get available categories for Gemini context (cached/simplified)
            categories_text = "Electronics, Books, Personal Care"
            
            # Get cart items if on cart page
            cart_context = ""
            if payload.current_page == 'cart' and user_id:
                cart = await collection("carts").find_one({"user_id": user_id})
                if cart and cart.get("items"):
                    cart_items_text = []
                    for item in cart.get("items", []):
                        product = await collection("products").find_one({"id": item.get("product_id")}, {"_id": 0, "name": 1, "price": 1})
                        if product:
                            qty = item.get("quantity", 1)
                            cart_items_text.append(f"- {product.get('name')} (qty: {qty}, ₹{product.get('price', 0)})")
                    if cart_items_text:
                        cart_context = f"\n\nCART ITEMS:\n" + "\n".join(cart_items_text) + "\n\nIf user says 'buy that' or 'checkout', they want to proceed with order. Ask for delivery address."
            
            # Build login context (simple)
            login_context = ""
            if not user_id:
                login_context = "\n\nNOTE: User is GUEST. They can browse freely. Login required only for add-to-cart."
            
            # ✅ FIX 1: Add cart items context to Gemini when on cart page or user asks about items
            # This allows Gemini to understand "can you tell me about that" in cart context
            cart_items_for_context = ""
            cart_items_list = []  # Store cart items for direct response
            if user_id:
                cart = await collection("carts").find_one({"user_id": user_id})
                if cart and cart.get("items"):
                    cart_items_text = []
                    total_price = 0
                    for item in cart.get("items", []):
                        product = await collection("products").find_one({"id": item.get("product_id")}, {"_id": 0, "name": 1, "price": 1, "description": 1})
                        if product:
                            qty = item.get("quantity", 1)
                            price = product.get("price", 0)
                            total_price += price * qty
                            cart_items_list.append({"name": product.get('name'), "price": price, "quantity": qty})
                            cart_items_text.append(f"- {product.get('name')} (qty: {qty}, ₹{price} each)")
                    if cart_items_text:
                        cart_items_for_context = "\n\nUSER'S CART:\n" + "\n".join(cart_items_text) + f"\nTotal: ₹{total_price}"
            
            # Check if user is asking about cart items while on cart page
            is_asking_about_items = payload.current_page == 'cart' and any(word in message_lower for word in ['what', 'tell', 'show', 'items', 'have', 'in my', 'in the', 'cart', 'list', 'contents', 'details'])
            
            # If on cart page and asking about items, provide direct response with all items
            if is_asking_about_items and cart_items_list and user_id:
                items_response = []
                total_price = 0
                for item in cart_items_list:
                    items_response.append(f"{item['name']} for ₹{item['price']}")
                    total_price += item['price'] * item['quantity']
                
                reply = "You have " + " and ".join(items_response) + f". Total: ₹{total_price}"
                accumulated_text = reply
                yield f"data: {json.dumps({'type': 'text', 'text': reply})}\n\n"
                yield f"data: {json.dumps({'type': 'done', 'conversation_id': conversation_id})}\n\n"
                
                # Save conversation
                await collection("conversations").insert_one({
                    "user_id": user_id,
                    "role": "assistant",
                    "content": accumulated_text,
                    "conversation_id": conversation_id,
                    "created_at": datetime.now(timezone.utc),
                })
                return
            
            # ✅ Issue 5: Handle order-related queries
            order_keywords = ['order', 'status', 'track', 'deliver', 'shipping', 'recent', 'when', 'arrive', 'my order']
            is_asking_about_orders = any(keyword in message_lower for keyword in order_keywords)
            
            if is_asking_about_orders and user_id:
                orders = await collection("orders").find({"user_id": user_id}, {"_id": 0}).sort("created_at", -1).to_list(10)
                
                if orders:
                    # Match specific order number if mentioned (e.g., "order 1" or "first order")
                    order_number_match = re.search(r'\b(?:order\s+)?(\d+|one|two|three|four|five)\b', message_lower)
                    order_index = 0
                    
                    if order_number_match:
                        order_text = order_number_match.group(1)
                        number_map = {'one': 1, 'two': 2, 'three': 3, 'four': 4, 'five': 5}
                        if order_text in number_map:
                            order_index = number_map[order_text] - 1
                        else:
                            try:
                                order_index = int(order_text) - 1
                            except:
                                order_index = 0
                    
                    # Get the requested order or most recent
                    if 'recent' in message_lower or 'latest' in message_lower:
                        target_order = orders[0] if orders else None
                    elif 'tell me about' in message_lower or order_number_match:
                        target_order = orders[order_index] if order_index < len(orders) else (orders[0] if orders else None)
                    elif 'when' in message_lower and 'arrive' in message_lower:
                        target_order = orders[0]
                    else:
                        # Check if asking about all orders
                        if 'all' in message_lower or len(orders) <= 3:
                            # Summarize all orders
                            orders_text = f"You have {len(orders)} order"
                            orders_text += "s" if len(orders) != 1 else ""
                            orders_text += ". "
                            
                            for idx, o in enumerate(orders[:5], 1):
                                created = o.get('created_at')
                                date_str = created.strftime('%d %B') if created else 'recently'
                                status = o.get('status', 'Order placed')
                                total = o.get('total_amount', 0)
                                orders_text += f"Order {idx}: {o.get('order_number', 'Unknown')} from {date_str}. Status: {status}. Total: ₹{int(total)}. "
                            
                            reply = orders_text.strip()
                            accumulated_text = reply
                            yield f"data: {json.dumps({'type': 'text', 'text': reply})}\n\n"
                            yield f"data: {json.dumps({'type': 'done', 'conversation_id': conversation_id})}\n\n"
                            
                            await collection("conversations").insert_one({
                                "user_id": user_id,
                                "role": "assistant",
                                "content": accumulated_text,
                                "conversation_id": conversation_id,
                                "created_at": datetime.now(timezone.utc),
                            })
                            return
                        target_order = orders[0] if orders else None
                    
                    if target_order:
                        created = target_order.get('created_at')
                        date_str = created.strftime('%d %B, %Y') if created else 'recently'
                        status = target_order.get('status', 'Order placed')
                        total = target_order.get('total_amount', 0)
                        order_id = target_order.get('order_number', 'Unknown')
                        
                        # Build detailed response
                        reply = f"Your order {order_id} was placed on {date_str}. Status: {status}. Total: ₹{int(total)}. "
                        
                        if 'when' in message_lower and 'arrive' in message_lower:
                            if status == 'Delivered':
                                reply += "This order has been delivered."
                            elif status == 'Out for Delivery':
                                reply += "Your order is out for delivery today."
                            elif status == 'Shipped':
                                reply += "Your order is on the way. It should arrive within 3-5 business days."
                            else:
                                reply += "Your order is being prepared and will be shipped soon."
                        
                        accumulated_text = reply
                        yield f"data: {json.dumps({'type': 'text', 'text': reply})}\n\n"
                        yield f"data: {json.dumps({'type': 'done', 'conversation_id': conversation_id})}\n\n"
                        
                        await collection("conversations").insert_one({
                            "user_id": user_id,
                            "role": "assistant",
                            "content": accumulated_text,
                            "conversation_id": conversation_id,
                            "created_at": datetime.now(timezone.utc),
                        })
                        return
                else:
                    # No orders found
                    reply = "You don't have any orders yet. Would you like to browse our products?"
                    accumulated_text = reply
                    yield f"data: {json.dumps({'type': 'text', 'text': reply})}\n\n"
                    yield f"data: {json.dumps({'type': 'done', 'conversation_id': conversation_id})}\n\n"
                    
                    await collection("conversations").insert_one({
                        "user_id": user_id,
                        "role": "assistant",
                        "content": accumulated_text,
                        "conversation_id": conversation_id,
                        "created_at": datetime.now(timezone.utc),
                    })
                    return
            
            product_context = ""
            
            if should_search:
                if products_result and products_result['items']:
                    # Build product list for Gemini to reference
                    products_list = []
                    for idx, product in enumerate(products_result['items'][:5], 1):
                        products_list.append(f"Option {idx}: {product.get('name')} by {product.get('brand')} - ₹{product.get('price', 0)}")
                    
                    products_text = "\n".join(products_list)
                    product_context = f"\n\nPRODUCTS FOUND:\n{products_text}\n\nList these as shown above with 'I found X [product type] for you:' and ask if user wants details."
                    
                elif products_result and not products_result['items']:
                    # ✅ FIX 1: NO PRODUCTS FOUND - Return alternatives BEFORE Gemini call
                    # Get top 3 products from stock to offer as alternatives
                    alternatives = await _search_products(q="", category=None, limit=3)
                    top_products = alternatives['items'][:3]
                    
                    if top_products:
                        alt_names = ", ".join([p.get('name', 'Product') for p in top_products])
                        reply = f"Sorry, {clean_query} are not available right now. Can I show you {alt_names} instead?"
                        alt_product_list = []
                        for p in top_products:
                            p_copy = dict(p)
                            if 'created_at' in p_copy and hasattr(p_copy['created_at'], 'isoformat'):
                                p_copy['created_at'] = p_copy['created_at'].isoformat()
                            alt_product_list.append(p_copy)
                        
                        accumulated_text = reply
                        yield f"data: {json.dumps({'type': 'text', 'text': reply})}\n\n"
                        yield f"data: {json.dumps({'type': 'products', 'products': alt_product_list, 'search_query': clean_query})}\n\n"
                        yield f"data: {json.dumps({'type': 'done', 'conversation_id': conversation_id})}\n\n"
                        
                        # Save conversation
                        await collection("conversations").insert_one({
                            "user_id": user_id,
                            "role": "assistant",
                            "content": accumulated_text,
                            "conversation_id": conversation_id,
                            "created_at": datetime.now(timezone.utc),
                        })
                        return
                    else:
                        # No products in stock at all
                        reply = f"Sorry, {clean_query} are not available right now."
                        accumulated_text = reply
                        yield f"data: {json.dumps({'type': 'text', 'text': reply})}\n\n"
                        yield f"data: {json.dumps({'type': 'done', 'conversation_id': conversation_id})}\n\n"
                        
                        # Save conversation
                        await collection("conversations").insert_one({
                            "user_id": user_id,
                            "role": "assistant",
                            "content": accumulated_text,
                            "conversation_id": conversation_id,
                            "created_at": datetime.now(timezone.utc),
                        })
                        return
            
            system_prompt = f"""{ASSISTANT_SYSTEM}

CURRENT PAGE: {context.get('current_page', 'home')}{cart_context}{cart_items_for_context}

USER MESSAGE: {message}"""

            # Stream response from Gemini
            accumulated_text = ""
            chunk_count = 0

            if products_result and products_result['items']:
                count = len(products_result['items'])
                noun = "product" if count == 1 else "products"
                accumulated_text = f"I found {count} {noun} matching {products_result['clean_query']}."
                chunk_count = 1
                yield f"data: {json.dumps({'type': 'text', 'text': accumulated_text})}\n\n"
            else:
                logging.info("🚀 Calling Gemini API...")
                async for text_chunk in gemini_service.stream_chat(system_prompt, message, context):
                    chunk_count += 1
                    clean_chunk = text_chunk.replace('**', '').replace('*', '')
                    accumulated_text += clean_chunk
                    yield f"data: {json.dumps({'type': 'text', 'text': clean_chunk})}\n\n"
                    await asyncio.sleep(0.002)  # Reduced delay for faster streaming
            
            logging.info(f"✅ Streamed {chunk_count} chunks")
            
            # Send products if we found any
            if products_result and products_result['items']:
                products_serializable = []
                for p in products_result['items'][:5]:
                    p_copy = dict(p)
                    if 'created_at' in p_copy and hasattr(p_copy['created_at'], 'isoformat'):
                        p_copy['created_at'] = p_copy['created_at'].isoformat()
                    products_serializable.append(p_copy)
                
                logging.info(f"📦 Sending {len(products_serializable)} products to frontend")
                yield f"data: {json.dumps({'type': 'products', 'products': products_serializable, 'search_query': products_result.get('clean_query', message)})}\n\n"
            
            # Completion
            yield f"data: {json.dumps({'type': 'done', 'conversation_id': conversation_id})}\n\n"
            
            # Save conversation
            await collection("conversations").insert_one({
                "user_id": user_id,
                "role": "assistant",
                "content": accumulated_text,
                "conversation_id": conversation_id,
                "created_at": datetime.now(timezone.utc),
            })
            
        except Exception as e:
            logging.error(f"❌ Streaming error: {e}", exc_info=True)
            # Provide a helpful error message based on the situation
            if should_search and products_result is not None and not products_result['items']:
                error_msg = f"I couldn't find any {clean_query} in our store right now. Would you like to browse our other categories like {categories_text.split(',')[0]}?"
            else:
                error_msg = "I'm having trouble connecting to the AI service. Please try again in a moment."
            yield f"data: {json.dumps({'type': 'text', 'text': error_msg})}\n\n"
            yield f"data: {json.dumps({'type': 'done'})}\n\n"
    
    return StreamingResponse(event_generator(), media_type="text/event-stream")


@app.get("/api/products/{product_id}")
async def get_product(product_id: str):
    from bson import ObjectId
    # Try by UUID id field first, then fall back to MongoDB _id
    product = await collection("products").find_one({"id": product_id})
    if not product:
        try:
            product = await collection("products").find_one({"_id": ObjectId(product_id)})
        except Exception:
            pass
    if not product: raise HTTPException(404, "Product not found")
    product = _normalize_product(product)
    reviews = await collection("reviews").find({"product_id": product_id}, {"_id": 0}).limit(20).to_list(20)
    return {**product, "reviews_detail": reviews}

@app.get("/api/cart")
async def get_cart(user_id: str = Query(..., description="User ID")):
    if not user_id or not user_id.strip():
        raise HTTPException(400, "user_id is required")
    
    cart = await collection("carts").find_one({"user_id": user_id}, {"_id": 0})
    if cart:
        logger.info(f"Retrieved cart for user {user_id}: {len(cart.get('items', []))} items")
    
    return cart or {"user_id": user_id, "items": []}

@app.put("/api/cart")
async def replace_cart(payload: dict, user_id: str = Query(..., description="User ID")):
    if not user_id or not user_id.strip():
        raise HTTPException(400, "user_id is required")
    
    items = payload.get("items", [])
    if not isinstance(items, list):
        raise HTTPException(422, "Cart items must be a list")
    
    logger.info(f"Saving cart for user {user_id}: {len(items)} items")
    result = await collection("carts").update_one(
        {"user_id": user_id}, 
        {"$set": {"user_id": user_id, "items": items}}, 
        upsert=True
    )
    logger.info(f"Cart update result: matched={result.matched_count}, modified={result.modified_count}, upserted_id={result.upserted_id}")
    
    return await get_cart(user_id)

@app.post("/api/cart/items")
async def add_cart_item(payload: CartItemRequest, user_id: str = Query(..., description="User ID")):
    if not user_id or not user_id.strip():
        raise HTTPException(400, "user_id is required")
    
    product = await collection("products").find_one({"id": payload.product_id}, {"_id": 0})
    if not product:
        raise HTTPException(404, "Product not found")
    
    if product.get("stock", 0) < payload.quantity:
        raise HTTPException(409, "Not enough stock")
    
    logger.info(f"Adding {payload.quantity}x {payload.product_id} to cart for user {user_id}")
    result = await collection("carts").update_one(
        {"user_id": user_id}, 
        {"$setOnInsert": {"user_id": user_id}, "$push": {"items": {"product_id": product["id"], "quantity": payload.quantity}}}, 
        upsert=True
    )
    logger.info(f"Add to cart result: matched={result.matched_count}, modified={result.modified_count}")
    return await get_cart(user_id)

@app.delete("/api/cart/items/{product_id}")
async def remove_cart_item(product_id: str, user_id: str = Query(..., description="User ID")):
    if not user_id or not user_id.strip():
        raise HTTPException(400, "user_id is required")
    
    logger.info(f"Removing {product_id} from cart for user {user_id}")
    result = await collection("carts").update_one(
        {"user_id": user_id}, 
        {"$pull": {"items": {"product_id": product_id}}}
    )
    logger.info(f"Remove from cart result: matched={result.matched_count}, modified={result.modified_count}")
    return await get_cart(user_id)


@app.post("/api/checkout/geocode")
async def geocode_coordinates(payload: dict):
    """
    Reverse geocode GPS coordinates to readable address.
    
    Request body:
    {
        "latitude": 13.1740,
        "longitude": 77.5373
    }
    
    Response:
    {
        "address": "Full readable address",
        "city": "Bangalore",
        "state": "Karnataka",
        "postal_code": "560066",
        "country": "India",
        "error": null
    }
    """
    latitude = payload.get("latitude")
    longitude = payload.get("longitude")
    
    if latitude is None or longitude is None:
        raise HTTPException(400, "latitude and longitude are required")
    
    try:
        latitude = float(latitude)
        longitude = float(longitude)
    except (ValueError, TypeError):
        raise HTTPException(400, "latitude and longitude must be valid numbers")
    
    # Validate coordinate ranges
    if not (-90 <= latitude <= 90) or not (-180 <= longitude <= 180):
        raise HTTPException(400, "latitude must be between -90 and 90, longitude between -180 and 180")
    
    geocoding_service = get_geocoding_service()
    result = await geocoding_service.reverse_geocode(latitude, longitude)
    
    if result.get("error"):
        logger.warning(f"Geocoding error for {latitude}, {longitude}: {result['error']}")
        raise HTTPException(503, f"Could not convert coordinates to address: {result['error']}")
    
    return result


@app.post("/api/orders")
async def create_order(payload: ConfirmOrderRequest, user_id: str = Query(...)):
    if not payload.confirmed: raise HTTPException(400, "Explicit order confirmation is required")
    cart = await get_cart(user_id)
    if not cart.get("items"): raise HTTPException(400, "Your cart is empty")

    order_items = []
    total_amount = 0
    for it in cart["items"]:
        prod = await collection("products").find_one({"id": it["product_id"]}, {"_id": 0})
        if prod:
            price = prod.get("price", 0)
            qty = it.get("quantity", 1)
            total_amount += price * qty
            order_items.append({
                "product_id": prod["id"],
                "name": prod.get("name", "Product"),
                "brand": prod.get("brand", ""),
                "image": prod.get("image", ""),
                "price": price,
                "quantity": qty,
                "total": price * qty
            })
        else:
            order_items.append(it)

    user = await collection("users").find_one({"id": user_id}, {"_id": 0, "name": 1, "email": 1})
    user_name = user.get("name", "Customer") if user else "Customer"
    user_email = user.get("email", "") if user else ""

    order = {
        "id": str(uuid4()),
        "order_number": f"ECHO-{datetime.now(timezone.utc).strftime('%Y%m%d')}-{str(uuid4())[:6].upper()}",
        "user_id": user_id,
        "customer_name": user_name,
        "customer_email": user_email,
        "items": order_items,
        "total_amount": total_amount,
        "address": payload.address_id,
        "payment_method": payload.payment_method,
        "payment_status": "Paid (Mock)",
        "status": "Order placed",
        "created_at": datetime.now(timezone.utc),
        "updated_at": datetime.now(timezone.utc)
    }
    await collection("orders").insert_one(order)
    await collection("carts").update_one({"user_id": user_id}, {"$set": {"items": []}})
    order.pop("_id", None)
    return order

@app.get("/api/orders")
async def order_history(user_id: str = Query(...)):
    return {"items": await collection("orders").find({"user_id": user_id}, {"_id": 0}).sort("created_at", -1).to_list(50)}

@app.get("/api/admin/orders")
async def admin_list_orders(
    status: str | None = None,
    q: str | None = None,
    page: int = Query(1, ge=1),
    limit: int = Query(50, ge=1, le=1000),
    _: dict = Depends(require_admin)
):
    query = {}
    if status and status != "All":
        query["status"] = status
    if q and q.strip():
        search_rgx = {"$regex": re.escape(q.strip()), "$options": "i"}
        query["$or"] = [
            {"order_number": search_rgx},
            {"customer_name": search_rgx},
            {"customer_email": search_rgx},
            {"user_id": search_rgx},
            {"address": search_rgx}
        ]
    
    total = await collection("orders").count_documents(query)
    raw_orders = await collection("orders").find(query, {"_id": 0}).sort("created_at", -1).skip((page - 1) * limit).limit(limit).to_list(limit)
    
    for ord_item in raw_orders:
        if "total_amount" not in ord_item or not ord_item["total_amount"]:
            items = ord_item.get("items", [])
            tot = 0
            for it in items:
                tot += it.get("price", 0) * it.get("quantity", 1)
            ord_item["total_amount"] = tot
    
    return {"items": raw_orders, "total": total, "page": page, "pages": max(1, (total + limit - 1) // limit)}

@app.put("/api/admin/orders/{order_number}/status")
async def admin_update_order_status(
    order_number: str,
    payload: dict,
    _: dict = Depends(require_admin)
):
    new_status = payload.get("status")
    if not new_status:
        raise HTTPException(400, "Status is required")
    valid_statuses = ["Order placed", "Processing", "Shipped", "Out for Delivery", "Delivered", "Cancelled"]
    if new_status not in valid_statuses:
        raise HTTPException(400, f"Invalid status. Must be one of: {', '.join(valid_statuses)}")
    
    res = await collection("orders").update_one(
        {"$or": [{"order_number": order_number}, {"id": order_number}]},
        {"$set": {"status": new_status, "updated_at": datetime.now(timezone.utc)}}
    )
    if not res.matched_count:
        raise HTTPException(404, "Order not found")
    
    updated = await collection("orders").find_one({"$or": [{"order_number": order_number}, {"id": order_number}]}, {"_id": 0})
    return updated

@app.get("/api/admin/customers")
async def admin_list_customers(
    q: str | None = None,
    page: int = Query(1, ge=1),
    limit: int = Query(50, ge=1, le=1000),
    _: dict = Depends(require_admin)
):
    query: dict[str, object] = {"role": "customer"}
    if q and q.strip():
        search_rgx = {"$regex": re.escape(q.strip()), "$options": "i"}
        query["$or"] = [
            {"name": search_rgx},
            {"email": search_rgx},
            {"id": search_rgx}
        ]
    
    total = await collection("users").count_documents(query)
    raw_users = await collection("users").find(query, {"_id": 0, "password_hash": 0}).sort("created_at", -1).skip((page - 1) * limit).limit(limit).to_list(limit)
    
    for user in raw_users:
        user_orders = await collection("orders").find({"user_id": user["id"]}, {"_id": 0, "total_amount": 1, "items": 1, "created_at": 1}).sort("created_at", -1).to_list(100)
        user["orders_count"] = len(user_orders)
        user["total_spent"] = sum(
            o.get("total_amount", sum(i.get("price", 0) * i.get("quantity", 1) for i in o.get("items", [])))
            for o in user_orders
        )
        user["last_order_date"] = user_orders[0]["created_at"] if user_orders else None
        
    return {"items": raw_users, "total": total, "page": page, "pages": max(1, (total + limit - 1) // limit)}

@app.delete("/api/admin/customers/{customer_id}")
async def admin_delete_customer(customer_id: str, _: dict = Depends(require_admin)):
    users = collection("users")
    customer = await users.find_one(
        {"id": customer_id, "role": "customer"},
        {"_id": 0, "email": 1}
    )
    if not customer:
        raise HTTPException(404, "Customer not found")

    deleted = await users.delete_one({"id": customer_id, "role": "customer"})
    if not deleted.deleted_count:
        raise HTTPException(404, "Customer not found")

    await collection("carts").delete_one({"user_id": customer_id})
    await collection("password_resets").delete_many({"email": customer["email"]})
    return {"message": "Customer removed. Order history was retained."}

@app.get("/api/admin/overview")
async def admin_overview(_: dict = Depends(require_admin)):
    total_products = await collection("products").count_documents({})
    total_orders = await collection("orders").count_documents({})
    total_customers = await collection("users").count_documents({"role": "customer"})
    
    all_orders = await collection("orders").find({}, {"_id": 0, "total_amount": 1, "items": 1, "status": 1}).to_list(5000)
    total_revenue = 0
    completed_orders = 0
    for o in all_orders:
        if o.get("status") != "Cancelled":
            amt = o.get("total_amount", 0)
            if not amt and o.get("items"):
                amt = sum(i.get("price", 0) * i.get("quantity", 1) for i in o.get("items", []))
            total_revenue += amt
            if o.get("status") in ("Delivered", "Shipped", "Processing", "Order placed"):
                completed_orders += 1

    out_of_stock = await collection("products").count_documents({"stock": 0})
    low_stock = await collection("products").count_documents({"stock": {"$gt": 0, "$lte": 10}})
    recent_orders = await collection("orders").find({}, {"_id": 0}).sort("created_at", -1).limit(8).to_list(8)
    
    pipeline = [{"$group": {"_id": "$category", "count": {"$sum": 1}}}]
    category_counts = {}
    async for doc in collection("products").aggregate(pipeline):
        category_counts[doc["_id"] or "Uncategorized"] = doc["count"]

    return {
        "products": total_products,
        "orders": total_orders,
        "customers": total_customers,
        "revenue": total_revenue,
        "out_of_stock": out_of_stock,
        "low_stock": low_stock,
        "recent_orders": recent_orders,
        "categories": category_counts
    }

# ═══════════════════════════════════════════════════════════════════════════════
# VOICE-GUIDED CHECKOUT FLOW STATE MANAGEMENT
# ═══════════════════════════════════════════════════════════════════════════════

@app.post("/api/checkout/state")
async def checkout_state(payload: dict, user_id: str = Query(...)):
    """
    Manage voice-guided checkout flow state.
    Tracks: GPS permission, address, payment method, confirmation.
    """
    if not user_id or not user_id.strip():
        raise HTTPException(400, "user_id is required")
    
    action = payload.get("action")  # 'init', 'update_gps', 'update_address', 'update_payment', 'confirm', 'cancel'
    state_id = str(uuid4())
    now = datetime.now(timezone.utc)
    
    if action == "init":
        # Initialize checkout flow
        cart = await collection("carts").find_one({"user_id": user_id})
        if not cart or not cart.get("items"):
            raise HTTPException(400, "Cart is empty")
        
        # Calculate cart total
        total_amount = 0
        items_summary = []
        for item in cart.get("items", []):
            product = await collection("products").find_one({"id": item.get("product_id")}, {"_id": 0, "name": 1, "price": 1})
            if product:
                price = product.get("price", 0)
                qty = item.get("quantity", 1)
                total_amount += price * qty
                items_summary.append({"name": product.get("name"), "qty": qty, "price": price})
        
        checkout_session = {
            "id": state_id,
            "user_id": user_id,
            "step": "gps_permission",
            "steps_completed": [],
            "gps_permission": None,
            "gps_latitude": None,
            "gps_longitude": None,
            "address": None,
            "address_confirmed": False,
            "payment_method": None,
            "cart_items": items_summary,
            "total_amount": total_amount,
            "created_at": now,
            "expires_at": now + timedelta(minutes=30)
        }
        
        await collection("checkout_sessions").insert_one(checkout_session)
        return {
            "session_id": state_id,
            "step": "gps_permission",
            "total_amount": total_amount,
            "items_count": len(items_summary)
        }
    
    elif action == "update_gps":
        # Update GPS permission and coordinates if granted
        session_id = payload.get("session_id")
        gps_permission = payload.get("gps_permission")  # True or False
        latitude = payload.get("latitude")
        longitude = payload.get("longitude")
        
        update_data = {
            "gps_permission": gps_permission,
            "step": "address" if gps_permission else "address"  # Still ask for address even if GPS granted
        }
        
        if gps_permission and latitude and longitude:
            update_data["gps_latitude"] = latitude
            update_data["gps_longitude"] = longitude
            update_data["address"] = f"GPS: {latitude}, {longitude}"  # Placeholder
        
        result = await collection("checkout_sessions").update_one(
            {"id": session_id, "user_id": user_id},
            {"$set": update_data, "$addToSet": {"steps_completed": "gps_permission"}}
        )
        
        if not result.matched_count:
            raise HTTPException(404, "Checkout session not found")
        
        return {"step": "address", "session_id": session_id}
    
    elif action == "update_address":
        # Update delivery address
        session_id = payload.get("session_id")
        address = payload.get("address")
        
        if not address or len(address) < 10:
            raise HTTPException(400, "Address must be at least 10 characters")
        
        result = await collection("checkout_sessions").update_one(
            {"id": session_id, "user_id": user_id},
            {"$set": {"address": address, "step": "address_confirm"}, "$addToSet": {"steps_completed": "address"}}
        )
        
        if not result.matched_count:
            raise HTTPException(404, "Checkout session not found")
        
        return {"step": "address_confirm", "session_id": session_id, "address": address}
    
    elif action == "confirm_address":
        # Confirm address and move to payment
        session_id = payload.get("session_id")
        confirmed = payload.get("confirmed", False)
        
        if not confirmed:
            # User wants to change address
            return {"step": "address", "session_id": session_id}
        
        result = await collection("checkout_sessions").update_one(
            {"id": session_id, "user_id": user_id},
            {"$set": {"address_confirmed": True, "step": "payment_method"}, "$addToSet": {"steps_completed": "address_confirm"}}
        )
        
        if not result.matched_count:
            raise HTTPException(404, "Checkout session not found")
        
        return {"step": "payment_method", "session_id": session_id}
    
    elif action == "update_payment":
        # Update payment method
        session_id = payload.get("session_id")
        payment_method = payload.get("payment_method")  # 'cod', 'upi', 'card'
        
        valid_methods = ['cod', 'upi', 'card']
        if payment_method not in valid_methods:
            raise HTTPException(400, f"Invalid payment method. Must be one of: {', '.join(valid_methods)}")
        
        session = await collection("checkout_sessions").find_one({"id": session_id, "user_id": user_id})
        if not session:
            raise HTTPException(404, "Checkout session not found")
        
        result = await collection("checkout_sessions").update_one(
            {"id": session_id, "user_id": user_id},
            {"$set": {"payment_method": payment_method, "step": "confirm"}, "$addToSet": {"steps_completed": "payment_method"}}
        )
        
        return {
            "step": "confirm",
            "session_id": session_id,
            "summary": {
                "address": session.get("address"),
                "payment_method": payment_method,
                "total": session.get("total_amount"),
                "items": len(session.get("cart_items", []))
            }
        }
    
    elif action == "confirm_order":
        # Confirm and place order
        session_id = payload.get("session_id")
        confirmed = payload.get("confirmed", False)
        
        if not confirmed:
            raise HTTPException(400, "Order confirmation required")
        
        session = await collection("checkout_sessions").find_one({"id": session_id, "user_id": user_id})
        if not session:
            raise HTTPException(404, "Checkout session not found")
        
        # Check if address and payment are set
        if not session.get("address") or not session.get("payment_method"):
            raise HTTPException(400, "Incomplete checkout information")
        
        # Create order using the existing order creation logic
        try:
            order_payload = ConfirmOrderRequest(
                address_id=session.get("address"),
                payment_method=session.get("payment_method"),
                confirmed=True
            )
            order = await create_order(order_payload, user_id)
            
            # Mark session as completed
            await collection("checkout_sessions").update_one(
                {"id": session_id},
                {"$set": {"step": "completed", "order_id": order.get("id")}}
            )
            
            return {
                "success": True,
                "order_id": order.get("id"),
                "order_number": order.get("order_number"),
                "total": order.get("total_amount"),
                "message": f"Order placed successfully! Your order ID is {order.get('order_number')}."
            }
        except Exception as e:
            raise HTTPException(400, f"Failed to place order: {str(e)}")
    
    elif action == "cancel":
        # Cancel checkout flow
        session_id = payload.get("session_id")
        await collection("checkout_sessions").update_one(
            {"id": session_id},
            {"$set": {"step": "cancelled"}}
        )
        return {"message": "Checkout cancelled", "session_id": session_id}
    
    else:
        raise HTTPException(400, f"Unknown action: {action}")

@app.get("/api/checkout/state/{session_id}")
async def get_checkout_state(session_id: str, user_id: str = Query(...)):
    """Get current checkout session state"""
    if not user_id or not user_id.strip():
        raise HTTPException(400, "user_id is required")
    
    session = await collection("checkout_sessions").find_one(
        {"id": session_id, "user_id": user_id},
        {"_id": 0}
    )
    
    if not session:
        raise HTTPException(404, "Checkout session not found")
    
    return session

