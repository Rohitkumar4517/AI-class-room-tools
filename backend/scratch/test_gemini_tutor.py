import asyncio
import sys
sys.path.insert(0, './backend')
from ai_modules.gemini_service import rag_chat

async def test_live_gemini_questions():
    questions = [
        "What is Java Programming?",
        "Difference between RAM and ROM?",
        "Explain Dijkstra Algorithm"
    ]
    
    print("--- STARTING LIVE GEMINI TUTOR VERIFICATION ---")
    
    for i, q in enumerate(questions):
        print(f"\n==========================================")
        print(f"[Test {i+1}] Querying Live Gemini: '{q}'")
        print(f"==========================================")
        try:
            result = await rag_chat(
                user_message=q,
                context_chunks=[],
                chat_history=[],
                language="English"
            )
            print("Response Status: SUCCESS")
            print("Sources Used:", result.get("sources_used"))
            print("Confidence:", result.get("confidence"))
            print("\nAnswer Snippet:")
            print("\n".join(result.get("answer").split("\n")[:12]))
            print("------------------------------------------")
            
            # Simple assertions to ensure the responses are valid, live, and not fallback/notice messages
            answer = result.get("answer")
            assert "System Notice (Offline)" not in answer, "Chatbot is stuck in fallback/offline mode!"
            assert "System Error" not in answer, "An unexpected system error occurred!"
            assert len(answer.strip()) > 100, "Answer is too short or empty!"
            
        except Exception as e:
            print(f"Test {i+1} FAILED with exception: {e}")
            raise e

    print("\nSUCCESS: All live Gemini Tutor validation tests completed and verified successfully!")

if __name__ == "__main__":
    asyncio.run(test_live_gemini_questions())
