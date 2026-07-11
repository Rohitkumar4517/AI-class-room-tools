"""
Chat router – RAG-powered classroom chatbot using Gemini
Supports:
  1. General Gemini chat (no PDF)
  2. PDF Upload → extract text → chunk → store in memory
  3. RAG chat grounded strictly in the uploaded PDF
"""

import uuid
import io
from datetime import datetime
from typing import List, Literal, Optional

from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from pydantic import BaseModel

from ai_modules.gemini_service import rag_chat
from config.database import notes_collection, chat_sessions_collection
from utils.auth import get_current_user, get_current_user_optional

router = APIRouter()

# ── In-memory PDF session store ───────────────────────────────────────────────
# Maps  pdf_session_id -> { "filename": str, "chunks": [str], "created_at": datetime }
_pdf_sessions: dict[str, dict] = {}

MAX_CHUNK_CHARS = 1500   # characters per chunk
CHUNK_OVERLAP   = 200    # overlap between consecutive chunks


# ── Helpers ───────────────────────────────────────────────────────────────────

# We import _extract_text_from_pdf directly from routes.notes_routes to reuse the highly robust
# text extraction + Gemini OCR + local Tesseract OCR fallbacks for scanned documents.

def _chunk_text(text: str, chunk_size: int = MAX_CHUNK_CHARS, overlap: int = CHUNK_OVERLAP) -> list[str]:
    """Split text into overlapping chunks for RAG retrieval."""
    chunks = []
    start = 0
    while start < len(text):
        end = min(start + chunk_size, len(text))
        chunk = text[start:end].strip()
        if chunk:
            chunks.append(chunk)
        if end == len(text):
            break
        start += chunk_size - overlap
    return chunks


def _simple_retrieve(query: str, chunks: list[str], top_k: int = 5) -> list[str]:
    """
    Keyword-based retrieval (no vector DB needed).
    Scores each chunk by how many query words appear in it.
    Falls back to top_k sequential chunks if no match.
    """
    query_words = set(query.lower().split())
    scored = []
    for chunk in chunks:
        chunk_lower = chunk.lower()
        score = sum(1 for w in query_words if w in chunk_lower)
        scored.append((score, chunk))

    # sort descending by score
    scored.sort(key=lambda x: x[0], reverse=True)
    top = [c for _, c in scored[:top_k]]

    # if no keyword match at all, return first top_k chunks as context
    if all(s == 0 for s, _ in scored[:top_k]):
        top = chunks[:top_k]

    return top


# ── Models ────────────────────────────────────────────────────────────────────

class ChatRequest(BaseModel):
    message: str
    note_ids: Optional[List[str]] = []
    language: Literal["English", "Hindi"] = "English"
    session_id: Optional[str] = None
    pdf_session_id: Optional[str] = None   # NEW: RAG from uploaded PDF


# ── Routes ────────────────────────────────────────────────────────────────────

@router.post("/upload-pdf", summary="Upload a PDF for RAG-based Q&A")
async def upload_pdf_for_rag(
    file: UploadFile = File(...),
    current_user: Optional[dict] = Depends(get_current_user_optional),
):
    """
    Accept a PDF file, extract text, chunk it, store in session memory.
    Returns a pdf_session_id to reference in subsequent /query calls.
    """
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are supported.")

    content = await file.read()
    if len(content) > 20 * 1024 * 1024:  # 20 MB limit
        raise HTTPException(status_code=413, detail="PDF too large. Max 20 MB.")

    try:
        from routes.notes_routes import _extract_text_from_pdf
        text = await _extract_text_from_pdf(content)
    except Exception as e:
        raise HTTPException(
            status_code=422,
            detail=f"Could not extract text from this PDF. {e}"
        )

    if not text.strip():
        raise HTTPException(
            status_code=422,
            detail="Could not extract text from this PDF. It may be image-only (scanned). Try uploading a text-based PDF."
        )

    # Clean up stale/old PDF sessions (> 2 hours) to avoid memory leaks
    now = datetime.utcnow()
    stale_sessions = [
        sid for sid, sess in _pdf_sessions.items()
        if (now - sess["created_at"]).total_seconds() > 7200
    ]
    for sid in stale_sessions:
        try:
            del _pdf_sessions[sid]
        except KeyError:
            pass

    chunks = _chunk_text(text)
    pdf_session_id = str(uuid.uuid4())

    _pdf_sessions[pdf_session_id] = {
        "filename": file.filename,
        "full_text": text[:3000],   # first 3000 chars for preview
        "chunks": chunks,
        "page_count": len(text.split("\f")) if "\f" in text else 1,
        "word_count": len(text.split()),
        "created_at": datetime.utcnow(),
        "user_id": str(current_user["_id"]) if current_user else "guest",
    }

    return {
        "pdf_session_id": pdf_session_id,
        "filename": file.filename,
        "chunks": len(chunks),
        "word_count": len(text.split()),
        "preview": text[:500].strip(),
        "message": f"PDF '{file.filename}' uploaded and ready. Ask me anything about it!",
    }


