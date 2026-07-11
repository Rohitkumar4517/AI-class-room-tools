"""
Notes router – upload PDF/DOCX/PPTX/TXT/MP4/YouTube, extract text, summarise, flashcards
"""

import io
import os
import re
import subprocess
import tempfile
import uuid
from datetime import datetime
from typing import Literal, Optional

from bson import ObjectId
from fastapi import APIRouter, Body, Depends, File, HTTPException, Query, UploadFile, status
from pydantic import BaseModel

from ai_modules.gemini_service import generate_flashcards, generate_summary, perform_ocr_on_image
from config.database import notes_collection
from utils.auth import get_current_user, get_current_user_optional

router = APIRouter()

ALLOWED_DOC_TYPES = {
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "text/plain",
    "text/markdown",
}
ALLOWED_VIDEO_TYPES = {
    "video/mp4",
    "video/quicktime",
    "video/mpeg",
    "video/x-msvideo",
}
ALLOWED_DOC_EXTS = (".pdf", ".docx", ".doc", ".pptx", ".ppt", ".txt", ".md")
ALLOWED_VIDEO_EXTS = (".mp4", ".mov", ".mpeg", ".avi")

MAX_DOC_BYTES = 20 * 1024 * 1024    # 20 MB
MAX_VIDEO_BYTES = 200 * 1024 * 1024  # 200 MB


# ── text extractors ───────────────────────────────────────────────

def _is_scrambled_gibberish(text: str) -> bool:
    """
    Check if the extracted text consists of scrambled gibberish characters
    (commonly caused by custom fonts or incorrect character mapping in PDFs).
    """
    if not text or len(text.strip()) < 100:
        return False

    import re
    # If Devanagari characters are present, it is Hindi and not scrambled
    if re.search(r'[\u0900-\u097F]', text):
        return False

    common_words = {
        "the", "be", "to", "of", "and", "a", "in", "that", "have", "i", "it", "for", "not", "on", "with", "he", "as", "you", "do", "at", 
        "this", "but", "his", "by", "from", "they", "we", "say", "her", "she", "or", "an", "will", "my", "one", "all", "would", "there", "their", "what", 
        "so", "up", "out", "if", "about", "who", "get", "which", "go", "me", "when", "make", "can", "like", "time", "no", "just", "him", "know", "take", 
        "people", "into", "year", "your", "good", "some", "could", "them", "see", "other", "than", "then", "now", "look", "only", "come", "its", "over", "think", "also",
        "back", "after", "use", "two", "how", "our", "work", "first", "well", "way", "even", "new", "want", "because", "any", "these", "give", "day", "most", "us",
        "are", "is", "was", "were", "been", "has", "had", "did", "does", "done", "doing", "will", "would", "should", "could", "may", "might", "must",
        "graph", "graphs", "node", "nodes", "vertex", "vertices", "edge", "edges", "tree", "trees", "data", "algorithm", "algorithms", "structure", "structures",
        "computer", "science", "programming", "code", "software", "system", "systems", "network", "networks", "linear", "directed", "undirected",
        # Transliterated Hindi
        "hai", "ko", "aur", "se", "ka", "ki", "ek", "par", "bhi", "ne", "liye", "tha", "thi", "the"
    }

    words = re.findall(r'\b[a-z]+\b', text.lower())
    if not words:
        return True

    match_count = sum(1 for w in words if w in common_words)
    ratio = match_count / len(words)

    # Standard English/transliterated text has > 30% common words.
    # Scrambled text maps to wrong characters (e.g. "dampree of Vi ad? 3G pho Wat...") and has extremely low ratios.
    if len(words) >= 15 and ratio < 0.25:
        return True

    return False


