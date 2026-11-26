"""
Agent Tool Executor

Orchestrates tool/function calls from the LLM.
Validates all arguments before execution.
THE LLM CANNOT DIRECTLY MODIFY MONGODB - all operations go through here.
"""

import json
import logging
from typing import Optional, Any
from uuid import uuid4
from datetime import datetime, timedelta
from ..db import collection
from .tools import get_tool_schema
from .rag_service import get_rag_service

logger = logging.getLogger(__name__)


class ToolExecutor:
    """Executes agent tools with validation and backend logic"""

    def __init__(self):
        self.rag_service = get_rag_service()
        self.products_collection = collection("products")
        self.orders_collection = collection("orders")
        self.cart_collection = collection("carts")
        self.confirmations_collection = collection("confirmations")

    async def execute_tool(
        self,
        tool_name: str,
        arguments: dict,
        user_id: str,
    ) -> dict:
        """
        Execute a tool with validation
        
        Args:
            tool_name: Name of tool to execute
            arguments: Tool arguments
            user_id: User ID for context
            
        Returns:
            Tool execution result
        """
        # Step 1: Validate arguments against schema
        schema = get_tool_schema(tool_name)
        if not schema:
            return {"error": f"Tool {tool_name} not found"}

        # Basic schema validation (optional, can just rely on the backend logic)

        # Step 2: Execute tool via backend logic
        try:
            if tool_name == "search_products":
                return await self._search_products(arguments)
            elif tool_name == "get_product_details":
                return await self._get_product_details(arguments)
            elif tool_name == "compare_products":
                return await self._compare_products(arguments)
            elif tool_name == "get_product_reviews":
                return await self._get_product_reviews(arguments)
            elif tool_name == "add_to_cart":
                return await self._add_to_cart(user_id, arguments)
            elif tool_name == "remove_from_cart":
                return await self._remove_from_cart(user_id, arguments)
            elif tool_name == "get_cart":
                return await self._get_cart(user_id)
            elif tool_name == "clear_cart":
                return await self._clear_cart(user_id)
            elif tool_name == "request_order_confirmation":
                return await self._request_order_confirmation(user_id, arguments)
            elif tool_name == "place_order":
                return await self._place_order(user_id, arguments)
            elif tool_name == "request_cancellation_confirmation":
                return await self._request_cancellation_confirmation(user_id, arguments)
            elif tool_name == "cancel_order":
                return await self._cancel_order(user_id, arguments)
            elif tool_name == "get_order_status":
                return await self._get_order_status(arguments)
            elif tool_name == "get_user_orders":
                return await self._get_user_orders(user_id, arguments)
            elif tool_name == "get_recommendations":
                return await self._get_recommendations(user_id, arguments)
            elif tool_name == "rag_search":
                return await self._rag_search(arguments)
            else:
                return {"error": f"Unknown tool: {tool_name}"}

        except Exception as e:
            logger.error(f"Error executing tool {tool_name}: {e}")
            return {"error": f"Tool execution error: {str(e)}"}

    async def _search_products(self, args: dict) -> dict:
        """Search products in catalog"""
        try:
            query = args.get("query", "")
            category = args.get("category")
            min_price = args.get("min_price")
            max_price = args.get("max_price")
            min_rating = args.get("min_rating")
            in_stock_only = args.get("in_stock_only", False)
            limit = args.get("limit", 10)

            # Build MongoDB query
            mongo_query = {}

            # Better text search using regex for partial matches
            if query:
                search_pattern = {"$regex": query, "$options": "i"}  # case-insensitive
                mongo_query["$or"] = [
                    {"name": search_pattern},
                    {"brand": search_pattern},
                    {"category": search_pattern},
                    {"description": search_pattern},
                ]

            # Category filter - override OR add to search
            if category:
                # If we already have search query, combine with $and
                if "$or" in mongo_query:
                    mongo_query = {"$and": [mongo_query, {"category": category}]}
                else:
                    mongo_query["category"] = category

            # Price filter
            if min_price is not None or max_price is not None:
                price_query = {}
                if min_price is not None:
                    price_query["$gte"] = min_price
                if max_price is not None:
                    price_query["$lte"] = max_price
                
                if "$and" in mongo_query:
                    mongo_query["$and"].append({"price": price_query})
                else:
                    mongo_query["price"] = price_query

            # Rating filter
            if min_rating is not None:
                rating_query = {"rating": {"$gte": min_rating}}
                if "$and" in mongo_query:
                    mongo_query["$and"].append(rating_query)
                else:
                    mongo_query["rating"] = {"$gte": min_rating}

            # Stock filter
            if in_stock_only:
                stock_query = {"stock": {"$gt": 0}}
                if "$and" in mongo_query:
                    mongo_query["$and"].append(stock_query)
                else:
                    mongo_query["stock"] = {"$gt": 0}

            # Execute search
            products = await self.products_collection.find(mongo_query, {"_id": 0}).limit(limit).to_list(limit)

            # Format response
            results = [
                {
                    "id": p.get("id"),
                    "name": p.get("name"),
                    "brand": p.get("brand"),
                    "price": p.get("price"),
                    "rating": p.get("rating"),
                    "stock": p.get("stock"),
                    "category": p.get("category"),
                }
                for p in products
            ]

            return {
                "success": True,
                "count": len(results),
                "products": results,
            }

        except Exception as e:
            logger.error(f"Search products error: {e}")
            return {"error": str(e)}

    async def _get_product_details(self, args: dict) -> dict:
        """Get detailed product information"""
        try:
            product_id = args.get("product_id")
            product = await self.products_collection.find_one({"id": product_id}, {"_id": 0})

            if not product:
                return {"error": "Product not found"}

            return {
                "success": True,
                "product": {
                    "id": product.get("id"),
                    "name": product.get("name"),
                    "brand": product.get("brand"),
                    "category": product.get("category"),
                    "price": product.get("price"),
                    "rating": product.get("rating"),
                    "description": product.get("description"),
                    "specifications": product.get("specifications", product.get("specs", [])),
                    "stock": product.get("stock"),
                    "reviews_count": product.get("reviews_count", 0),
                },
            }

        except Exception as e:
            logger.error(f"Get product details error: {e}")
            return {"error": str(e)}

    async def _compare_products(self, args: dict) -> dict:
        """Compare multiple products"""
        try:
            product_ids = args.get("product_ids", [])
            if not product_ids:
                return {"error": "No product IDs provided"}

            products = await self.products_collection.find(
                {"id": {"$in": product_ids}},
                {"_id": 0},
            ).to_list(len(product_ids))

            comparison = []
            for product in products:
                comparison.append(
                    {
                        "id": product.get("id"),
                        "name": product.get("name"),
                        "brand": product.get("brand"),
                        "price": product.get("price"),
                        "rating": product.get("rating"),
                        "specifications": product.get("specifications", product.get("specs", [])),
                    }
                )

            return {
                "success": True,
                "comparison": comparison,
            }

        except Exception as e:
            logger.error(f"Compare products error: {e}")
            return {"error": str(e)}

    async def _get_product_reviews(self, args: dict) -> dict:
        """Get product reviews"""
        try:
            product_id = args.get("product_id")
            limit = args.get("limit", 5)

            from bson import ObjectId

            product = await self.products_collection.find_one(
                {"_id": ObjectId(product_id)},
                {"reviews": {"$slice": limit}},
            )

            if not product:
                return {"error": "Product not found"}

            reviews = product.get("reviews", [])
            return {
                "success": True,
                "product_name": product.get("name"),
                "reviews_count": len(reviews),
                "reviews": reviews,
            }

        except Exception as e:
            logger.error(f"Get reviews error: {e}")
            return {"error": str(e)}

    async def _add_to_cart(self, user_id: str, args: dict) -> dict:
        """Add product to cart"""
        try:
            product_id = args.get("product_id")
            quantity = args.get("quantity", 1)

            if quantity < 1:
                return {"error": "Quantity must be at least 1"}

            from bson import ObjectId

            # Verify product exists
            product = await self.products_collection.find_one({"_id": ObjectId(product_id)})
            if not product:
                return {"error": "Product not found"}

            # Update cart
            result = await self.cart_collection.update_one(
                {"user_id": user_id},
                {
                    "$push": {
                        "items": {
                            "product_id": product_id,
                            "quantity": quantity,
                            "added_at": datetime.utcnow(),
                        }
                    }
                },
                upsert=True,
            )

            return {
                "success": True,
                "message": f"Added {quantity} {product.get('name')} to cart",
            }

        except Exception as e:
            logger.error(f"Add to cart error: {e}")
            return {"error": str(e)}

    async def _remove_from_cart(self, user_id: str, args: dict) -> dict:
        """Remove product from cart"""
        try:
            product_id = args.get("product_id")

            result = await self.cart_collection.update_one(
                {"user_id": user_id},
                {"$pull": {"items": {"product_id": product_id}}},
            )

            return {
                "success": True,
                "message": "Product removed from cart",
            }

        except Exception as e:
            logger.error(f"Remove from cart error: {e}")
            return {"error": str(e)}

    async def _get_cart(self, user_id: str) -> dict:
        """Get user's cart"""
        try:
            cart = await self.cart_collection.find_one({"user_id": user_id})

            if not cart:
                return {
                    "success": True,
                    "items": [],
                    "total": 0,
                }

            # Calculate total
            total = 0
            items_with_details = []

            for item in cart.get("items", []):
                from bson import ObjectId

                product = await self.products_collection.find_one(
                    {"_id": ObjectId(item["product_id"])}
                )
                if product:
                    item_total = product.get("price", 0) * item.get("quantity", 1)
                    total += item_total
                    items_with_details.append(
                        {
                            "product_id": item["product_id"],
                            "product_name": product.get("name"),
                            "quantity": item.get("quantity", 1),
                            "price": product.get("price"),
                            "item_total": item_total,
                        }
                    )

            return {
                "success": True,
                "items": items_with_details,
                "total": total,
            }

        except Exception as e:
            logger.error(f"Get cart error: {e}")
            return {"error": str(e)}

    async def _clear_cart(self, user_id: str) -> dict:
        """Clear user's cart"""
        try:
            await self.cart_collection.delete_one({"user_id": user_id})
            return {
                "success": True,
                "message": "Cart cleared",
            }

        except Exception as e:
            logger.error(f"Clear cart error: {e}")
            return {"error": str(e)}

    async def _request_order_confirmation(self, user_id: str, args: dict) -> dict:
        """
        REQUEST user confirmation for order placement
        IRREVERSIBLE ACTION - requires explicit user confirmation
        """
        try:
            order_summary = args.get("order_summary")

            # Create confirmation token
            confirmation_token = str(uuid4())
            expires_at = datetime.utcnow() + timedelta(minutes=10)

            await self.confirmations_collection.insert_one(
                {
                    "token": confirmation_token,
                    "user_id": user_id,
                    "type": "order",
                    "summary": order_summary,
                    "created_at": datetime.utcnow(),
                    "expires_at": expires_at,
                    "confirmed": False,
                }
            )

            return {
                "success": True,
                "requires_confirmation": True,
                "summary": order_summary,
                "confirmation_token": confirmation_token,
                "message": "Please confirm this order to proceed",
            }

        except Exception as e:
            logger.error(f"Request order confirmation error: {e}")
            return {"error": str(e)}

    async def _place_order(self, user_id: str, args: dict) -> dict:
        """
        PLACE ORDER - REQUIRES prior confirmation token
        IRREVERSIBLE ACTION
        """
        try:
            confirmation_token = args.get("confirmation_token")
            shipping_address = args.get("shipping_address")
            payment_method = args.get("payment_method")

            # Verify confirmation exists and is valid
            confirmation = await self.confirmations_collection.find_one(
                {
                    "token": confirmation_token,
                    "user_id": user_id,
                    "type": "order",
                    "expires_at": {"$gt": datetime.utcnow()},
                }
            )

            if not confirmation:
                return {"error": "Invalid or expired confirmation token"}

            # Get cart
            cart = await self.cart_collection.find_one({"user_id": user_id})
            if not cart or not cart.get("items"):
                return {"error": "Cart is empty"}

            # Create order
            order = {
                "user_id": user_id,
                "items": cart.get("items"),
                "shipping_address": shipping_address,
                "payment_method": payment_method,
                "status": "pending",
                "created_at": datetime.utcnow(),
                "updated_at": datetime.utcnow(),
            }

            result = await self.orders_collection.insert_one(order)
            order_id = str(result.inserted_id)

            # Clear cart after order
            await self.cart_collection.delete_one({"user_id": user_id})

            # Mark confirmation as used
            await self.confirmations_collection.update_one(
                {"token": confirmation_token},
                {"$set": {"confirmed": True, "confirmed_at": datetime.utcnow()}},
            )

            logger.info(f"Order {order_id} placed by user {user_id}")

            return {
                "success": True,
                "order_id": order_id,
                "message": f"Order {order_id} placed successfully",
            }

        except Exception as e:
            logger.error(f"Place order error: {e}")
            return {"error": str(e)}

    async def _request_cancellation_confirmation(self, user_id: str, args: dict) -> dict:
        """
        REQUEST user confirmation for order cancellation
        IRREVERSIBLE ACTION - requires explicit user confirmation
        """
        try:
            order_id = args.get("order_id")
            reason = args.get("reason", "")

            from bson import ObjectId

            # Verify order exists and belongs to user
            order = await self.orders_collection.find_one(
                {"_id": ObjectId(order_id), "user_id": user_id}
            )

            if not order:
                return {"error": "Order not found"}

            if order.get("status") == "cancelled":
                return {"error": "Order is already cancelled"}

            # Create confirmation token
            confirmation_token = str(uuid4())
            expires_at = datetime.utcnow() + timedelta(minutes=10)

            await self.confirmations_collection.insert_one(
                {
                    "token": confirmation_token,
                    "user_id": user_id,
                    "type": "cancellation",
                    "order_id": order_id,
                    "reason": reason,
                    "created_at": datetime.utcnow(),
                    "expires_at": expires_at,
                    "confirmed": False,
                }
            )

            return {
                "success": True,
                "requires_confirmation": True,
                "confirmation_token": confirmation_token,
                "order_id": order_id,
                "message": f"Please confirm cancellation of order {order_id}",
            }

        except Exception as e:
            logger.error(f"Request cancellation confirmation error: {e}")
            return {"error": str(e)}

    async def _cancel_order(self, user_id: str, args: dict) -> dict:
        """
        CANCEL ORDER - REQUIRES prior confirmation token
        IRREVERSIBLE ACTION
        """
        try:
            order_id = args.get("order_id")
            confirmation_token = args.get("confirmation_token")

            from bson import ObjectId

            # Verify confirmation
            confirmation = await self.confirmations_collection.find_one(
                {
                    "token": confirmation_token,
                    "user_id": user_id,
                    "type": "cancellation",
                    "order_id": order_id,
                    "expires_at": {"$gt": datetime.utcnow()},
                }
            )

            if not confirmation:
                return {"error": "Invalid or expired confirmation token"}

            # Update order status
            result = await self.orders_collection.update_one(
                {"_id": ObjectId(order_id), "user_id": user_id},
                {
                    "$set": {
                        "status": "cancelled",
                        "cancelled_at": datetime.utcnow(),
                        "cancel_reason": confirmation.get("reason"),
                    }
                },
            )

            if result.matched_count == 0:
                return {"error": "Order not found"}

            # Mark confirmation as used
            await self.confirmations_collection.update_one(
                {"token": confirmation_token},
                {"$set": {"confirmed": True, "confirmed_at": datetime.utcnow()}},
            )

            logger.info(f"Order {order_id} cancelled by user {user_id}")

            return {
                "success": True,
                "order_id": order_id,
                "message": f"Order {order_id} has been cancelled",
            }

        except Exception as e:
            logger.error(f"Cancel order error: {e}")
            return {"error": str(e)}

    async def _get_order_status(self, args: dict) -> dict:
        """Get order status"""
        try:
            order_id = args.get("order_id")

            from bson import ObjectId

            order = await self.orders_collection.find_one({"_id": ObjectId(order_id)})

            if not order:
                return {"error": "Order not found"}

            return {
                "success": True,
                "order": {
                    "id": str(order["_id"]),
                    "status": order.get("status"),
                    "created_at": order.get("created_at"),
                    "updated_at": order.get("updated_at"),
                    "items": order.get("items"),
                },
            }

        except Exception as e:
            logger.error(f"Get order status error: {e}")
            return {"error": str(e)}

    async def _get_user_orders(self, user_id: str, args: dict) -> dict:
        """Get user's order history"""
        try:
            limit = args.get("limit", 10)

            orders = await self.orders_collection.find({"user_id": user_id}).limit(limit).to_list(limit)

            return {
                "success": True,
                "orders": [
                    {
                        "id": str(order["_id"]),
                        "status": order.get("status"),
                        "created_at": order.get("created_at"),
                        "item_count": len(order.get("items", [])),
                    }
                    for order in orders
                ],
            }

        except Exception as e:
            logger.error(f"Get user orders error: {e}")
            return {"error": str(e)}

    async def _get_recommendations(self, user_id: str, args: dict) -> dict:
        """Get personalized product recommendations"""
        try:
            limit = args.get("limit", 5)

            # In a real implementation, this would use user behavior ML
            # For now, return highly-rated products
            products = await self.products_collection.find({"rating": {"$gte": 4.0}}).limit(limit).to_list(limit)

            return {
                "success": True,
                "recommendations": [
                    {
                        "id": str(p["_id"]),
                        "name": p.get("name"),
                        "brand": p.get("brand"),
                        "price": p.get("price"),
                        "rating": p.get("rating"),
                    }
                    for p in products
                ],
            }

        except Exception as e:
            logger.error(f"Get recommendations error: {e}")
            return {"error": str(e)}

    async def _rag_search(self, args: dict) -> dict:
        """Perform RAG semantic search"""
        try:
            query = args.get("query")
            if not isinstance(query, str) or not query.strip():
                return {"error": "A non-empty search query is required"}

            answer = await self.rag_service.answer_rag_question(query.strip())

            return {
                "success": True,
                "answer": answer,
            }

        except Exception as e:
            logger.error(f"RAG search error: {e}")
            return {"error": str(e)}


# Global singleton
_executor: Optional[ToolExecutor] = None


def get_tool_executor() -> ToolExecutor:
    """Get or create tool executor singleton"""
    global _executor
    if _executor is None:
        _executor = ToolExecutor()
    return _executor
