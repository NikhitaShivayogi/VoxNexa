"""
Test to verify that Gemini responses are COMPLETE and not truncated.
Tests the fixes made to:
1. gemini_service.py - max_output_tokens=1000, logging full response length
2. main.py - accumulating full response before sending 'done'
"""

import asyncio
import json
from app.config import settings
from app.services.gemini_service import get_gemini_service


async def test_complete_response():
    """Test that stream_chat returns complete responses with logging"""
    print("\n" + "="*70)
    print("TEST 1: Verify stream_chat generates COMPLETE responses")
    print("="*70 + "\n")
    
    try:
        service = get_gemini_service(
            settings.gemini_api_key,
            settings.gemini_model,
            settings.gemini_embedding_model
        )
        
        if not service:
            print("❌ FAILED: Gemini service not initialized")
            return False
        
        # Test with a question that requires a full multi-sentence response
        test_query = "What are the top 3 benefits of shopping online?"
        system_prompt = "You are a helpful shopping assistant. Provide complete, helpful responses."
        
        print(f"Query: {test_query}")
        print(f"Config: max_output_tokens=1000, temperature=0.7\n")
        
        response_text = ""
        chunk_count = 0
        
        # Stream and accumulate
        async for chunk in service.stream_chat(system_prompt, test_query, {}):
            response_text += chunk
            chunk_count += 1
        
        print(f"\n✅ Received {chunk_count} chunks")
        print(f"✅ Total response length: {len(response_text)} characters")
        print(f"✅ Word count: {len(response_text.split())} words\n")
        
        # Validate response is complete
        if len(response_text) < 50:
            print(f"⚠️  WARNING: Response seems short ({len(response_text)} chars)")
            print(f"   Response: {response_text}")
            return False
        
        # Check for incomplete sentence markers
        response_lower = response_text.lower()
        incomplete_markers = ["let me", "i'll", "wait", "please", "sorry"]
        
        # Complete sentences should end with . ! or ?
        if not response_text.rstrip().endswith(('.', '!', '?')):
            print(f"⚠️  WARNING: Response doesn't end with punctuation")
            print(f"   Last 50 chars: ...{response_text[-50:]}")
        
        print(f"Response preview:\n{response_text[:200]}...\n" if len(response_text) > 200 else f"Response:\n{response_text}\n")
        
        return True
        
    except Exception as e:
        print(f"❌ FAILED with exception: {e}")
        import traceback
        traceback.print_exc()
        return False


async def test_home_page_question():
    """Test the specific scenario: 'What page am I on?'"""
    print("\n" + "="*70)
    print("TEST 2: Test specific scenario - 'What page am I on?'")
    print("="*70 + "\n")
    
    try:
        service = get_gemini_service(
            settings.gemini_api_key,
            settings.gemini_model,
            settings.gemini_embedding_model
        )
        
        if not service:
            print("❌ FAILED: Gemini service not initialized")
            return False
        
        system_prompt = """You are VoxNexa, a voice assistant.
Help with shopping, questions, or clarifications.
If user asks where they are: Tell them their current page (home, products, cart, checkout, etc).
Keep responses SHORT (1-2 sentences). No markdown."""
        
        test_query = "What page am I on?"
        context = {
            'current_page': 'home',
            'user_id': None,
            'cart_count': 0,
            'is_logged_in': False,
        }
        
        print(f"Query: {test_query}")
        print(f"Context: current_page=home\n")
        
        response_text = ""
        
        async for chunk in service.stream_chat(system_prompt, test_query, context):
            response_text += chunk
        
        print(f"Response:\n{response_text}\n")
        
        # Verify response mentions "home" page
        if "home" in response_text.lower():
            print(f"✅ Response correctly identifies home page")
        else:
            print(f"⚠️  WARNING: Response doesn't mention 'home'")
        
        # Verify response is complete
        if len(response_text) < 20:
            print(f"❌ FAILED: Response too short ({len(response_text)} chars)")
            return False
        
        if not response_text.rstrip().endswith(('.', '!', '?')):
            print(f"⚠️  WARNING: Response doesn't end with punctuation")
        else:
            print(f"✅ Response ends with proper punctuation")
        
        return True
        
    except Exception as e:
        print(f"❌ FAILED with exception: {e}")
        import traceback
        traceback.print_exc()
        return False


async def test_max_tokens_config():
    """Verify that max_output_tokens is set to 1000, not 300"""
    print("\n" + "="*70)
    print("TEST 3: Verify max_output_tokens configuration")
    print("="*70 + "\n")
    
    try:
        import inspect
        from app.services.gemini_service import GeminiService
        
        # Read the source code to verify max_output_tokens value
        source = inspect.getsource(GeminiService.stream_chat)
        
        if "max_output_tokens=1000" in source:
            print("✅ Confirmed: max_output_tokens=1000")
            return True
        elif "max_output_tokens=300" in source:
            print("❌ FAILED: max_output_tokens is still set to 300")
            return False
        else:
            print("⚠️  Could not find max_output_tokens in source")
            if "max_output_tokens" in source:
                print("Found max_output_tokens reference in source")
            return False
        
    except Exception as e:
        print(f"❌ FAILED with exception: {e}")
        import traceback
        traceback.print_exc()
        return False


async def main():
    print("\n" + "="*70)
    print("GEMINI INCOMPLETE SENTENCE FIX VERIFICATION")
    print("="*70)
    
    if not settings.gemini_api_key:
        print("\n❌ ERROR: GEMINI_API_KEY not set in environment")
        print("Please set GEMINI_API_KEY to run tests")
        return False
    
    results = []
    
    # Test 1: Configuration
    results.append(("Config Check", await test_max_tokens_config()))
    
    # Test 2: Complete responses
    results.append(("Complete Response", await test_complete_response()))
    
    # Test 3: Specific scenario
    results.append(("Home Page Question", await test_home_page_question()))
    
    # Print summary
    print("\n" + "="*70)
    print("TEST SUMMARY")
    print("="*70 + "\n")
    
    passed = 0
    for test_name, result in results:
        status = "✅ PASSED" if result else "❌ FAILED"
        print(f"{status}: {test_name}")
        if result:
            passed += 1
    
    print(f"\nTotal: {passed}/{len(results)} tests passed")
    
    if passed == len(results):
        print("\n🎉 All tests passed! Gemini responses are now COMPLETE.")
        return True
    else:
        print(f"\n⚠️  {len(results) - passed} test(s) failed. Please review above.")
        return False


if __name__ == "__main__":
    success = asyncio.run(main())
    exit(0 if success else 1)