async def _extract_text_from_pdf(data: bytes) -> str:
    try:
        import fitz  # PyMuPDF
        doc = fitz.open(stream=data, filetype="pdf")
        text = "\n".join(page.get_text() for page in doc)

        if (not text.strip() or _is_scrambled_gibberish(text)) and len(doc) > 0:
            print("Selectable text is empty or scrambled gibberish. Performing high-fidelity OCR fallback...")
            ocr_pages = []
            try:
                for i in range(min(10, len(doc))):
                    page = doc[i]
                    pix = page.get_pixmap(dpi=150)
                    img_bytes = pix.tobytes("png")
                    page_text = await perform_ocr_on_image(img_bytes)
                    if page_text:
                        ocr_pages.append(f"[Page {i+1}]\n{page_text}")
                text = "\n\n".join(ocr_pages)
            except Exception as e:
                print(f"Gemini OCR failed: {e}. Falling back to local Tesseract OCR...")
                ocr_pages = []
                try:
                    import pytesseract
                    from PIL import Image
                    for i in range(min(15, len(doc))):
                        page = doc[i]
                        pix = page.get_pixmap(dpi=150)
                        img_bytes = pix.tobytes("png")
                        image = Image.open(io.BytesIO(img_bytes))
                        page_text = pytesseract.image_to_string(image)
                        if page_text.strip():
                            ocr_pages.append(f"[Page {i+1}]\n{page_text}")
                    text = "\n\n".join(ocr_pages)
                except Exception as t_err:
                    print(f"Local Tesseract OCR fallback failed: {t_err}")
                    raise e

        return text
    except ImportError:
        pass
    try:
        import pdfplumber
        with pdfplumber.open(io.BytesIO(data)) as pdf:
            return "\n".join(p.extract_text() or "" for p in pdf.pages)
    except ImportError:
        pass
    raise HTTPException(status_code=500, detail="PDF parser not installed. Run: pip install PyMuPDF")


def _extract_text_from_docx(data: bytes) -> str:
    try:
        from docx import Document
        doc = Document(io.BytesIO(data))
        return "\n".join(p.text for p in doc.paragraphs if p.text.strip())
    except ImportError:
        raise HTTPException(status_code=500, detail="python-docx not installed. Run: pip install python-docx")


def _extract_text_from_pptx(data: bytes) -> str:
    try:
        # pyrefly: ignore [missing-import]
        from pptx import Presentation
        prs = Presentation(io.BytesIO(data))
        text_parts = []

        def _extract_text_from_shape(shape) -> list:
            texts = []
            
            # 1. Text Frame
            if hasattr(shape, "has_text_frame") and shape.has_text_frame:
                if shape.text_frame:
                    for paragraph in shape.text_frame.paragraphs:
                        p_text = paragraph.text.strip() if paragraph.text else ""
                        if p_text:
                            texts.append(p_text)
                            
            # 2. Table
            if hasattr(shape, "has_table") and shape.has_table:
                table = shape.table
                for row in table.rows:
                    for cell in row.cells:
                        if cell.text_frame:
                            for paragraph in cell.text_frame.paragraphs:
                                p_text = paragraph.text.strip() if paragraph.text else ""
                                if p_text:
                                    texts.append(p_text)
                        else:
                            c_text = cell.text.strip() if cell.text else ""
                            if c_text:
                                texts.append(c_text)

            # 3. Group / Nested shapes
            if hasattr(shape, "shapes"):
                for sub_shape in shape.shapes:
                    texts.extend(_extract_text_from_shape(sub_shape))
                    
            # 4. Fallback if shape itself has direct text and we retrieved nothing else
            if not texts and hasattr(shape, "text") and isinstance(shape.text, str) and shape.text.strip():
                texts.append(shape.text.strip())
                
            return texts

        for slide_idx, slide in enumerate(prs.slides):
            slide_texts = []
            for shape in slide.shapes:
                slide_texts.extend(_extract_text_from_shape(shape))
            
            # Speaker notes
            if hasattr(slide, "notes_slide") and slide.notes_slide:
                notes_slide = slide.notes_slide
                if hasattr(notes_slide, "notes_text_frame") and notes_slide.notes_text_frame:
                    notes_text = notes_slide.notes_text_frame.text.strip() if notes_slide.notes_text_frame.text else ""
                    if notes_text:
                        slide_texts.append(f"[Speaker Notes: {notes_text}]")
            
            if slide_texts:
                text_parts.append(f"--- Slide {slide_idx + 1} ---\n" + "\n".join(slide_texts))
                
        return "\n\n".join(text_parts)
    except ImportError:
        raise HTTPException(status_code=500, detail="python-pptx not installed. Run: pip install python-pptx")


