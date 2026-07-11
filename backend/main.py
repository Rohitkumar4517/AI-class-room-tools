"""
Smart Classroom AI – FastAPI entry point (production-ready)
"""

import os
import ssl

# Bypass SSL verification to avoid CERTIFICATE_VERIFY_FAILED errors on macOS
# (particularly when downloading Whisper models/weights)
ssl._create_default_https_context = ssl._create_unverified_context

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse

# ── routers ───────────────────────────────────────────────────────
from routes import auth_routes, attendance_routes
from routes import quiz_routes, notes_routes, chat_routes, dashboard_routes

try:
    from routes import smart_routes          # keep existing route if present
    _has_smart = True
except ImportError:
    _has_smart = False

# ── app factory ───────────────────────────────────────────────────
app = FastAPI(
    title="Smart Classroom AI API",
    description=(
        "AI-powered classroom platform — Face Attendance, Quiz Generator, "
        "Notes Summarizer, RAG Chatbot · Built with FastAPI + MongoDB + Gemini"
    ),
    version="2.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

# ── CORS ──────────────────────────────────────────────────────────
ALLOWED_ORIGINS = os.environ.get(
    "ALLOWED_ORIGINS",
    "http://localhost:3000,http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174",
).split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── include routers ───────────────────────────────────────────────
app.include_router(auth_routes.router,       prefix="/api/auth",       tags=["Authentication"])
app.include_router(attendance_routes.router, prefix="/api/attendance",  tags=["Attendance"])
app.include_router(quiz_routes.router,       prefix="/api/quiz",        tags=["Quiz"])
app.include_router(notes_routes.router,      prefix="/api/notes",       tags=["Notes"])
app.include_router(chat_routes.router,       prefix="/api/chat",        tags=["AI Chatbot"])
app.include_router(dashboard_routes.router,  prefix="/api/dashboard",   tags=["Dashboard"])

if _has_smart:
    app.include_router(smart_routes.router,  prefix="/api/ai",          tags=["AI Modules"])


# ── home page ─────────────────────────────────────────────────────
@app.get("/", response_class=HTMLResponse, include_in_schema=False)
def home():
    return """
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>Smart Classroom API</title>
  <style>
    *{margin:0;padding:0;box-sizing:border-box}
    body{font-family:'Segoe UI',sans-serif;background:#0f172a;color:#e2e8f0;
         display:flex;align-items:center;justify-content:center;min-height:100vh}
    .card{background:#1e293b;border:1px solid #334155;border-radius:1.5rem;
          padding:3rem 2.5rem;text-align:center;max-width:560px;width:90%}
    h1{font-size:2rem;font-weight:800;color:#818cf8;margin-bottom:.5rem}
    p{color:#94a3b8;margin:.75rem 0;font-size:.95rem}
    .badge{display:inline-block;background:#312e81;color:#a5b4fc;
           font-size:.7rem;font-weight:700;padding:.25rem .75rem;
           border-radius:9999px;margin:.25rem}
    .btn{display:inline-block;margin:.4rem;padding:.65rem 1.4rem;
         border-radius:.75rem;font-weight:700;text-decoration:none;
         font-size:.9rem;transition:.2s}
    .btn-primary{background:#6366f1;color:#fff}
    .btn-primary:hover{background:#4f46e5}
    .btn-secondary{background:#1e40af;color:#bfdbfe}
    .btn-secondary:hover{background:#1d4ed8}
  </style>
</head>
<body>
  <div class="card">
    <h1>🚀 Smart Classroom AI</h1>
    <p>Backend v2.0 is running</p>
    <p>
      <span class="badge">Face Attendance</span>
      <span class="badge">AI Quiz</span>
      <span class="badge">Notes Summarizer</span>
      <span class="badge">RAG Chatbot</span>
      <span class="badge">JWT Auth</span>
      <span class="badge">MongoDB</span>
    </p>
    <p style="margin-top:1.5rem">Explore the API:</p>
    <a href="/docs" class="btn btn-primary">📄 Swagger UI</a>
    <a href="/redoc" class="btn btn-secondary">📘 ReDoc</a>
  </div>
</body>
</html>
"""


# ── health check ──────────────────────────────────────────────────
@app.get("/health", tags=["Health"])
def health():
    return {"status": "ok", "version": "2.0.0"}
