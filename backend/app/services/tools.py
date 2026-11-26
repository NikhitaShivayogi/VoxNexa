"""
Tool/Function Definitions for VoxNexa Agent

Defines all available tools the LLM can call with their schemas.
All tool executions must be validated and performed on the backend.
The LLM CANNOT directly modify MongoDB.
"""

# Tool definitions reserved for the Gemini assistant tool layer.
AGENT_TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "search_products",
            "description": "Search for products in the catalog by name, brand, or category. Supports filters by price, rating, and stock status.",
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {
                        "type": "string",
                        "description": "Search query (product name, brand, or category)",
                    },
                    "category": {
                        "type": "string",
                        "description": "Filter by product category (optional)",
                    },
                    "min_price": {
                        "type": "number",
                        "description": "Minimum price filter (optional)",
                    },
                    "max_price": {
                        "type": "number",
                        "description": "Maximum price filter (optional)",
                    },
                    "min_rating": {
                        "type": "number",
                        "description": "Minimum rating filter (optional, 0-5)",
                    },
                    "in_stock_only": {
                        "type": "boolean",
                        "description": "Only return products in stock (optional)",
                    },
                    "limit": {
                        "type": "integer",
                        "description": "Maximum number of results (default: 10)",
                    },
                },
                "required": ["query"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_product_details",
            "description": "Get detailed information about a specific product including specifications, reviews, and availability.",
            "parameters": {
                "type": "object",
                "properties": {
                    "product_id": {
                        "type": "string",
                        "description": "The unique product ID",
                    },
                },
                "required": ["product_id"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "compare_products",
            "description": "Compare specifications and prices of multiple products to help the user make a decision.",
            "parameters": {
                "type": "object",
                "properties": {
                    "product_ids": {
                        "type": "array",
                        "items": {"type": "string"},
                        "description": "List of product IDs to compare",
                    },
                },
                "required": ["product_ids"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_product_reviews",
            "description": "Retrieve and summarize reviews for a product to help the user understand customer satisfaction.",
            "parameters": {
                "type": "object",
                "properties": {
                    "product_id": {
                        "type": "string",
                        "description": "The product ID to get reviews for",
                    },
                    "limit": {
                        "type": "integer",
                        "description": "Maximum number of reviews to return (default: 5)",
                    },
                },
                "required": ["product_id"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "add_to_cart",
            "description": "Add a product to the user's shopping cart with the specified quantity.",
            "parameters": {
                "type": "object",
                "properties": {
                    "product_id": {
                        "type": "string",
                        "description": "The product ID to add",
                    },
                    "quantity": {
                        "type": "integer",
                        "description": "Quantity to add (must be >= 1)",
                    },
                },
                "required": ["product_id", "quantity"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "remove_from_cart",
            "description": "Remove a product from the user's shopping cart.",
            "parameters": {
                "type": "object",
                "properties": {
                    "product_id": {
                        "type": "string",
                        "description": "The product ID to remove",
                    },
                },
                "required": ["product_id"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_cart",
            "description": "Get the current contents of the user's shopping cart including total price.",
            "parameters": {
                "type": "object",
                "properties": {},
                "required": [],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "clear_cart",
            "description": "Clear all items from the user's shopping cart.",
            "parameters": {
                "type": "object",
                "properties": {},
                "required": [],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "request_order_confirmation",
            "description": """
            Request user confirmation before placing an order. This is an IRREVERSIBLE action.
            The user must explicitly confirm before proceeding.
            Returns confirmation status that must be verified before calling place_order.
            """,
            "parameters": {
                "type": "object",
                "properties": {
                    "order_summary": {
                        "type": "string",
                        "description": "Formatted summary of the order for user review",
                    },
                },
                "required": ["order_summary"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "place_order",
            "description": """
            Place an order. REQUIRES prior confirmation via request_order_confirmation.
            This is an IRREVERSIBLE action.
            """,
            "parameters": {
                "type": "object",
                "properties": {
                    "confirmation_token": {
                        "type": "string",
                        "description": "Confirmation token from request_order_confirmation",
                    },
                    "shipping_address": {
                        "type": "string",
                        "description": "Shipping address",
                    },
                    "payment_method": {
                        "type": "string",
                        "description": "Payment method (credit_card, debit_card, upi, net_banking)",
                    },
                },
                "required": ["confirmation_token", "shipping_address", "payment_method"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "request_cancellation_confirmation",
            "description": """
            Request user confirmation before canceling an order. This is an IRREVERSIBLE action.
            The user must explicitly confirm before proceeding.
            """,
            "parameters": {
                "type": "object",
                "properties": {
                    "order_id": {
                        "type": "string",
                        "description": "The order ID to cancel",
                    },
                    "reason": {
                        "type": "string",
                        "description": "Reason for cancellation",
                    },
                },
                "required": ["order_id"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "cancel_order",
            "description": """
            Cancel an existing order. REQUIRES prior confirmation via request_cancellation_confirmation.
            This is an IRREVERSIBLE action.
            """,
            "parameters": {
                "type": "object",
                "properties": {
                    "order_id": {
                        "type": "string",
                        "description": "The order ID to cancel",
                    },
                    "confirmation_token": {
                        "type": "string",
                        "description": "Confirmation token from request_cancellation_confirmation",
                    },
                },
                "required": ["order_id", "confirmation_token"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_order_status",
            "description": "Get the current status and details of an order.",
            "parameters": {
                "type": "object",
                "properties": {
                    "order_id": {
                        "type": "string",
                        "description": "The order ID to check",
                    },
                },
                "required": ["order_id"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_user_orders",
            "description": "Get the user's order history.",
            "parameters": {
                "type": "object",
                "properties": {
                    "limit": {
                        "type": "integer",
                        "description": "Maximum number of orders to return (default: 10)",
                    },
                },
                "required": [],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_recommendations",
            "description": "Get personalized product recommendations based on user preferences and browsing history.",
            "parameters": {
                "type": "object",
                "properties": {
                    "limit": {
                        "type": "integer",
                        "description": "Maximum number of recommendations (default: 5)",
                    },
                },
                "required": [],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "rag_search",
            "description": """
            Perform semantic search over product information using RAG (Retrieval-Augmented Generation).
            Useful for answering detailed questions about products, specifications, and features.
            """,
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {
                        "type": "string",
                        "description": "Natural language query about products",
                    },
                    "limit": {
                        "type": "integer",
                        "description": "Maximum number of results (default: 5)",
                    },
                },
                "required": ["query"],
            },
        },
    },
]


def get_tool_by_name(tool_name: str) -> dict | None:
    """Get tool definition by name"""
    for tool in AGENT_TOOLS:
        if tool["function"]["name"] == tool_name:
            return tool
    return None


def get_tool_schema(tool_name: str) -> dict | None:
    """Get tool's parameter schema by name"""
    tool = get_tool_by_name(tool_name)
    if tool:
        return tool["function"].get("parameters")
    return None