def _extract_text_from_video(video_path: str) -> str:
    """
    Transcribe an MP4 / video file using OpenAI Whisper.
    Requires ffmpeg to be available on PATH for audio extraction.
    """
    try:
        import static_ffmpeg
        static_ffmpeg.add_paths()
    except Exception as e:
        print(f"Warning: static_ffmpeg failed to initialize: {e}")

    try:
        import whisper
        print(f"Loading Whisper model for transcription of: {video_path}")
        model = whisper.load_model("base")   # tiny/base/small trade speed vs quality

        # Extract audio to a temp WAV using ffmpeg, fallback to direct if ffmpeg missing
        wav_path = video_path.rsplit(".", 1)[0] + "_audio.wav"
        try:
            subprocess.run(
                ["ffmpeg", "-y", "-i", video_path, "-vn", "-acodec", "pcm_s16le",
                 "-ar", "16000", "-ac", "1", wav_path],
                check=True, capture_output=True
            )
            audio_file = wav_path
        except (subprocess.CalledProcessError, FileNotFoundError):
            # ffmpeg not available – pass video directly to whisper
            audio_file = video_path

        print("Transcribing audio with Whisper…")
        result = model.transcribe(audio_file, fp16=False)
        transcript = result.get("text", "").strip()

        # Cleanup temp WAV
        try:
            if os.path.exists(wav_path):
                os.remove(wav_path)
        except Exception:
            pass

        return transcript
    except ImportError:
        raise HTTPException(
            status_code=500,
            detail="openai-whisper not installed. Run: pip install openai-whisper"
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Video transcription failed: {e}")


def _extract_youtube_transcript(url: str) -> str:
    """
    Extract transcript from a YouTube video URL using youtube-transcript-api.
    Supports both english and auto-generated captions.
    """
    try:
        from youtube_transcript_api import YouTubeTranscriptApi, TranscriptsDisabled, NoTranscriptFound

        # Extract video ID from URL
        vid_id = None
        patterns = [
            r"(?:youtube\.com/watch\?v=|youtu\.be/|youtube\.com/embed/)([a-zA-Z0-9_-]{11})",
            r"youtube\.com/shorts/([a-zA-Z0-9_-]{11})",
        ]
        for pattern in patterns:
            m = re.search(pattern, url)
            if m:
                vid_id = m.group(1)
                break

        if not vid_id:
            raise HTTPException(status_code=400, detail="Invalid YouTube URL – could not extract video ID.")

        api = YouTubeTranscriptApi()
        # Try English first, then any available transcript
        try:
            transcript_list = api.fetch(vid_id, languages=["en"])
        except Exception:
            try:
                transcripts = api.list(vid_id)
                generated = transcripts.find_generated_transcript(["en", "hi", "auto"])
                transcript_list = generated.fetch()
            except Exception:
                transcripts = api.list(vid_id)
                first = next(iter(transcripts))
                transcript_list = first.fetch()

        # Join transcript text
        full_text = " ".join(
            (item.text if hasattr(item, "text") else item.get("text", ""))
            for item in transcript_list
        )
        return full_text.strip()

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=400,
            detail=f"Could not fetch YouTube transcript. The video may have disabled captions or be private. Error: {e}"
        )


async def _extract_text(content_type: str, data: bytes, filename: str = "", video_path: str = "") -> str:
    content_type = (content_type or "").lower()
    filename = (filename or "").lower()

    if "pdf" in content_type or filename.endswith(".pdf"):
        return await _extract_text_from_pdf(data)
    if "wordprocessingml" in content_type or content_type == "application/msword" or filename.endswith((".docx", ".doc")):
        return _extract_text_from_docx(data)
    if "presentationml" in content_type or filename.endswith((".pptx", ".ppt")):
        return _extract_text_from_pptx(data)
    if any(v in content_type for v in ["video/", "mp4", "quicktime"]) or filename.endswith((".mp4", ".mov", ".avi", ".mpeg")):
        if video_path:
            return _extract_text_from_video(video_path)
        raise HTTPException(status_code=400, detail="Video path not available for transcription.")
    # plain text / markdown
    return data.decode("utf-8", errors="replace")


# ── on-demand text helper ──────────────────────────────────────────

