"""
RAG (Retrieval-Augmented Generation) Module

Handles semantic search and vector storage for product information.
Uses Google Gemini embeddings with MongoDB vector search.
"""

import logging
from typing import Optional, Any
from ..db import collection
from .gemini_service import get_gemini_service

logger = logging.getLogger(__name__)


class RAGService:
    """Retrieval-Augmented Generation service for VoxNexa"""

    def __init__(self):
        self.gemini_service = get_gemini_service()
        self.products_collection = collection("products")
        self.rag_index_collection = collection("rag_index")

    async def embed_product(self, product_id: str, product_data: dict) -> bool:
        """
        Create and store embedding for a product
        
        Args:
            product_id: Product ID
            product_data: Product information (name, description, specs, etc.)
            
        Returns:
            Success status
        """
        if not self.gemini_service:
            logger.warning("Gemini service not available, skipping embedding")
            return False
            
        try:
            # Combine relevant product fields for embedding
            text_content = self._prepare_product_text(product_data)
            
            # Create embedding using Gemini
            embedding = await self.gemini_service.create_embedding(text_content)
            
            # Store in MongoDB with vector field
            result = await self.rag_index_collection.update_one(
                {"product_id": product_id},
                {
                    "$set": {
                        "product_id": product_id,
                        "embedding": embedding,
                        "product_data": product_data,
                        "text_content": text_content,
                    }
                },
                upsert=True,
            )
            
            logger.info(f"Embedded product {product_id}")
            return True
            
        except Exception as e:
            logger.error(f"Error embedding product {product_id}: {e}")
            return False

    async def semantic_search(
        self,
        query: str,
        limit: int = 5,
        min_score: float = 0.5,
    ) -> list[dict]:
        """
        Perform semantic search using vector similarity
        
        Args:
            query: Natural language search query
            limit: Maximum results to return
            min_score: Minimum similarity score (0-1)
            
        Returns:
            List of relevant products ranked by similarity
        """
        if self.gemini_service is None:
            logger.info("Gemini service unavailable; using text search fallback")
            return await self._fallback_text_search(query, limit)

        try:
            # Create embedding for query
            query_embedding = await self.gemini_service.create_embedding(query)
            
            # Use MongoDB vector search aggregation pipeline
            pipeline = [
                {
                    "$search": {
                        "cosmosSearch": {
                            "vector": query_embedding,
                            "k": limit,
                        },
                        "returnDocument": "always",
                    }
                },
                {
                    "$project": {
                        "similarity_score": {"$meta": "searchScore"},
                        "product_id": 1,
                        "product_data": 1,
                        "text_content": 1,
                    }
                },
                {"$match": {"similarity_score": {"$gte": min_score}}},
                {"$limit": limit},
            ]
            
            results = await self.rag_index_collection.aggregate(pipeline).to_list(limit)
            
            logger.info(f"RAG search for '{query}' returned {len(results)} results")
            return results
            
        except Exception as e:
            logger.error(f"Error in semantic search: {e}")
            # Fallback to text search if vector search fails
            return await self._fallback_text_search(query, limit)

    async def _fallback_text_search(self, query: str, limit: int) -> list[dict]:
        """Fallback to text search if vector search unavailable"""
        try:
            results = await self.products_collection.find(
                {"$text": {"$search": query}}
            ).limit(limit).to_list(limit)
            
            logger.info(f"Fallback text search returned {len(results)} results")
            return results
            
        except Exception as e:
            logger.error(f"Fallback text search failed: {e}")
            return []

    async def answer_rag_question(self, question: str) -> str:
        """
        Answer a question using RAG with LLM
        
        Args:
            question: User's question about products
            
        Returns:
            Generated answer based on product information
        """
        if self.gemini_service is None:
            return "AI product answers are unavailable because GEMINI_API_KEY is not configured."

        try:
            # Perform semantic search to get relevant context
            results = await self.semantic_search(question, limit=3)
            
            if not results:
                return "I couldn't find relevant product information to answer your question."
            
            # Build context from search results
            context = self._build_context(results)
            
            # Use LLM to generate answer based on context
            messages = [
                {
                    "role": "system",
                    "content": "You are a helpful shopping assistant. Answer the user's question based on the provided product information. Be concise and helpful.",
                },
                {
                    "role": "user",
                    "content": f"Based on this product information:\n\n{context}\n\nPlease answer: {question}",
                },
            ]
            
            response = await self.gemini_service.simple_chat(messages)
            return response
            
        except Exception as e:
            logger.error(f"Error answering RAG question: {e}")
            return "I encountered an error while searching for information. Please try again."

    def _prepare_product_text(self, product_data: dict) -> str:
        """Prepare product text for embedding"""
        parts = []
        
        fields = ["name", "brand", "category", "description", "specifications"]
        for field in fields:
            if field in product_data and product_data[field]:
                value = product_data[field]
                if isinstance(value, list):
                    parts.append(" ".join(str(v) for v in value))
                elif isinstance(value, dict):
                    parts.append(" ".join(f"{k}: {v}" for k, v in value.items()))
                else:
                    parts.append(str(value))
        
        return " ".join(parts)

    def _build_context(self, results: list[dict]) -> str:
        """Build context string from RAG results"""
        context_parts = []
        
        for i, result in enumerate(results, 1):
            product = result.get("product_data", {})
            context_parts.append(
                f"{i}. {product.get('name', 'Unknown')} "
                f"by {product.get('brand', 'Unknown')}\n"
                f"   Price: ${product.get('price', 'N/A')}\n"
                f"   Rating: {product.get('rating', 'N/A')}/5\n"
                f"   Description: {product.get('description', 'No description')}"
            )
        
        return "\n".join(context_parts)

    async def rebuild_embeddings(self, batch_size: int = 100) -> dict:
        """
        Rebuild all product embeddings (useful after updates or model changes)
        
        Args:
            batch_size: Number of products to process at once
            
        Returns:
            Statistics on the rebuild process
        """
        try:
            products = await self.products_collection.find().to_list(None)
            total = len(products)
            successful = 0
            failed = 0
            
            for i in range(0, total, batch_size):
                batch = products[i : i + batch_size]
                for product in batch:
                    if await self.embed_product(str(product["_id"]), product):
                        successful += 1
                    else:
                        failed += 1
                
                logger.info(f"Processed {min(i + batch_size, total)}/{total} products")
            
            return {
                "total": total,
                "successful": successful,
                "failed": failed,
            }
            
        except Exception as e:
            logger.error(f"Error rebuilding embeddings: {e}")
            return {"error": str(e)}


# Global singleton
_rag_service: Optional[RAGService] = None


def get_rag_service() -> RAGService:
    """Get or create RAG service singleton"""
    global _rag_service
    if _rag_service is None:
        _rag_service = RAGService()
    return _rag_service