@router.delete("/pdf-session/{pdf_session_id}", summary="Clear an uploaded PDF session")
async def clear_pdf_session(pdf_session_id: str):
    if pdf_session_id in _pdf_sessions:
        del _pdf_sessions[pdf_session_id]
    return {"status": "success", "message": "PDF session cleared."}


@router.get("/pdf-session/{pdf_session_id}", summary="Get PDF session info")
async def get_pdf_session(pdf_session_id: str):
    session = _pdf_sessions.get(pdf_session_id)
    if not session:
        raise HTTPException(status_code=404, detail="PDF session not found or expired.")
    return {
        "filename": session["filename"],
        "chunks": len(session["chunks"]),
        "word_count": session["word_count"],
        "preview": session["full_text"][:500],
    }


@router.post("/query", summary="Ask the AI tutor a question (supports PDF RAG mode)")
async def chat_query(
    req: ChatRequest,
    current_user: Optional[dict] = Depends(get_current_user_optional),
):
    if not req.message.strip():
        raise HTTPException(status_code=400, detail="Message cannot be empty")

    # ── load chat history ─────────────────────────────────────────
    history = []
    session_doc = None
    if req.session_id and chat_sessions_collection is not None:
        try:
            session_doc = await chat_sessions_collection.find_one({"_id": ObjectId(req.session_id)})
            if session_doc:
                history = session_doc.get("messages", [])[-12:]
        except Exception:
            pass

    # ── determine context source ──────────────────────────────────
    context_chunks = []
    pdf_mode = False
    pdf_filename = None

    if req.pdf_session_id and req.pdf_session_id in _pdf_sessions:
        # ── PDF RAG MODE ──────────────────────────────────────────
        pdf_data = _pdf_sessions[req.pdf_session_id]
        pdf_filename = pdf_data["filename"]
        retrieved = _simple_retrieve(req.message, pdf_data["chunks"], top_k=6)
        context_chunks = [f"[From PDF: {pdf_filename}]\n{chunk}" for chunk in retrieved]
        pdf_mode = True

    elif req.note_ids:
        # ── Notes RAG MODE ────────────────────────────────────────
        for nid in req.note_ids:
            try:
                note = await notes_collection.find_one(
                    {"_id": ObjectId(nid)},
                    {"extracted_text": 1, "filename": 1},
                )
                if note and note.get("extracted_text"):
                    chunk = f"[Source: {note.get('filename', 'unknown')}]\n{note['extracted_text'][:4000]}"
                    context_chunks.append(chunk)
            except Exception:
                pass
    else:
        # ── General Mode: No note/PDF context loaded ──────────────────────────
        pass

    # ── call Gemini RAG ───────────────────────────────────────────
    result = await rag_chat(
        user_message=req.message,
        context_chunks=context_chunks,
        chat_history=history,
        language=req.language,
        strict_pdf_mode=pdf_mode,
        pdf_filename=pdf_filename,
    )

    # ── persist conversation ──────────────────────────────────────
    new_messages = [
        {"role": "user", "content": req.message, "timestamp": datetime.utcnow()},
        {"role": "assistant", "content": result["answer"], "timestamp": datetime.utcnow()},
    ]

    if chat_sessions_collection is not None:
        if session_doc:
            await chat_sessions_collection.update_one(
                {"_id": session_doc["_id"]},
                {"$push": {"messages": {"$each": new_messages}}, "$set": {"last_active": datetime.utcnow()}},
            )
            session_id = str(session_doc["_id"])
        else:
            new_session = {
                "user_id": str(current_user["_id"]) if current_user else "guest",
                "user_name": current_user.get("name") if current_user else "Guest Student",
                "messages": new_messages,
                "created_at": datetime.utcnow(),
                "last_active": datetime.utcnow(),
            }
            ins = await chat_sessions_collection.insert_one(new_session)
            session_id = str(ins.inserted_id)
    else:
        session_id = None

    return {
        "answer": result["answer"],
        "sources_used": result["sources_used"],
        "confidence": result["confidence"],
        "language": req.language,
        "session_id": session_id,
        "pdf_mode": pdf_mode,
        "pdf_filename": pdf_filename,
    }


@router.get("/history", summary="Get chat history for current user")
async def chat_history(current_user: dict = Depends(get_current_user)):
    if chat_sessions_collection is None:
        return {"sessions": []}
    sessions = await chat_sessions_collection.find(
        {"user_id": str(current_user["_id"])},
        {"messages": {"$slice": -4}},
    ).sort("last_active", -1).to_list(length=20)
    for s in sessions:
        s["_id"] = str(s["_id"])
    return {"sessions": sessions}


@router.delete("/session/{session_id}", summary="Clear a chat session")
async def clear_session(session_id: str, current_user: dict = Depends(get_current_user)):
    if chat_sessions_collection is None:
        return {"status": "ok"}
    try:
        await chat_sessions_collection.delete_one(
            {"_id": ObjectId(session_id), "user_id": str(current_user["_id"])}
        )
    except Exception:
        pass
    return {"status": "success", "message": "Session cleared"}