async def _get_or_extract_text(note: dict) -> str:
    """
    Get cached extracted text, or load the file from disk and perform OCR/extraction on-demand.
    Caches the result in MongoDB to avoid repeat OCR API calls.
    """
    text = note.get("extracted_text", "")
    if text and text.strip():
        return text

    file_path = note.get("file_path")
    if not file_path:
        raise HTTPException(status_code=400, detail="No text has been extracted, and original file reference is missing.")

    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    abs_file_path = os.path.join(base_dir, file_path)

    if not os.path.exists(abs_file_path):
        raise HTTPException(status_code=404, detail="Original file not found on server.")

    try:
        content_type = note.get("content_type") or ""
        filename = note.get("filename", "")
        is_video = any(v in content_type.lower() for v in ["video/", "mp4", "quicktime"]) or \
                   filename.lower().endswith((".mp4", ".mov", ".avi", ".mpeg"))

        if is_video:
            extracted_text = _extract_text_from_video(abs_file_path)
        else:
            with open(abs_file_path, "rb") as f:
                data = f.read()
            extracted_text = await _extract_text(content_type, data, filename)

        if not extracted_text or not extracted_text.strip():
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="AI OCR is currently rate limited. Please try again in a few minutes to process this scanned file."
            )

        await notes_collection.update_one(
            {"_id": note["_id"]},
            {"$set": {"extracted_text": extracted_text}}
        )
        return extracted_text
    except HTTPException:
        raise
    except Exception as e:
        err_msg = str(e).lower()
        if any(keyword in err_msg for keyword in ["quota", "rate limit", "resourceexhausted", "429"]):
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Gemini API daily quota limit exceeded. Since this is a scanned PDF (containing only images and no selectable text), AI OCR is required but currently unavailable. Please try again later or upload a standard text-selectable PDF."
            )
        raise HTTPException(status_code=500, detail=f"Text extraction failed: {e}")


# ── endpoints ─────────────────────────────────────────────────────

@router.post("/upload", summary="Upload study material (PDF / DOCX / PPTX / TXT / MP4)")
async def upload_note(
    file: UploadFile = File(...),
    language: Literal["English", "Hindi"] = Query("English"),
    current_user: Optional[dict] = Depends(get_current_user_optional),
):
    filename_lower = (file.filename or "").lower()
    content_type_lower = (file.content_type or "").lower()
    is_video = (
        content_type_lower in ALLOWED_VIDEO_TYPES or
        any(v in content_type_lower for v in ["video/", "mp4"]) or
        filename_lower.endswith(ALLOWED_VIDEO_EXTS)
    )
    is_doc = (
        content_type_lower in ALLOWED_DOC_TYPES or
        filename_lower.endswith(ALLOWED_DOC_EXTS)
    )

    if not is_video and not is_doc:
        raise HTTPException(status_code=400, detail=f"Unsupported file type: {file.content_type}")

    data = await file.read()
    max_bytes = MAX_VIDEO_BYTES if is_video else MAX_DOC_BYTES
    limit_label = "200 MB" if is_video else "20 MB"
    if len(data) > max_bytes:
        raise HTTPException(status_code=400, detail=f"File too large (max {limit_label})")

    # Save to disk
    file_ext = os.path.splitext(file.filename)[1]
    safe_filename = f"{uuid.uuid4()}{file_ext}"
    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    uploads_dir = os.path.join(base_dir, "uploads")
    os.makedirs(uploads_dir, exist_ok=True)
    rel_file_path = os.path.join("uploads", safe_filename)
    abs_file_path = os.path.join(base_dir, rel_file_path)

    with open(abs_file_path, "wb") as f:
        f.write(data)

    extracted_text = ""
    try:
        if is_video:
            extracted_text = _extract_text_from_video(abs_file_path)
        else:
            extracted_text = await _extract_text(file.content_type or "", data, file.filename)
    except Exception as e:
        print(f"Initial text extraction failed during upload (will retry on summarize): {e}")

    source_type = "video" if is_video else "document"
    doc = {
        "uploader_id": str(current_user["_id"]) if current_user else "guest",
        "uploader_name": current_user.get("name") if current_user else "Guest Student",
        "filename": file.filename,
        "content_type": file.content_type,
        "source_type": source_type,
        "language": language,
        "extracted_text": extracted_text,
        "file_path": rel_file_path,
        "summary": None,
        "flashcards": None,
        "uploaded_at": datetime.utcnow(),
    }
    result = await notes_collection.insert_one(doc)
    return {
        "status": "success",
        "note_id": str(result.inserted_id),
        "filename": file.filename,
        "source_type": source_type,
        "language": language,
        "char_count": len(extracted_text),
        "message": "File uploaded successfully.",
    }


