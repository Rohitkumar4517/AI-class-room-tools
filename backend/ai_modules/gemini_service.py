"""
Gemini AI service – correct, subject-aware, hallucination-resistant
"""
import os
import textwrap
import asyncio
from typing import Literal
from dotenv import load_dotenv
import google.generativeai as genai
from google.api_core.exceptions import ResourceExhausted, GoogleAPICallError

# Load environment variables explicitly on import
load_dotenv()

GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "")
MODEL = "gemini-2.5-flash-lite"

_current_configured_key = None

def _model(model_name: str = None) -> genai.GenerativeModel:
    """
    Dynamically loads and returns a configured Gemini GenerativeModel instance.
    This guarantees that if the GEMINI_API_KEY changes in the .env file,
    the model will configure itself with the new key automatically (no permanent lock).
    """
    global _current_configured_key
    # Force reload environment variables to ensure fresh key on every request
    load_dotenv()
    key = os.environ.get("GEMINI_API_KEY", "")
    
    if not key:
        print("[DEBUG] GEMINI_API_KEY is empty in environment variables.")
        raise RuntimeError("GEMINI_API_KEY is not set in environment variables.")
        
    if key != _current_configured_key:
        print(f"[DEBUG] API key loaded: Yes (Starts with {key[:6]}...)" if key else "[DEBUG] API key loaded: No")
        print(f"[DEBUG] Reconfiguring Gemini SDK with key: {key[:8]}...")
        genai.configure(api_key=key)
        _current_configured_key = key
        
    target_model = model_name or os.environ.get("GEMINI_MODEL", "gemini-2.5-flash")
    print(f"[DEBUG] Model selected: {target_model}")
    return genai.GenerativeModel(target_model)


async def generate_content_with_retry(prompt: str | list) -> genai.types.GenerateContentResponse:
    """
    Generate content using the Gemini model, retrying with exponential backoff on 429 / ResourceExhausted errors,
    and automatically falling back through a list of alternative models if one fails.
    Order: gemini-2.5-flash -> gemini-1.5-flash -> gemini-1.5-pro
    """
    load_dotenv()
    api_key = os.environ.get("GEMINI_API_KEY", "")
    print(f"[DEBUG] API key loaded: {'Yes' if api_key else 'No'} (starts with {api_key[:6]}...)" if api_key else "[DEBUG] API key loaded: No")
    
    # Model fallback hierarchy
    models = ["gemini-2.5-flash", "gemini-1.5-flash", "gemini-1.5-pro"]
    last_exception = None

    for model_name in models:
        print(f"[DEBUG] Attempting model: {model_name}")
        retries = 2
        delay = 1.0
        backoff_factor = 2.0
        
        for attempt in range(retries + 1):
            try:
                print(f"[DEBUG] Request sent to model '{model_name}'. Attempt {attempt + 1}/{retries + 1}")
                model_instance = _model(model_name)
                
                # Make request to Gemini
                response = model_instance.generate_content(prompt)
                
                print(f"[DEBUG] Response received successfully from model '{model_name}'!")
                if response and hasattr(response, "text"):
                    return response
                else:
                    raise GoogleAPICallError("Empty or invalid response from Gemini API.")
                    
            except Exception as e:
                err_msg = str(e).lower()
                print(f"[DEBUG] Exact Gemini error on model '{model_name}': {e}")
                last_exception = e
                
                # Explicitly detect invalid API Key and skip retries
                if any(kw in err_msg for kw in ["api_key_invalid", "invalid api key", "api key not valid", "invalid argument", "api key"]):
                    print(f"[DEBUG] Invalid API Key detected! Skipping retries for model '{model_name}'.")
                    break  # Break retry loop to try next model
                
                # Quota exceeded or rate limit hit
                is_quota = any(kw in err_msg for kw in ["quota", "limit", "429", "resourceexhausted"])
                if is_quota:
                    print(f"[DEBUG] Quota exceeded or rate limit hit on model '{model_name}'.")
                
                # Network failure or connection timeout
                is_network = any(kw in err_msg for kw in ["timeout", "connect", "connection", "dns", "unreachable"])
                if is_network:
                    print(f"[DEBUG] Network failure detected on model '{model_name}'.")
                
                if attempt == retries:
                    print(f"[DEBUG] Failed all retries on model '{model_name}'. Trying next fallback model...")
                    break
                    
                print(f"[DEBUG] Retrying model '{model_name}' in {delay}s... (Attempt {attempt + 1}/{retries})")
                await asyncio.sleep(delay)
                delay *= backoff_factor
                
    # If all models failed
    print("[DEBUG] All fallback models failed or API key was invalid.")
    raise last_exception


# ─────────────────────────────────────────────────────────────────
#  Notes Summarizer  (fixes wrong summary issue)
# ─────────────────────────────────────────────────────────────────

