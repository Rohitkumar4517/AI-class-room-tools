"""Quiz router – generate, submit, auto-grade, leaderboard"""

import json
from datetime import datetime
from typing import List, Literal, Optional

from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel

from ai_modules.gemini_service import generate_quiz
from ai_modules.quiz_bank import get_fallback_questions
from config.database import quizzes_collection, users_collection
from utils.auth import get_current_user, get_current_user_optional

router = APIRouter()

# ── collections ──────────────────────────────────────────────────
try:
    from config.database import quiz_submissions_collection
except ImportError:
    from config.database import quizzes_collection as quiz_submissions_collection  # fallback


# ── request models ───────────────────────────────────────────────

class QuizGenerateRequest(BaseModel):
    subject: str
    chapter: str
    difficulty: Literal["Easy", "Medium", "Hard"] = "Medium"
    question_types: List[str] = ["MCQ", "True/False", "Short Answer"]
    num_questions: int = 10
    context_text: Optional[str] = ""


class SubmitAnswerItem(BaseModel):
    question_index: int
    student_answer: str


class QuizSubmitRequest(BaseModel):
    quiz_id: str
    answers: List[SubmitAnswerItem]


# ── endpoints ────────────────────────────────────────────────────

@router.post("/generate", summary="Generate quiz")
async def api_generate_quiz(
    req: QuizGenerateRequest,
    current_user: Optional[dict] = Depends(get_current_user_optional),
):
    source = "ai"
    questions = await generate_quiz(
        subject=req.subject,
        chapter=req.chapter,
        difficulty=req.difficulty,
        question_types=req.question_types,
        num_questions=req.num_questions,
        context_text=req.context_text or "",
    )

    # If AI failed (quota exceeded, network error, etc.) fall back to built-in quiz bank
    if not questions or ("error" in questions[0]):
        questions = get_fallback_questions(
            subject=req.subject,
            chapter=req.chapter,
            difficulty=req.difficulty,
            num_questions=req.num_questions,
            question_types=req.question_types,
        )
        source = "quiz_bank"

    if not questions:
        raise HTTPException(status_code=500, detail="Could not generate quiz. Please try a different topic.")

    quiz_doc = {
        "teacher_id": str(current_user["_id"]) if current_user else "guest",
        "teacher_name": current_user.get("name") if current_user else "Guest",
        "subject": req.subject,
        "chapter": req.chapter,
        "difficulty": req.difficulty,
        "question_types": req.question_types,
        "questions": questions,
        "source": source,
        "created_at": datetime.utcnow(),
    }
    result = await quizzes_collection.insert_one(quiz_doc)
    return {
        "status": "success",
        "quiz_id": str(result.inserted_id),
        "subject": req.subject,
        "chapter": req.chapter,
        "num_questions": len(questions),
        "questions": questions,
        "source": source,
    }


@router.get("/list", summary="List available quizzes")
async def list_quizzes(current_user: Optional[dict] = Depends(get_current_user_optional)):
    quizzes = await quizzes_collection.find(
        {}, {"questions.correct_answer": 0, "questions.explanation": 0}  # hide answers from listing
    ).sort("created_at", -1).to_list(length=50)
    for q in quizzes:
        q["_id"] = str(q["_id"])
    return {"quizzes": quizzes}


@router.get("/{quiz_id}", summary="Get a quiz (answers hidden for students/guests)")
async def get_quiz(quiz_id: str, current_user: Optional[dict] = Depends(get_current_user_optional)):
    try:
        quiz = await quizzes_collection.find_one({"_id": ObjectId(quiz_id)})
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid quiz ID")

    if not quiz:
        raise HTTPException(status_code=404, detail="Quiz not found")

    quiz["_id"] = str(quiz["_id"])

    # Hide answers for students and guests
    is_teacher = current_user and current_user.get("role") in ("teacher", "admin")
    if not is_teacher:
        for q in quiz.get("questions", []):
            q.pop("correct_answer", None)
            q.pop("explanation", None)

    return quiz


@router.post("/submit", summary="Submit quiz answers and get score")
async def submit_quiz(req: QuizSubmitRequest, current_user: Optional[dict] = Depends(get_current_user_optional)):
    try:
        quiz = await quizzes_collection.find_one({"_id": ObjectId(req.quiz_id)})
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid quiz ID")

    if not quiz:
        raise HTTPException(status_code=404, detail="Quiz not found")

    questions = quiz.get("questions", [])
    total = len(questions)
    correct = 0
    graded = []

    for item in req.answers:
        idx = item.question_index
        if idx < 0 or idx >= total:
            continue
        q = questions[idx]
        expected = str(q.get("correct_answer", "")).strip().lower()
        given = str(item.student_answer).strip().lower()

        # Flexible matching: accept first letter for MCQ
        is_correct = given == expected or (len(given) == 1 and given == expected[:1].lower())
        if is_correct:
            correct += 1

        graded.append({
            "question": q.get("question"),
            "student_answer": item.student_answer,
            "correct_answer": q.get("correct_answer"),
            "explanation": q.get("explanation", ""),
            "is_correct": is_correct,
        })

    score_pct = round((correct / total) * 100, 1) if total else 0
    student_id = str(current_user["_id"]) if current_user else "guest"
    student_name = current_user.get("name") if current_user else "Guest Student"

    submission = {
        "quiz_id": req.quiz_id,
        "student_id": student_id,
        "student_name": student_name,
        "subject": quiz.get("subject"),
        "answers": graded,
        "score": correct,
        "total": total,
        "score_percent": score_pct,
        "submitted_at": datetime.utcnow(),
    }
    await quiz_submissions_collection.insert_one(submission)

    return {
        "status": "success",
        "score": correct,
        "total": total,
        "score_percent": score_pct,
        "grade": "A" if score_pct >= 90 else "B" if score_pct >= 75 else "C" if score_pct >= 60 else "D" if score_pct >= 40 else "F",
        "graded_answers": graded,
    }


@router.get("/leaderboard/{quiz_id}", summary="Leaderboard for a quiz")
async def leaderboard(quiz_id: str, current_user: Optional[dict] = Depends(get_current_user_optional)):
    results = await quiz_submissions_collection.find(
        {"quiz_id": quiz_id},
        {"_id": 0, "answers": 0},
    ).sort("score_percent", -1).to_list(length=50)

    ranked = []
    for i, r in enumerate(results, 1):
        ranked.append({
            "rank": i,
            "student_name": r.get("student_name", "Student"),
            "score": r.get("score"),
            "total": r.get("total"),
            "score_percent": r.get("score_percent"),
            "submitted_at": str(r.get("submitted_at", "")),
        })
    return {"leaderboard": ranked}