class YouTubeUploadRequest(BaseModel):
    url: str
    language: Literal["English", "Hindi"] = "English"


@router.post("/upload-youtube", summary="Extract transcript from a YouTube video URL")
async def upload_youtube(
    req: YouTubeUploadRequest,
    current_user: Optional[dict] = Depends(get_current_user_optional),
):
    url = (req.url or "").strip()
    if not url:
        raise HTTPException(status_code=400, detail="YouTube URL is required.")

    transcript_text = _extract_youtube_transcript(url)

    if not transcript_text.strip():
        raise HTTPException(status_code=400, detail="No transcript found for this video.")

    doc = {
        "uploader_id": str(current_user["_id"]) if current_user else "guest",
        "uploader_name": current_user.get("name") if current_user else "Guest Student",
        "filename": f"YouTube: {url[:60]}",
        "content_type": "youtube/transcript",
        "source_type": "youtube",
        "youtube_url": url,
        "language": req.language,
        "extracted_text": transcript_text,
        "file_path": None,
        "summary": None,
        "flashcards": None,
        "uploaded_at": datetime.utcnow(),
    }
    result = await notes_collection.insert_one(doc)
    return {
        "status": "success",
        "note_id": str(result.inserted_id),
        "filename": doc["filename"],
        "source_type": "youtube",
        "language": req.language,
        "char_count": len(transcript_text),
        "message": "YouTube transcript extracted successfully.",
    }


@router.post("/summarize/{note_id}", summary="Generate AI summary of uploaded notes")
async def summarize_note(
    note_id: str,
    detail: Literal["concise", "detailed", "exam-focused"] = Query("exam-focused"),
    current_user: Optional[dict] = Depends(get_current_user_optional),
):
    try:
        note = await notes_collection.find_one({"_id": ObjectId(note_id)})
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid note ID")

    if not note:
        raise HTTPException(status_code=404, detail="Note not found")

    text = await _get_or_extract_text(note)
    language = note.get("language", "English")

    summary = await generate_summary(text, language=language, detail=detail)

    if summary.startswith("Error generating summary:"):
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=summary)

    await notes_collection.update_one(
        {"_id": ObjectId(note_id)},
        {"$set": {"summary": summary, "summarized_at": datetime.utcnow()}},
    )
    return {
        "status": "success",
        "note_id": note_id,
        "filename": note.get("filename"),
        "language": language,
        "detail": detail,
        "summary": summary,
    }


@router.post("/flashcards/{note_id}", summary="Generate flashcards from notes")
async def get_flashcards(
    note_id: str,
    num_cards: int = Query(15, ge=5, le=40),
    current_user: Optional[dict] = Depends(get_current_user_optional),
):
    try:
        note = await notes_collection.find_one({"_id": ObjectId(note_id)})
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid note ID")

    if not note:
        raise HTTPException(status_code=404, detail="Note not found")

    text = await _get_or_extract_text(note)
    cards = await generate_flashcards(text, num_cards=num_cards)

    if cards and "error" in cards[0]:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=cards[0]["error"])

    await notes_collection.update_one(
        {"_id": ObjectId(note_id)},
        {"$set": {"flashcards": cards}},
    )
    return {"status": "success", "note_id": note_id, "flashcards": cards}


@router.get("/list", summary="List uploaded notes")
async def list_notes(current_user: Optional[dict] = Depends(get_current_user_optional)):
    query = {} if (current_user and current_user["role"] in ("teacher", "admin")) else {"uploader_id": str(current_user["_id"]) if current_user else "guest"}
    notes = await notes_collection.find(
        query,
        {"extracted_text": 0, "flashcards": 0},
    ).sort("uploaded_at", -1).to_list(length=100)
    for n in notes:
        n["_id"] = str(n["_id"])
        n["has_summary"] = bool(n.get("summary"))
    return {"notes": notes}


@router.get("/{note_id}", summary="Get a note with its summary")
async def get_note(note_id: str, current_user: Optional[dict] = Depends(get_current_user_optional)):
    try:
        note = await notes_collection.find_one({"_id": ObjectId(note_id)}, {"extracted_text": 0})
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid note ID")

    if not note:
        raise HTTPException(status_code=404, detail="Note not found")

    note["_id"] = str(note["_id"])
    return note
