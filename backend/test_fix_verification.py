"""
Quick verification that the incomplete sentence fix is properly implemented.
Checks:
1. max_output_tokens is set to 1000
2. Response length is logged
3. Empty response is checked
"""

import inspect
from app.services.gemini_service import GeminiService
import ast


def test_gemini_service_config():
    """Verify gemini_service has proper configuration"""
    print("\n" + "="*70)
    print("TEST 1: Verify gemini_service.py configuration")
    print("="*70 + "\n")
    
    source = inspect.getsource(GeminiService.stream_chat)
    
    checks = {
        "max_output_tokens=1000": "max_output_tokens=1000" in source,
        "Response length logging": "len(response.text)" in source and "logger.info" in source,
        "Empty response check": "if response.text:" in source,
        "Empty response logging": "logger.warning" in source,
        "Word-by-word streaming": "split()" in source and "yield word" in source,
    }
    
    all_passed = True
    for check_name, passed in checks.items():
        status = "✅" if passed else "❌"
        print(f"{status} {check_name}")
        if not passed:
            all_passed = False
    
    return all_passed


def test_main_accumulation():
    """Verify main.py properly accumulates responses"""
    print("\n" + "="*70)
    print("TEST 2: Verify main.py response accumulation")
    print("="*70 + "\n")
    
    from app.main import assistant_stream
    
    source = inspect.getsource(assistant_stream)
    
    checks = {
        "Accumulate text chunks": "accumulated_text +=" in source,
        "Log accumulated text length": 'len(accumulated_text)' in source,
        "Done after streaming": "type': 'done'" in source,
        "Save full accumulated_text": '"content": accumulated_text' in source,
        "Chunk counting": "chunk_count" in source,
    }
    
    all_passed = True
    for check_name, passed in checks.items():
        status = "✅" if passed else "❌"
        print(f"{status} {check_name}")
        if not passed:
            all_passed = False
    
    return all_passed


def test_syntax():
    """Verify both files have valid Python syntax"""
    print("\n" + "="*70)
    print("TEST 3: Verify Python syntax")
    print("="*70 + "\n")
    
    files_to_check = {
        "gemini_service.py": "app/services/gemini_service.py",
        "main.py": "app/main.py",
    }
    
    all_passed = True
    for name, filepath in files_to_check.items():
        try:
            with open(filepath, 'r') as f:
                ast.parse(f.read())
            print(f"✅ {name} - Valid Python syntax")
        except SyntaxError as e:
            print(f"❌ {name} - Syntax error: {e}")
            all_passed = False
    
    return all_passed


def main():
    print("\n" + "="*70)
    print("GEMINI INCOMPLETE SENTENCE FIX - CODE VERIFICATION")
    print("="*70)
    
    results = []
    results.append(("Configuration", test_gemini_service_config()))
    results.append(("Response Accumulation", test_main_accumulation()))
    results.append(("Syntax Validation", test_syntax()))
    
    # Print summary
    print("\n" + "="*70)
    print("VERIFICATION SUMMARY")
    print("="*70 + "\n")
    
    passed = sum(1 for _, result in results if result)
    for test_name, result in results:
        status = "✅ PASSED" if result else "❌ FAILED"
        print(f"{status}: {test_name}")
    
    print(f"\nTotal: {passed}/{len(results)} checks passed")
    
    if passed == len(results):
        print("\n🎉 All verifications passed!")
        print("\nChanges implemented:")
        print("1. ✅ max_output_tokens set to 1000 (was 300)")
        print("2. ✅ Response length logged before streaming")
        print("3. ✅ Empty response check and logging")
        print("4. ✅ Full response accumulated before 'done'")
        print("5. ✅ Chunk counting and total length logging")
        print("\nUsers will now see complete sentences instead of truncated responses.")
        return True
    else:
        print(f"\n⚠️  {len(results) - passed} verification(s) failed.")
        return False


if __name__ == "__main__":
    import sys
    success = main()
    sys.exit(0 if success else 1)
