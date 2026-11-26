import asyncio
from app.config import settings
from app.services.gemini_service import get_gemini_service

async def test():
    print(f"Testing Gemini API with key: {settings.gemini_api_key[:30]}...")
    
    try:
        service = get_gemini_service(
            settings.gemini_api_key,
            settings.gemini_model,
            settings.gemini_embedding_model
        )
        
        print("Sending test message...")
        response = ""
        async for chunk in service.stream_chat(
            "You are Echo, a helpful assistant.",
            "Say 'Hello, I am working!'",
            {}
        ):
            response += chunk
            print(chunk, end='', flush=True)
        
        print(f"\n\n✅ SUCCESS! Gemini API is working.")
        print(f"Full response: {response}")
        
    except Exception as e:
        print(f"\n\n❌ FAILED! Error: {e}")
        print(f"Error type: {type(e).__name__}")
        import traceback
        traceback.print_exc()

asyncio.run(test())
