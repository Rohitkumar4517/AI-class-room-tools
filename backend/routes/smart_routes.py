from fastapi import APIRouter, HTTPException, Depends
from models.schemas import NoteUpload
from ai_modules.gemini_service import generate_summary, chat_interaction, generate_quiz

router = APIRouter()

@router.post("/generate-notes")
async def api_generate_notes(payload: NoteUpload):
    try:
        summary = await generate_summary(payload.content)
        return {"status": "success", "summary": summary}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/generate-quiz")
async def api_generate_quiz(payload: NoteUpload):
    try:
        quiz = await generate_quiz(payload.content)
        return {"status": "success", "quiz": quiz}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/chat")
async def api_chat(prompt: str, context: str = ""):
    try:
        response = await chat_interaction(context, prompt)
        return {"status": "success", "response": response}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
