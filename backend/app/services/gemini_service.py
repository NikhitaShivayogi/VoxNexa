"""Google Gemini service used by VoxNexa's assistant and RAG features."""

import asyncio
import logging
from typing import List, Dict, Optional
import google.generativeai as genai

logger = logging.getLogger(__name__)


class GeminiService:
    """Google Gemini service for VoxNexa - FREE forever!"""
    
    def __init__(self, api_key: str, model_name: str = "gemini-1.5-flash", embedding_model: str = "models/text-embedding-004"):
        """
        Initialize Gemini Service
        
        Args:
            api_key: Google AI Studio API key
            model_name: Gemini model name (gemini-1.5-flash, gemini-1.5-pro)
            embedding_model: Embedding model name
        """
        self.api_key = api_key
        self.model_name = model_name
        self.embedding_model = embedding_model
        
        if not api_key:
            logger.warning("Gemini API key not set. AI features will not work.")
            self.chat_model = None
            self.embedding_client = None
            return
        
        # Configure Gemini
        genai.configure(api_key=api_key)
        
        # Initialize models (remove 'models/' prefix if present)
        clean_model_name = model_name.replace('models/', '')
        self.chat_model = genai.GenerativeModel(clean_model_name)
        self.embedding_client = genai
        
        logger.info(f"Gemini Service initialized with model: {model_name}")
    
    async def stream_chat(self, system_prompt: str, user_message: str, context: Dict = None):
        """
        Stream chat responses from Gemini in real-time
        
        Args:
            system_prompt: System instructions
            user_message: User's message
            context: Additional context (current_page, user_info, etc.)
            
        Yields:
            Text chunks as they're generated
        """
        if not self.chat_model:
            yield "AI service not configured. Please set GEMINI_API_KEY."
            return
        
        try:
            # Build context-aware prompt
            full_prompt = f"""{system_prompt}

CURRENT CONTEXT:
- Page: {context.get('current_page', 'home') if context else 'home'}
- User: {'Logged in as ' + context.get('user_name', 'Guest') if context and context.get('user_id') else 'Not logged in'}
- Cart items: {context.get('cart_count', 0) if context else 0}

USER QUESTION: {user_message}

Respond naturally and conversationally in 1-2 sentences. If user asks "where am I?", tell them the current page. Be helpful and concise."""

            # Run Gemini in thread pool since it's blocking
            loop = asyncio.get_event_loop()
            response = await loop.run_in_executor(
                None,
                lambda: self.chat_model.generate_content(
                    full_prompt,
                    generation_config=genai.types.GenerationConfig(
                        temperature=0.7,
                        max_output_tokens=1000,
                    )
                )
            )
            
            # Stream the response word by word for natural feel
            if response.text:
                # Log full response length before streaming (ensures complete response)
                logger.info(f"Gemini response generated: {len(response.text)} characters, {len(response.text.split())} words")
                words = response.text.split()
                for i, word in enumerate(words):
                    yield word + (" " if i < len(words) - 1 else "")
                    await asyncio.sleep(0.01)  # 10ms between words - faster streaming
            else:
                logger.warning("Gemini returned empty response")
                yield "I couldn't generate a response."
                    
        except Exception as e:
            logger.error(f"Gemini streaming error: {e}")
            yield "I'm having trouble processing that right now."
    
    async def simple_chat(self, messages: List[Dict[str, str]]) -> str:
        """
        Simple chat interface.
        
        Args:
            messages: List of message dicts with 'role' and 'content'
                     [{"role": "system", "content": "..."},
                      {"role": "user", "content": "..."}]
        
        Returns:
            Generated response text
        """
        if not self.chat_model:
            return "AI service not configured. Please set GEMINI_API_KEY."
        
        try:
            # Convert messages to Gemini format
            # Gemini doesn't have separate system messages, so combine system + user
            system_prompt = ""
            user_message = ""
            
            for msg in messages:
                if msg["role"] == "system":
                    system_prompt = msg["content"]
                elif msg["role"] == "user":
                    user_message = msg["content"]
            
            # Combine system prompt with user message
            if system_prompt:
                full_prompt = f"{system_prompt}\n\n{user_message}"
            else:
                full_prompt = user_message
            
            # Generate response
            response = self.chat_model.generate_content(full_prompt)
            
            return response.text
            
        except Exception as e:
            logger.error(f"Gemini chat error: {e}")
            return "I apologize, but I'm having trouble processing your request right now."
    
    async def chat_with_tools(
        self,
        messages: List[Dict[str, str]],
        tools: List[Dict],
        temperature: float = 0.7,
        max_tokens: int = 2000
    ) -> Dict:
        """
        Chat with function calling support
        
        Gemini tool-calling adapter. The current assistant uses the streaming chat path.
        
        Args:
            messages: Message history
            tools: Tool definitions (not used yet)
            temperature: Sampling temperature
            max_tokens: Max output tokens
            
        Returns:
            Response dict
        """
        # For simplicity, just do regular chat
        response_text = await self.simple_chat(messages)
        
        return {
            "choices": [{
                "message": {
                    "role": "assistant",
                    "content": response_text
                }
            }]
        }
    
    async def create_embedding(self, text: str) -> List[float]:
        """
        Create embeddings for RAG semantic search
        
        Args:
            text: Text to embed
            
        Returns:
            List of float values (embedding vector)
        """
        try:
            result = genai.embed_content(
                model=self.embedding_model,
                content=text,
                task_type="retrieval_document"
            )
            
            return result['embedding']
            
        except Exception as e:
            logger.error(f"Embedding error: {e}")
            # Return zero vector on error
            return [0.0] * 768  # Gemini embeddings are 768 dimensions
    
    async def create_query_embedding(self, query: str) -> List[float]:
        """
        Create embedding for search query
        
        Args:
            query: Search query text
            
        Returns:
            Embedding vector
        """
        try:
            result = genai.embed_content(
                model=self.embedding_model,
                content=query,
                task_type="retrieval_query"
            )
            
            return result['embedding']
            
        except Exception as e:
            logger.error(f"Query embedding error: {e}")
            return [0.0] * 768


# Singleton instance
_gemini_service: Optional[GeminiService] = None


def get_gemini_service(
    api_key: str = None,
    model_name: str = "gemini-1.5-flash",
    embedding_model: str = "models/text-embedding-004"
) -> Optional[GeminiService]:
    """
    Get or create singleton GeminiService instance
    
    Args:
        api_key: Gemini API key
        model_name: Model name
        embedding_model: Embedding model name
        
    Returns:
        GeminiService instance or None if no API key
    """
    global _gemini_service
    
    if _gemini_service is None and api_key:
        _gemini_service = GeminiService(
            api_key=api_key,
            model_name=model_name,
            embedding_model=embedding_model
        )
    
    return _gemini_service
