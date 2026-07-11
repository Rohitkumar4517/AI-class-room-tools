import sys
sys.path.insert(0, './backend')
from ai_modules.gemini_service import generate_local_general_answer

print("--- TESTING OFFLINE GENERAL KNOWLEDGE ENCYCLOPEDIA ---")

# 1. Test RAM vs ROM
print("\n[Test 1] Query: Difference between RAM and ROM")
ans1 = generate_local_general_answer("Difference between RAM and ROM", "English")
print("Answer Snippet:")
print("\n".join(ans1.split("\n")[:10]))
assert "Difference between RAM and ROM" in ans1, "Failed to match detailed RAM vs ROM article"
assert "Volatile" in ans1, "Failed to extract core article content"

# 2. Test RAM vs ROM (Hindi)
print("\n[Test 2] Query: Difference between RAM and ROM (Hindi)")
ans2 = generate_local_general_answer("Difference between RAM and ROM", "Hindi")
print("Answer Snippet:")
print("\n".join(ans2.split("\n")[:10]))
assert "RAM और ROM में अंतर" in ans2, "Failed to match Hindi RAM vs ROM article"
assert "अस्थाई" in ans2, "Failed to extract Hindi content"

# 3. Test Single Term Definition: Recursion
print("\n[Test 3] Query: Explain recursion in programming")
ans3 = generate_local_general_answer("Explain recursion in programming", "English")
print("Answer Snippet:")
print("\n".join(ans3.split("\n")[:10]))
assert "Recursion" in ans3, "Failed to extract recursion definition"

# 4. Test Single Term Definition (Hindi): CPU
print("\n[Test 4] Query: What is CPU? (Hindi)")
ans4 = generate_local_general_answer("What is CPU?", "Hindi")
print("Answer Snippet:")
print("\n".join(ans4.split("\n")[:10]))
assert "सीपीयू" in ans4 or "CPU" in ans4, "Failed to extract CPU definition in Hindi"

# 5. Test Default Fallback Guide
print("\n[Test 5] Query: Unknown gibberish or complex topic")
ans5 = generate_local_general_answer("How to fly a rocket to mars?", "English")
print("Answer Snippet:")
print("\n".join(ans5.split("\n")[:10]))
assert "I apologize" in ans5, "Failed to fall back to default rich guide"

print("\nALL OFFLINE GENERAL KNOWLEDGE TESTS PASSED SUCCESSFULLY!")