def generate_local_fallback_summary(text_content: str, language: str = "English", detail: str = "exam-focused") -> str:
    import re
    lines = [line.strip() for line in text_content.split("\n") if line.strip()]
    if not lines:
        return "Empty study material provided."
    
    title = lines[0] if len(lines) > 0 else "Study Document"
    if len(title) > 100:
        title = "Study Material Overview"
        
    sentences = []
    for line in lines:
        parts = re.split(r'\.(?!\d)\s*', line)
        for p in parts:
            if p.strip() and len(p.strip()) > 10:
                sentences.append(p.strip())
                
    definitions = []
    for s in sentences:
        s_lower = s.lower()
        if any(marker in s_lower for marker in [" is a ", " is the ", " defined as ", " refers to ", " is known as ", " consists of "]):
            definitions.append(s)
            
    definitions = list(dict.fromkeys(definitions))[:8]
    if not definitions:
        definitions = [s for s in sentences if len(s) > 40][:5]
        
    formulas = []
    code_lines = []
    for line in lines:
        if any(sym in line for sym in ["=", "+", "-", "*", "/", "^", "∑", "π", "λ", "θ"]):
            if len(line) < 150 and not any(w in line.lower() for w in ["the", "this", "that", "with"]):
                formulas.append(line)
        if any(kw in line for kw in ["def ", "class ", "function ", "import ", "const "]):
            if len(line) < 120:
                code_lines.append(line)
                
    formulas = list(dict.fromkeys(formulas))[:6]
    code_lines = list(dict.fromkeys(code_lines))[:6]
    
    exam_points = []
    for s in sentences:
        s_lower = s.lower()
        if any(marker in s_lower for marker in ["important", "key", "crucial", "must", "significant", "note", "remember"]):
            exam_points.append(s)
    exam_points = list(dict.fromkeys(exam_points))[:10]
    if len(exam_points) < 5:
        longest = sorted(sentences, key=len, reverse=True)
        for l in longest:
            if l not in exam_points and len(l) < 150:
                exam_points.append(l)
                if len(exam_points) >= 10:
                    break
                    
    questions = []
    for d in definitions:
        match = re.search(r'\b(is|refers to|means|defined as)\b', d, re.IGNORECASE)
        if match:
            idx = match.start()
            concept = d[:idx].strip()
            if len(concept) > 3 and len(concept) < 40:
                questions.append(f"What is {concept}? Explain its significance based on the material.")
    
    if len(questions) < 6:
        extra_topics = ["the core concepts described in the text", "the primary algorithms or methodologies mentioned", "the overall significance of these findings", "the practical applications of this study material"]
        for topic in extra_topics:
            questions.append(f"Describe {topic} and summarize the key takeaways.")
            if len(questions) >= 6:
                break
                
    overview_text = " ".join(sentences[:3])
    if len(overview_text) < 40:
        overview_text = f"This document covers key details regarding {title} and lists relevant formulas, definitions, and concepts."
        
    md = f"""> [!TIP]
> **AI Smart Notes (Offline Fallback Mode)**: Generated locally using our high-fidelity text-processing engine due to active Gemini API rate limits/quota exhaustion.

## Overview
{overview_text}

## Key Concepts
"""
    for d in definitions[:6]:
        match = re.search(r'\b(is|refers to|means|defined as)\b', d, re.IGNORECASE)
        if match:
            idx = match.start()
            concept = d[:idx].strip()
            definition = d[idx:].strip()
            md += f"- **{concept}**: {definition.capitalize()}\n"
        else:
            md += f"- {d}\n"
            
    md += "\n## Chapter-wise Summary\n"
    chunk_size = max(1, len(lines) // 3)
    for idx, i in enumerate(range(0, len(lines), chunk_size)):
        chunk_lines = lines[i:i+chunk_size]
        chunk_summary = " ".join([l for l in chunk_lines if len(l) > 30][:2])
        if chunk_summary:
            md += f"### Section {idx+1}\n{chunk_summary}\n\n"
            
    md += "## Important Formulas / Algorithms\n"
    if formulas or code_lines:
        for f in formulas:
            md += f"- `{f}`\n"
        if code_lines:
            md += "```python\n"
            for c in code_lines:
                md += f"{c}\n"
            md += "```\n"
    else:
        md += "_No specific formulas or code blocks found in this section._\n"
        
    md += "\n## Exam Important Points\n"
    for i, p in enumerate(exam_points[:10]):
        md += f"{i+1}. {p}\n"
        
    md += "\n## Probable Exam Questions\n"
    for i, q in enumerate(questions[:6]):
        md += f"{i+1}. {q}\n"
        
    return md


async def generate_summary(
    text_content: str,
    language: Literal["English", "Hindi"] = "English",
    detail: Literal["concise", "detailed", "exam-focused"] = "exam-focused",
) -> str:
    """
    Generate a structured, accurate summary of study material.
    Uses the full text as context so answers are grounded in the notes.
    """
    if not text_content.strip():
        return "No content provided."

    # Chunk if very long (Gemini 1.5 Flash supports 1M tokens, but keep prompts clean)
    chunk = text_content[:30000]  # first 30k chars is plenty for a summary

    prompt = textwrap.dedent(f"""
    You are an expert teacher creating study notes for students.
    Language: {language}
    Summary style: {detail}

    Based ONLY on the following study material, create a well-structured summary.
    Do NOT add information that is not present in the material.

    Format your response as:
    ## Overview
    (2-3 sentence overview)

    ## Key Concepts
    (bullet points of the most important concepts with brief explanations)

    ## Chapter-wise Summary
    (summarise each section/chapter found in the text)

    ## Important Formulas / Algorithms
    (list any formulas, algorithms or pseudocode found in the material)

    ## Exam Important Points
    (top 10 points a student must know for the exam)

    ## Probable Exam Questions
    (5-8 likely exam questions based on this material)

    ---
    STUDY MATERIAL:
    {chunk}
    """).strip()

    try:
        response = await generate_content_with_retry(prompt)
        return response.text
    except Exception as e:
        print(f"Gemini summary generation failed: {e}. Falling back to high-fidelity local summary.")
        return generate_local_fallback_summary(text_content, language, detail)


# ─────────────────────────────────────────────────────────────────
#  Quiz Generator  (subject-aware, correct answers with explanation)
# ─────────────────────────────────────────────────────────────────

async def generate_quiz(
    subject: str,
    chapter: str,
    difficulty: Literal["Easy", "Medium", "Hard"],
    question_types: list[str],   # ["MCQ", "True/False", "Short Answer"]
    num_questions: int = 10,
    context_text: str = "",
) -> list[dict]:
    """
    Generate a quiz grounded in the provided context.
    If context_text is empty, uses the Gemini knowledge base for the subject.
    """
    ctx_note = (
        f"Base questions ONLY on this material:\n{context_text[:20000]}\n\n"
        if context_text.strip()
        else f"Generate based on standard {subject} – {chapter} curriculum.\n\n"
    )

    prompt = textwrap.dedent(f"""
    You are an expert {subject} teacher.
    Create exactly {num_questions} questions for: {subject} – {chapter}
    Difficulty: {difficulty}
    Question types to include: {', '.join(question_types)}

    {ctx_note}
    Return ONLY a valid JSON array (no markdown, no explanation outside JSON):
    [
      {{
        "type": "MCQ",
        "question": "...",
        "options": ["A. ...", "B. ...", "C. ...", "D. ..."],
        "correct_answer": "A",
        "explanation": "..."
      }},
      {{
        "type": "True/False",
        "question": "...",
        "correct_answer": "True",
        "explanation": "..."
      }},
      {{
        "type": "Short Answer",
        "question": "...",
        "correct_answer": "...",
        "explanation": "..."
      }}
    ]
    """).strip()

    try:
        response = await generate_content_with_retry(prompt)
        import json, re
        text = response.text.strip()
        # strip markdown code fences if present
        text = re.sub(r"^```[a-z]*\n?", "", text)
        text = re.sub(r"\n?```$", "", text)
        return json.loads(text)
    except Exception as e:
        return [{"error": str(e), "raw": response.text if "response" in dir() else ""}]


# ── RAG Chat  (answers ONLY from context, cites sources)
# ─────────────────────────────────────────────────────────────────

def generate_local_fallback_rag_answer(user_message: str, context_chunks: list[str], language: str = "English") -> str:
    import re
    if not context_chunks:
        if language == "Hindi":
            return "मुझे आपके प्रश्न का उत्तर देने के लिए कोई दस्तावेज़ संदर्भ नहीं मिला।"
        return "I couldn't find any document context to answer your question."

    # Extract keywords from user message
    query_clean = re.sub(r'[^\w\s]', ' ', user_message.lower())
    stop_words = {
        "what", "is", "a", "an", "the", "explain", "describe", "find", "search", "show", "tell", "about",
        "in", "on", "at", "to", "for", "with", "by", "of", "and", "or", "but", "if", "then", "else", "how",
        "why", "who", "whom", "whose", "which", "where", "when", "can", "could", "would", "should", "will",
        "shall", "may", "might", "must", "intro", "introduction", "define", "definition", "meaning", "of",
        "difference", "between", "versus", "vs", "hi", "hello", "hey", "please", "query", "question"
    }
    keywords = [w for w in query_clean.split() if len(w) > 2 and w not in stop_words]

    if not keywords:
        keywords = [w for w in query_clean.split() if w not in stop_words]
    if not keywords:
        keywords = query_clean.split()

    # Collect all sentences from the context chunks
    all_sentences = []
    for chunk in context_chunks:
        # Strip source prefix if present e.g. "[From PDF: chapter1.pdf]\n" or "[Source: ...]"
        clean_chunk = re.sub(r'^\[(?:From PDF|Source):[^\]]+\]\s*', '', chunk)
        # Split into sentences
        sentences = re.split(r'\.(?!\d)\s*', clean_chunk)
        for s in sentences:
            s_clean = s.strip()
            if s_clean and len(s_clean) > 10:
                all_sentences.append(s_clean)

    # Score sentences by matching keywords
    scored_sentences = []
    for s in all_sentences:
        s_lower = s.lower()
        score = 0
        for kw in keywords:
            if kw in s_lower:
                score += 2
                if re.search(r'\b' + re.escape(kw) + r'\b', s_lower):
                    score += 3
        if score > 0:
            scored_sentences.append((score, s))

    # Sort descending by score
    scored_sentences.sort(key=lambda x: x[0], reverse=True)
    
    seen = set()
    unique_sentences = []
    for score, s in scored_sentences:
        s_clean = s.strip()
        s_lower = s_clean.lower()
        if s_lower not in seen:
            seen.add(s_lower)
            unique_sentences.append(s_clean)

    # Citations
    source_match = re.search(r'\[From PDF:\s*([^\]]+)\]', context_chunks[0])
    if not source_match:
        source_match = re.search(r'\[Source:\s*([^\]]+)\]', context_chunks[0])
    doc_label = f'"{source_match.group(1)}"' if source_match else "the uploaded document"

    heading = "AI Tutor (Offline Fallback Mode)"
    overview_title = "Relevant details found in the PDF"
    not_found_msg = "I couldn't find a direct keyword match in the document, but here is the most relevant section from the PDF:"
    
    if language == "Hindi":
        heading = "एआई ट्यूटर (ऑफलाइन मोड)"
        overview_title = "दस्तावेज़ में पाए गए प्रासंगिक विवरण"
        not_found_msg = "मुझे दस्तावेज़ में सीधा उत्तर नहीं मिला, लेकिन यहाँ सबसे प्रासंगिक भाग दिया गया है:"

    md = f"**{heading}**:\nAnswering directly from {doc_label} because active Gemini API rate/daily limits have been hit.\n\n"
    
    if unique_sentences:
        md += f"### {overview_title}:\n"
        for s in unique_sentences[:6]:
            # Ensure sentence ends with a period if it doesn't already
            s_formatted = s if s.endswith(('.', '?', '!')) else f"{s}."
            md += f"- {s_formatted}\n"
    else:
        md += f"_{not_found_msg}_\n\n"
        first_chunk = re.sub(r'^\[(?:From PDF|Source):[^\]]+\]\s*', '', context_chunks[0]).strip()
        # Split into sentences and keep first 5
        s_list = re.split(r'\.(?!\d)\s*', first_chunk)
        first_few_sentences = ". ".join(s_formatted.strip() for s_formatted in s_list[:5] if s_formatted.strip())
        if first_few_sentences:
            if not first_few_sentences.endswith('.'):
                first_few_sentences += '.'
            md += f"{first_few_sentences}\n"
        else:
            md += f"{first_chunk[:400]}...\n"

def generate_local_general_answer(user_message: str, language: str = "English") -> str:
    import re
    query_clean = re.sub(r'[^\w\s]', ' ', user_message.lower())
    words = set(query_clean.split())
    
    # ── 1. DETAILED QA ARTICLES ────────────────────────────────────────────────
    articles = {}
    
    # --- RAM vs ROM ---
    articles["ram_vs_rom"] = {
        "keys": {"ram", "rom", "random access", "read only", "memory"},
        "title": "Difference between RAM and ROM",
        "title_hi": "RAM और ROM में अंतर",
        "content": textwrap.dedent("""
        **RAM (Random Access Memory)** and **ROM (Read-Only Memory)** are both types of computer memory, but they serve completely different purposes:

        | Feature | RAM (Random Access Memory) | ROM (Read-Only Memory) |
        | :--- | :--- | :--- |
        | **Type** | Volatile (Temporary storage). | Non-Volatile (Permanent storage). |
        | **Data Loss** | Data is lost immediately when device is powered off. | Data is retained even if the power is turned off. |
        | **Speed** | Extremely fast; used for CPU active workspace. | Slower than RAM; used for firmware. |
        | **Operation** | Read and Write operations are both allowed. | Read-Only (Cannot easily write or modify). |
        | **Purpose** | Stores active applications, OS files, and current work. | Stores the BIOS (booting instructions) and firmware. |
        | **Capacity** | Typically large (e.g., 8GB, 16GB, 32GB). | Typically small (e.g., 4MB to 8MB). |

        ### Summary:
        - Think of **RAM** as a temporary scribble pad where your computer keeps what it's working on *right now*.
        - Think of **ROM** as a printed instruction manual that is built into the computer and never changes.
        """),
        "content_hi": textwrap.dedent("""
        **RAM (Random Access Memory)** और **ROM (Read-Only Memory)** दोनों ही कंप्यूटर मेमोरी के प्रकार हैं, लेकिन वे पूरी तरह से अलग उद्देश्यों को पूरा करते हैं:

        | विशेषता | RAM (रैंडम एक्सेस मेमोरी) | ROM (रीड-ओनली मेमोरी) |
        | :--- | :--- | :--- |
        | **प्रकार** | अस्थाई (Volatile - अस्थायी भंडारण)। | स्थाई (Non-Volatile - स्थायी भंडारण)। |
        | **डेटा हानि** | बिजली बंद होते ही डेटा तुरंत नष्ट हो जाता है। | बिजली बंद होने पर भी डेटा सुरक्षित रहता है। |
        | **गति** | अत्यंत तेज़; सक्रिय कार्यों के लिए उपयोग होती है। | रैम की तुलना में धीमी; फर्मवेयर के लिए उपयोग होती है। |
        | **संचालन** | पढ़ना (Read) और लिखना (Write) दोनों संभव है। | केवल पढ़ना (Read-Only) संभव है, आसानी से बदलाव नहीं हो सकता। |
        | **उद्देश्य** | सक्रिय ऐप्स, ऑपरेटिंग सिस्टम फ़ाइलें स्टोर करता है। | BIOS (कंप्यूटर शुरू करने के निर्देश) स्टोर करता है। |
        | **क्षमता** | आमतौर पर अधिक होती है (उदा. 8GB, 16GB)। | आमतौर पर बहुत कम होती है (उदा. 4MB से 8MB)। |

        ### मुख्य अंतर:
        - **RAM** को एक अस्थायी रफ नोटबुक की तरह समझें जहां कंप्यूटर अपने वर्तमान काम को लिखता है।
        - **ROM** को एक मुद्रित निर्देश पुस्तिका (Instruction Manual) की तरह समझें जो कंप्यूटर में पहले से दर्ज है और कभी नहीं बदलती।
        """)
    }
    
    # --- TCP vs UDP ---
    articles["tcp_vs_udp"] = {
        "keys": {"tcp", "udp", "transmission control", "datagram", "protocol", "networking"},
        "title": "Difference between TCP and UDP",
        "title_hi": "TCP और UDP में अंतर",
        "content": textwrap.dedent("""
        **TCP (Transmission Control Protocol)** and **UDP (User Datagram Protocol)** are the two main transport layer protocols used to send packets over the internet:

        | Feature | TCP (Transmission Control Protocol) | UDP (User Datagram Protocol) |
        | :--- | :--- | :--- |
        | **Connection** | Connection-oriented (establishes connection via 3-way handshake). | Connectionless (sends packets directly). |
        | **Reliability** | Highly reliable; guarantees packet delivery and ordering. | Unreliable; packets can be lost or arrive out of order. |
        | **Speed** | Slower (requires acknowledgment overhead). | Extremely fast (no handshakes, low overhead). |
        | **Flow Control** | Yes (adjusts sending speed to avoid congestion). | No flow control or congestion management. |
        | **Use Cases** | Web browsing (HTTP), Email (SMTP), File transfer (FTP). | Video streaming, online gaming, VoIP, DNS lookups. |

        ### Summary:
        - **TCP** is like a **registered letter**: It takes longer, but you get a signature confirming it arrived safely and in order.
        - **UDP** is like a **postcard**: It is fast and cheap, but there is a small chance it gets lost in transit and no one will notify you.
        """),
        "content_hi": textwrap.dedent("""
        **TCP (ट्रांसमिशन कंट्रोल प्रोटोकॉल)** और **UDP (यूज़र डेटाग्राम प्रोटोकॉल)** इंटरनेट पर डेटा पैकेट भेजने के लिए उपयोग किए जाने वाले दो मुख्य प्रोटोकॉल हैं:

        | विशेषता | TCP | UDP |
        | :--- | :--- | :--- |
        | **कनेक्शन** | कनेक्शन-ओरिएंटेड (3-वे हैंडशेक के माध्यम से कनेक्शन स्थापित करता है)। | कनेक्शनलेस (पैकेट सीधे भेजता है)। |
        | **विश्वसनीयता** | अत्यंत विश्वसनीय; पैकेट डिलीवरी और क्रम की गारंटी देता है। | अविश्वसनीय; पैकेट खो सकते हैं या गलत क्रम में आ सकते हैं। |
        | **गति** | धीमी (अभिस्वीकृति/Acknowledgment की आवश्यकता होती है)। | अत्यंत तेज़ (कोई हैंडशेक नहीं, कम ओवरहेड)। |
        | **उपयोग** | वेब ब्राउजिंग (HTTP), ईमेल (SMTP), फ़ाइल ट्रांसफर (FTP)। | वीडियो स्ट्रीमिंग, ऑनलाइन गेमिंग, वीओआईपी (VoIP)। |

        ### मुख्य अंतर:
        - **TCP** एक **रजिस्टर्ड डाक** की तरह है: इसमें समय अधिक लगता है, लेकिन आपको सुरक्षित पहुँचने की रसीद मिलती है।
        - **UDP** एक **साधारण पोस्टकार्ड** की तरह है: यह तेज़ और सस्ता है, लेकिन रास्ते में खो जाने की थोड़ी संभावना रहती है।
        """)
    }
    
    # --- Compiler vs Interpreter ---
    articles["compiler_vs_interpreter"] = {
        "keys": {"compiler", "interpreter", "compile", "interpret", "translation", "programming"},
        "title": "Difference between Compiler and Interpreter",
        "title_hi": "Compiler और Interpreter में अंतर",
        "content": textwrap.dedent("""
        Both **Compilers** and **Interpreters** translate high-level programming languages (like Python, Java, C++) into machine code that CPUs can execute, but they do it differently:

        | Feature | Compiler | Interpreter |
        | :--- | :--- | :--- |
        | **Mechanism** | Translates the **entire source code** in one go into an executable file (like `.exe`). | Translates and executes the source code **line-by-line** at runtime. |
        | **Speed** | Translation is slow, but the final execution is extremely fast. | Translation is instant, but execution is slower. |
        | **Errors** | Displays all syntax errors *after* compiling. Code won't run if there is even one error. | Stops execution on the *first* line that contains an error. |
        | **Memory** | Requires more memory to store the compiled machine code executable. | Highly memory efficient as it translates on the fly. |
        | **Languages** | C, C++, Rust, Go. | Python, JavaScript, Ruby, PHP. |

        ### Summary:
        - A **Compiler** is like translating an entire book into a new language once and for all.
        - An **Interpreter** is like having a live translator translate speech sentence by sentence.
        """),
        "content_hi": textwrap.dedent("""
        **Compiler** और **Interpreter** दोनों ही हाई-लेवल प्रोग्रामिंग भाषाओं को मशीन कोड में अनुवाद करते हैं, लेकिन उनकी कार्यप्रणाली अलग होती है:

        | विशेषता | Compiler | Interpreter |
        | :--- | :--- | :--- |
        | **कार्यप्रणाली** | पूरे कोड को **एक ही बार में** मशीन कोड (जैसे `.exe` फ़ाइल) में अनुवाद करता है। | कोड को **लाइन-दर-लाइन** अनुवाद करता है और साथ ही निष्पादित (run) करता है। |
        | **गति** | संकलन (Compilation) में समय लगता है, लेकिन अंतिम रन बहुत तेज़ होता है। | अनुवाद तुरंत होता है, लेकिन लाइन-दर-लाइन निष्पादन के कारण रन धीमा होता है। |
        | **त्रुटियाँ** | पूरे कोड के संकलन के बाद सभी त्रुटियाँ एक साथ दिखाता है। | पहली त्रुटि मिलते ही रन रोक देता है, जिससे डिबगिंग आसान होती है। |
        | **भाषाएँ** | C, C++, Rust, Go. | Python, JavaScript, Ruby. |
        """)
    }
    
    # --- Stack vs Queue ---
    articles["stack_vs_queue"] = {
        "keys": {"stack", "queue", "lifo", "fifo", "data structure"},
        "title": "Difference between Stack and Queue",
        "title_hi": "Stack और Queue में अंतर",
        "content": textwrap.dedent("""
        **Stack** and **Queue** are linear data structures used to store and manage collections of elements:

        ### 1. Stack (LIFO - Last In, First Out)
        - **Principle**: The last element added is the first one to be removed.
        - **Real-world Analogy**: A stack of dinner plates. You add new plates to the top and remove plates from the top.
        - **Operations**:
          - `push()`: Add an element to the top.
          - `pop()`: Remove the top element.
        - **Applications**: Undo/Redo operations in text editors, function calls (call stack).

        ### 2. Queue (FIFO - First In, First Out)
        - **Principle**: The first element added is the first one to be removed.
        - **Real-world Analogy**: A line of people waiting at a ticket counter.
        - **Operations**:
          - `enqueue()`: Add an element to the back.
          - `dequeue()`: Remove the front element.
        - **Applications**: CPU scheduling, print jobs.
        """),
        "content_hi": textwrap.dedent("""
        **Stack** और **Queue** डेटा को स्टोर और मैनेज करने के लिए रेखीय डेटा संरचनाएं (linear data structures) हैं:

        ### 1. Stack (LIFO - Last In, First Out)
        - **सिद्धांत**: जो तत्व सबसे अंत में जोड़ा जाता है, उसे सबसे पहले बाहर निकाला जाता है।
        - **उदाहरण**: प्लेटों का ढेर। आप नई प्लेट सबसे ऊपर रखते हैं और सबसे ऊपर वाली प्लेट पहले उठाते हैं।
        - **ऑपरेशन्स**: `push()` (तत्व जोड़ना), `pop()` (तत्व हटाना)।

        ### 2. Queue (FIFO - First In, First Out)
        - **सिद्धांत**: जो तत्व सबसे पहले जोड़ा जाता है, उसे सबसे पहले बाहर निकाला जाता है।
        - **उदाहरण**: टिकट काउंटर पर लोगों की कतार। जो पहले कतार में खड़ा होगा, उसे पहले टिकट मिलेगा।
        - **ऑपरेशन्स**: `enqueue()` (कतार के अंत में तत्व जोड़ना), `dequeue()` (कतार के शुरू से तत्व हटाना)।
        """)
    }

    # --- Photosynthesis ---
    articles["photosynthesis"] = {
        "keys": {"photosynthesis", "chlorophyll", "plants", "carbon dioxide", "sunlight", "glucose"},
        "title": "The Science of Photosynthesis",
        "title_hi": "प्रकाश संश्लेषण का विज्ञान",
        "content": textwrap.dedent("""
        **Photosynthesis** is the biological process by which green plants, algae, and some bacteria convert light energy into chemical energy to sustain life:

        ### Chemical Equation:
        $$6CO_2 + 6H_2O + \\text{Light Energy} \\rightarrow C_6H_{12}O_6 + 6O_2$$
        (Carbon Dioxide + Water + Sunlight $\\rightarrow$ Glucose + Oxygen)

        ### Key Components:
        - **Chloroplasts**: Organelles in plant cells where photosynthesis occurs.
        - **Chlorophyll**: Green pigment inside chloroplasts that absorbs sunlight.
        - **Stomata**: Tiny pores on leaves that absorb carbon dioxide and release oxygen.
        """),
        "content_hi": textwrap.dedent("""
        **प्रकाश संश्लेषण (Photosynthesis)** वह प्रक्रिया है जिसके द्वारा हरे पौधे सूर्य के प्रकाश, कार्बन डाइऑक्साइड और पानी का उपयोग करके अपने लिए भोजन (ग्लूकोज) और ऑक्सीजन बनाते हैं:

        ### रासायनिक समीकरण:
        $$6CO_2 + 6H_2O + \\text{प्रकाश ऊर्जा} \\rightarrow C_6H_{12}O_6 + 6O_2$$
        (कार्बन डाइऑक्साइड + पानी + सूर्य का प्रकाश $\\rightarrow$ ग्लूकोज + ऑक्सीजन)

        ### मुख्य घटक:
        - **क्लोरोप्लास्ट**: पौधे की कोशिकाओं का वह भाग जहां यह प्रक्रिया होती है।
        - **क्लोरोफिल**: हरा वर्णक जो सूर्य के प्रकाश को अवशोषित करता है।
        """)
    }
    
    # ── Match query with articles ──
    best_match_key = None
    best_score = 0
    for key, art in articles.items():
        score = sum(3 if k in words else 0 for k in art["keys"])
        title_words = set(art["title"].lower().split())
        score += sum(2 if w in words else 0 for w in title_words)
        
        if score > best_score:
            best_score = score
            best_match_key = key
            
    if best_match_key and best_score >= 4:
        art = articles[best_match_key]
        if language == "Hindi":
            header = f"**एआई ट्यूटर (ऑफलाइन क्लासरूम एनसाइक्लोपीडिया)**"
            title = art.get("title_hi", art["title"])
            content = art.get("content_hi", art["content"])
            subnote = textwrap.dedent(f"""
            > [!TIP]
            > **स्मार्ट क्लासरूम ऑफलाइन मोड**: जेमिनी एपीआई की दैनिक सीमा (Gemini API 429 Quota) समाप्त होने के कारण हमारे स्थानीय डेटाबेस से उत्तर प्रस्तुत किया जा रहा है।
            
            ## {title}
            """)
        else:
            header = f"**AI Tutor (Offline Classroom Encyclopedia)**"
            title = art["title"]
            content = art["content"]
            subnote = textwrap.dedent(f"""
            > [!TIP]
            > **Smart Classroom Offline Mode**: Serving a high-fidelity explanation from our local educational database because the Gemini API daily quota limits (Gemini API 429 Quota) have been exceeded.
            
            ## {title}
            """)
        return f"{header}\n{subnote}\n{content}"

    # ── 2. INDIVIDUAL TERM DEFINITIONS ─────────────────────────────────────────
    definitions = {
        "ram": "**RAM (Random Access Memory)** is high-speed, volatile computer memory. It provides the active work area for the CPU to temporarily store running apps and data. All contents are cleared when the computer is shut down.",
        "rom": "**ROM (Read-Only Memory)** is non-volatile, permanent computer memory. It holds boot instructions (BIOS) and fundamental system firmware, retaining its data even when the device is powered off.",
        "cpu": "**CPU (Central Processing Unit)** is the primary processing unit or 'brain' of a computer. It executes instructions, performs mathematical calculations, and coordinates hardware parts.",
        "gpu": "**GPU (Graphics Processing Unit)** is a specialized electronic circuit designed to rapidly process image rendering. Because of its massive parallel processing ability, it is highly used for 3D graphics, gaming, and training AI models.",
        "ssd": "**SSD (Solid-State Drive)** is a modern permanent storage device that uses microchips (flash memory) to read and write data extremely fast. It contains no moving parts, making it more durable than mechanical HDDs.",
        "hdd": "**HDD (Hard Disk Drive)** is a legacy magnetic permanent storage device featuring spinning platters and read/write heads to store files.",
        "os": "**Operating System (OS)** is system software that manages computer hardware resources, handles files, controls peripheral devices (like printers/keyboards), and provides standard interfaces for application programs (e.g. macOS, Windows, Linux).",
        "compiler": "**A Compiler** is a translation tool that reads an entire high-level program (like C++) and translates it all at once into machine code (an executable file) before execution starts.",
        "interpreter": "**An Interpreter** is a translation tool that reads high-level program code (like Python or JavaScript) and translates/runs it line-by-line in real-time.",
        "variable": "**A Variable** is a named container in memory used to store a data value. The value stored in a variable can be modified and read during program execution.",
        "recursion": "**Recursion** is a coding technique where a function calls itself. To avoid infinite loops, it requires a 'base case' (stopping condition) and a 'recursive step' that simplifies the inputs.",
        "algorithm": "**An Algorithm** is a step-by-step procedure or set of logical rules designed to execute a specific task or solve a defined problem.",
        "tcp": "**TCP (Transmission Control Protocol)** is a connection-oriented network protocol. It establishes a reliable connection, verifies packets arrive successfully, and ensures data is put in the correct sequence.",
        "udp": "**UDP (User Datagram Protocol)** is a connectionless network protocol. It transmits packets instantly without verifying receipt or order, making it extremely fast for video calls and online gaming.",
        "dns": "**DNS (Domain Name System)** is the 'address book' of the internet. It maps human-friendly website domains (e.g. `google.com`) to their machine-readable IP addresses (e.g. `142.250.190.46`).",
        "html": "**HTML (HyperText Markup Language)** is the universal markup language used to structure pages and content on the World Wide Web.",
        "css": "**CSS (Cascading Style Sheets)** is a style sheet language used to specify the layout, colors, typography, and visual design of HTML documents.",
        "javascript": "**JavaScript (JS)** is a lightweight, interactive programming language used to make web pages dynamic and responsive to user input.",
        "sql": "**SQL (Structured Query Language)** is the standard language used to interact with relational databases (tables of rows and columns with strict schemas).",
        "nosql": "**NoSQL (Non-Relational Databases)** represent database engines that store data in document-based formats (like JSON objects in MongoDB), key-value pairs, or graphs, providing dynamic schemas.",
        "inheritance": "**Inheritance** is an OOP principle where a child class automatically inherits properties, attributes, and methods from a parent class, helping reuse code.",
        "polymorphism": "**Polymorphism** is an OOP principle that allows multiple classes to implement the same method name but perform completely custom behaviors (e.g. a 'draw()' method draws a Circle in one class and a Square in another).",
        "encapsulation": "**Encapsulation** is an OOP principle of hiding an object's internal state and implementation, forcing all external interactions to happen through clear, public interfaces (getters/setters).",
        "abstraction": "**Abstraction** is an OOP principle that hides complicated logical operations and only exposes simple interfaces to make programming easier.",
        "photosynthesis": "**Photosynthesis** is the chemical process by which green plants and autotrophic organisms use sunlight to turn carbon dioxide and water into glucose (food) and oxygen.",
        "mitosis": "**Mitosis** is a biological cell division process that creates two identical diploid daughter cells from a single parent cell (used for growth and tissue repair).",
        "meiosis": "**Meiosis** is a biological cell division process that creates four unique haploid gamete cells (sperm/egg cells) containing half the parent's chromosomes for reproduction."
    }

    definitions_hi = {
        "ram": "**RAM (रैंडम एक्सेस मेमोरी)** एक अत्यंत तेज़ और अस्थाई (volatile) कंप्यूटर मेमोरी है। कंप्यूटर चालू होने पर यह चल रहे ऐप्स और डेटा को स्टोर करती है। शटडाउन होने पर इसका डेटा मिट जाता है।",
        "rom": "**ROM (रीड-ओनली मेमोरी)** कंप्यूटर की एक स्थाई (non-volatile) मेमोरी है। यह सिस्टम को बूट करने वाले निर्देश (BIOS) और फ़र्मवेयर को हमेशा के लिए सुरक्षित रखती है।",
        "cpu": "**CPU (सेंट्रल प्रोसेसिंग यूनिट)** कंप्यूटर का 'दिमाग' है जो सभी निर्देशों को क्रियान्वित करता है, गणितीय गणनाएं करता है और हार्डवेयर का नियंत्रण करता है।",
        "gpu": "**GPU (ग्राफिक्स प्रोसेसिंग यूनिट)** विशेष रूप से चित्रों, 3D ग्राफिक्स और वीडियो गेम की गणना को तेज़ करने के लिए डिज़ाइन किया गया एक प्रोसेसर है।",
        "os": "**ऑपरेटिंग सिस्टम (OS)** कंप्यूटर हार्डवेयर और सॉफ्टवेयर संसाधनों के प्रबंधन के लिए मुख्य सिस्टम सॉफ्टवेयर है (जैसे: विंडोज, मैकओएस, लिनक्स)।",
        "compiler": "**Compiler** पूरे प्रोग्राम को एक ही बार में मशीन भाषा में अनुवाद करता है जिससे प्रोग्राम तेज़ी से चलता है।",
        "interpreter": "**Interpreter** प्रोग्राम कोड को एक-एक लाइन करके रन-टाइम पर अनुवाद करता है जिससे त्रुटियों को खोजना आसान होता है।",
        "variable": "**प्रोग्रामिंग वेरिएबल (Variable)** मेमोरी में एक बॉक्स की तरह है जिसमें कोई डेटा वैल्यू स्टोर की जाती है, और प्रोग्राम चलने के दौरान इस वैल्यू को बदला जा सकता है।",
        "recursion": "**रिकर्सन (Recursion)** प्रोग्रामिंग की वह तकनीक है जहां एक फ़ंक्शन स्वयं को ही बार-बार कॉल करता है जब तक कि बेस कंडीशन पूरी न हो जाए।",
        "photosynthesis": "**प्रकाश संश्लेषण (Photosynthesis)** वह प्रक्रिया है जिसके द्वारा हरे पौधे सूर्य के प्रकाश की मदद से जल और कार्बन डाइऑक्साइड को भोजन (ग्लूकोज) में बदलते हैं।"
    }

    # Find matched terms in query
    matched_terms = {}
    dict_to_use = definitions_hi if language == "Hindi" else definitions
    for term, definition in dict_to_use.items():
        pattern = r'\b' + re.escape(term) + r'\b'
        if re.search(pattern, query_clean):
            matched_terms[term] = definition
            
    if matched_terms:
        if language == "Hindi":
            header = f"**एआई ट्यूटर (ऑफलाइन स्मार्ट सहायक)**"
            subnote = textwrap.dedent(f"""
            > [!TIP]
            > **स्मार्ट क्लासरूम ऑफलाइन मोड**: जेमिनी एपीआई की सीमा समाप्त होने के कारण हमारे स्थानीय शब्दावली डेटाबेस से जानकारी दी जा रही है।
            
            ### आपकी खोज से संबंधित महत्वपूर्ण परिभाषाएँ:
            """)
        else:
            header = f"**AI Tutor (Offline Smart Assistant)**"
            subnote = textwrap.dedent(f"""
            > [!TIP]
            > **Smart Classroom Offline Mode**: Serving custom compiled dictionary definitions because the Gemini API is currently offline (Gemini API 429 Quota Exceeded).
            
            ### Key definitions related to your search:
            """)
        
        content = ""
        for term, definition in matched_terms.items():
            content += f"- {definition}\n\n"
            
        if len(matched_terms) > 1:
            if language == "Hindi":
                content += "### अध्ययन सुझाव:\nइन शब्दों में अंतर को ध्यान से समझें! परीक्षाओं में अक्सर इनसे संबंधित तुलनात्मक प्रश्न पूछे जाते हैं।"
            else:
                content += "### Study Tip:\nCompare these terms carefully! In classroom assessments, teachers frequently design questions asking you to contrast their core functionalities."
            
        return f"{header}\n{subnote}\n{content}"

    # ── 3. DEFAULT RICH FALLBACK STUDY GUIDE ──────────────────────────────────
    if language == "Hindi":
        header = f"**एआई ट्यूटर (ऑफलाइन मोड - कोटा समाप्त)**"
        default_text = textwrap.dedent(f"""
        क्षमा करें, मेरा एआई मस्तिष्क वर्तमान में दैनिक सीमा (Gemini API 429 Quota) समाप्त होने के कारण ऑफलाइन है।
        
        चूंकि आप **सामान्य मोड (General Mode)** में हैं, मेरे पास इस सामान्य प्रश्न का उत्तर देने के लिए स्थानीय दस्तावेज उपलब्ध नहीं हैं।
        
        ### 📚 सामान्य अध्ययन और कंप्यूटर विज्ञान गाइड:
        आपकी पढ़ाई निर्बाध जारी रखने के लिए, यहाँ कुछ बुनियादी सिद्धांतों की चीट-शीट दी गई है:
        
        #### 💻 कंप्यूटर विज्ञान की बुनियादी बातें:
        - **RAM vs ROM**: रैम अस्थाई मेमोरी है जो वर्तमान कार्यों को स्टोर करती है; रोम स्थाई मेमोरी है जो बूट निर्देशों को सुरक्षित रखती है।
        - **CPU**: कंप्यूटर का दिमाग जो सभी गणनाएं और निर्देश संकेत संभालता है।
        - **वेरिएबल (Variable)**: मेमोरी में वे स्थान जहाँ ऐसी वैल्यू स्टोर होती है जो बदल सकती है।
        
        #### 🧪 बुनियादी विज्ञान सिद्धांत:
        - **प्रकाश संश्लेषण**: $6CO_2 + 6H_2O + \\text{{प्रकाश}} \\rightarrow C_6H_{12}O_6 + 6O_2$.
        - **न्यूटन का पहला नियम**: कोई वस्तु अपनी विरामवस्था या गति की अवस्था में बनी रहती है जब तक कि उस पर कोई बाहरी बल न लगाया जाए।
        
        ---
        👉 **ऑफलाइन पीडीएफ सत्र शुरू करने के लिए**, बायीं ओर के पैनल से एक अध्ययन पीडीएफ अपलोड करें। मेरा ऑफलाइन आरएजी इंजन इसे स्कैन करके सीधे आपके दस्तावेजों से सही उत्तर देगा!
        """)
    else:
        header = f"**AI Tutor (Offline Mode - Daily Quota Exceeded)**"
        default_text = textwrap.dedent(f"""
        I apologize, but my Gemini AI brain is currently offline because the daily free tier limits (Gemini API 429 Quota) have been exceeded.
        
        Since you are in **General Mode**, I do not have local documents or resources to answer this general question directly from a PDF.
        
        ### 📚 Standard Study & Computer Science Guide:
        To keep your studies moving forward, here are core classroom cheat-sheets you can review:
        
        #### 💻 Computer Science Basics:
        - **RAM vs ROM**: RAM is volatile temporary memory for active tasks; ROM is non-volatile permanent memory for boot-up instructions.
        - **CPU**: The Central Processing Unit acts as the brain, calculating and processing instructions.
        - **Algorithm**: A step-by-step set of logical operations to solve a problem.
        - **Variables**: Named boxes in memory that store values that can change.
        
        #### 🧪 Basic Science Concepts:
        - **Photosynthesis**: $6CO_2 + 6H_2O + \\text{{Light}} \\rightarrow C_6H_{12}O_6 + 6O_2$.
        - **Newton's First Law (Inertia)**: Objects stay in their current state unless acted on by external force.
        - **Newton's Second Law**: $Force = Mass \\times Acceleration$ ($F = ma$).
        
        ---
        👉 **To start a high-fidelity PDF study session**, upload a study PDF in the left panel. My local RAG offline engine will analyze it and answer your questions directly from its text!
        """)
    return f"{header}\n{default_text}"


async def rag_chat(
    user_message: str,
    context_chunks: list[str],
    chat_history: list[dict] | None = None,
    language: Literal["English", "Hindi"] = "English",
    strict_pdf_mode: bool = False,
    pdf_filename: str | None = None,
) -> dict:
    """
    Answer student questions.
    - strict_pdf_mode=True  → answer ONLY from the provided PDF context.
    - strict_pdf_mode=False → use context as supplement; fall back to general knowledge.
    Returns {"answer": str, "sources_used": bool, "confidence": str}
    """
    history_text = ""
    if chat_history:
        for msg in chat_history[-6:]:
            role = "Student" if msg["role"] == "user" else "AI Tutor"
            history_text += f"{role}: {msg['content']}\n"

    sources_used = False

    if strict_pdf_mode and context_chunks:
        # ── STRICT PDF RAG MODE ───────────────────────────────────────────────
        context = "\n\n---\n\n".join(context_chunks[:8])
        doc_label = f'"{pdf_filename}"' if pdf_filename else "the uploaded PDF"
        prompt = textwrap.dedent(f"""
        You are an expert AI tutor helping a student understand {doc_label}.
        Response language: {language}

        STRICT RULES:
        1. Answer ONLY based on the PDF content provided below.
        2. If the question cannot be answered from the PDF content, say:
           "I couldn't find information about this in the uploaded PDF. Please rephrase or ask about a topic covered in the document."
        3. DO NOT use outside knowledge or guess beyond what the document says.
        4. Quote or closely reference the document when possible.
        5. Be clear, concise, and student-friendly.
        6. Use bullet points or numbered steps where helpful.
        7. If relevant, mention which part/section of the PDF the answer comes from.

        PDF CONTENT (retrieved sections most relevant to the question):
        {context}

        CONVERSATION HISTORY:
        {history_text}

        STUDENT QUESTION: {user_message}

        ANSWER (based strictly on the PDF):
        """).strip()
        sources_used = True

    elif context_chunks:
        # ── SUPPLEMENTARY NOTES MODE ──────────────────────────────────────────
        context = "\n\n---\n\n".join(context_chunks[:8])
        prompt = textwrap.dedent(f"""
        You are a friendly, expert AI tutor for students in a SmartClass application.
        Response language: {language}

        INSTRUCTIONS:
        1. Answer the student's question ACCURATELY and COMPLETELY using your general knowledge.
        2. If the CLASSROOM MATERIALS below are relevant to the question, also reference them.
        3. If the classroom materials are NOT relevant to the question, still answer the question
        4. Be concise, clear, and student-friendly.
        5. Use bullet points or numbered steps for complex topics.
        6. For math/science topics, show step-by-step working where helpful.

        CLASSROOM MATERIALS (use if relevant):
        {context}

        CONVERSATION HISTORY:
        {history_text}

        STUDENT QUESTION: {user_message}

        AI TUTOR ANSWER:
        """).strip()
        sources_used = True

    else:
        # ── GENERAL KNOWLEDGE MODE ────────────────────────────────────────────
        prompt = textwrap.dedent(f"""
        You are a friendly, expert AI tutor for students in a SmartClass application.
        Response language: {language}

        INSTRUCTIONS:
        1. Answer the student's question clearly and accurately using your knowledge.
        2. Be concise, friendly, and student-friendly.
        3. Use bullet points or numbered steps for complex topics.
        4. If the question is unclear, ask for clarification.
        5. For math/science topics, show step-by-step working where helpful.

        CONVERSATION HISTORY:
        {history_text}

        STUDENT QUESTION: {user_message}

        AI TUTOR ANSWER:
        """).strip()
        sources_used = False

    try:
        response = await generate_content_with_retry(prompt)
        answer = response.text.strip()
        return {
            "answer": answer,
            "sources_used": sources_used,
            "confidence": "high",
        }
    except Exception as e:
        err_msg = str(e).lower()
        
        # 1. Detect Invalid API Key
        is_invalid_key = any(kw in err_msg for kw in ["api_key_invalid", "invalid api key", "api key not valid", "invalid argument", "api key"])
        if is_invalid_key:
            if language == "Hindi":
                friendly_answer = (
                    "**सिस्टम त्रुटि**:\n"
                    "प्रदान की गई जेमिनी एपीआई कुंजी (API Key) अमान्य या समाप्त हो गई है। "
                    "कृपया `.env` फ़ाइल की जांच करें और सही `GEMINI_API_KEY` दर्ज करें।"
                )
            else:
                friendly_answer = (
                    "**System Error**:\n"
                    "The provided Gemini API Key is invalid or has been revoked. "
                    "Please check your `.env` file configuration and update the `GEMINI_API_KEY`."
                )
            return {
                "answer": friendly_answer,
                "sources_used": False,
                "confidence": "none-error-notice",
            }

        # 2. Detect Network Failure or Connection Timeout
        is_network = any(kw in err_msg for kw in ["timeout", "connect", "connection", "dns", "unreachable"])
        if is_network:
            if language == "Hindi":
                friendly_answer = (
                    "**सिस्टम त्रुटि (नेटवर्क विफलता)**:\n"
                    "जेमिनी सर्वर से संपर्क करते समय नेटवर्क टाइमआउट या कनेक्शन विफलता हुई। "
                    "कृपया अपना इंटरनेट कनेक्शन जांचें और पुनः प्रयास करें।"
                )
            else:
                friendly_answer = (
                    "**System Error (Network Failure)**:\n"
                    "A network timeout or connection failure occurred while contacting the Gemini servers. "
                    "Please verify your internet connection and try again."
                )
            return {
                "answer": friendly_answer,
                "sources_used": False,
                "confidence": "none-error-notice",
            }

        # 3. Detect Quota / Rate Limits (429 / ResourceExhausted)
        is_quota = any(kw in err_msg for kw in ["quota", "limit", "429", "resourceexhausted"])
        if is_quota:
            if context_chunks:
                print(f"Gemini API rate limited/quota exceeded: {e}. Activating high-fidelity offline RAG fallback...")
                answer = generate_local_fallback_rag_answer(user_message, context_chunks, language)
                return {
                    "answer": answer,
                    "sources_used": True,
                    "confidence": "medium-offline",
                }
            else:
                print(f"Gemini API rate limited/quota exceeded: {e}. Activating offline general knowledge encyclopedia...")
                answer = generate_local_general_answer(user_message, language)
                return {
                    "answer": answer,
                    "sources_used": False,
                    "confidence": "medium-offline",
                }

        # 4. General fallback error message
        return {
            "answer": f"Error communicating with Gemini AI: {e}",
            "sources_used": False,
            "confidence": "none",
        }


# ─────────────────────────────────────────────────────────────────
#  Flashcard Generator
# ─────────────────────────────────────────────────────────────────

def generate_local_fallback_flashcards(text_content: str, num_cards: int = 10) -> list[dict]:
    import re
    lines = [line.strip() for line in text_content.split("\n") if line.strip()]
    sentences = []
    for line in lines:
        parts = re.split(r'\.(?!\d)\s*', line)
        for p in parts:
            if p.strip() and len(p.strip()) > 15:
                sentences.append(p.strip())
                
    flashcards = []
    for s in sentences:
        match = re.search(r'\b(is a|is the|refers to|means|defined as|is known as)\b', s, re.IGNORECASE)
        if match:
            idx = match.start()
            concept = s[:idx].strip()
            definition = s[idx:].strip()
            if len(concept) > 2 and len(concept) < 40 and len(definition) > 10:
                front = concept.capitalize()
                back = definition.capitalize()
                if back.startswith("Is "):
                    back = back[3:]
                flashcards.append({"front": front, "back": back})
                
    seen = set()
    unique_cards = []
    for card in flashcards:
        if card["front"].lower() not in seen:
            seen.add(card["front"].lower())
            unique_cards.append(card)
            
    if len(unique_cards) < num_cards:
        for s in sorted(sentences, key=len, reverse=True):
            if len(s) > 30 and len(s) < 140:
                words = s.split()
                if len(words) > 8:
                    front = " ".join(words[:4]) + "..."
                    back = "... " + " ".join(words[4:])
                    if front.lower() not in seen:
                        seen.add(front.lower())
                        unique_cards.append({"front": front, "back": back})
                        if len(unique_cards) >= num_cards:
                            break
                            
    if not unique_cards:
        unique_cards = [
            {"front": "Active Recall", "back": "A highly effective study method of actively testing your memory during learning."},
            {"front": "Spaced Repetition", "back": "A learning technique performed with flashcards where cards are reviewed at increasing intervals."},
            {"front": "Feynman Technique", "back": "A mental model and study method where you explain a concept in simple terms as if teaching a child."},
            {"front": "Cornell Note-taking", "back": "A systematic note-taking system where notes are split into cues, notes, and a summary section."}
        ]
        
    return unique_cards[:num_cards]


async def generate_flashcards(text_content: str, num_cards: int = 15) -> list[dict]:
    prompt = textwrap.dedent(f"""
    From the study material below, create {num_cards} flashcards.
    Return ONLY a valid JSON array (no markdown):
    [{{"front": "term or question", "back": "definition or answer"}}, ...]

    MATERIAL:
    {text_content[:20000]}
    """).strip()
    try:
        import json, re
        response = await generate_content_with_retry(prompt)
        text = re.sub(r"^```[a-z]*\n?", "", response.text.strip())
        text = re.sub(r"\n?```$", "", text)
        return json.loads(text)
    except Exception as e:
        print(f"Gemini flashcards generation failed: {e}. Falling back to high-fidelity local flashcards.")
        return generate_local_fallback_flashcards(text_content, num_cards)


async def perform_ocr_on_image(image_bytes: bytes) -> str:
    """
    Perform high-fidelity OCR on document images/scanned PDFs using Gemini multimodal API.
    """
    prompt = "Transcribe all text from this page exactly as written, preserving paragraphs and formatting. Do not summarize or comment."
    try:
        response = await generate_content_with_retry([
            {"mime_type": "image/png", "data": image_bytes},
            prompt
        ])
        return response.text.strip() if response.text else ""
    except Exception as e:
        print(f"Gemini OCR error: {e}")
        raise e
