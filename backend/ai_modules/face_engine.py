"""
face_engine.py — Real face recognition engine using face_recognition + OpenCV + MongoDB
"""
import face_recognition
import numpy as np
import cv2
from datetime import datetime, date
from motor.motor_asyncio import AsyncIOMotorClient
import os

MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017")
_client = AsyncIOMotorClient(MONGO_URI)
db = _client["smart_classroom"]

students_col = db["students"]
attendance_col = db["attendance_logs"]


def _bytes_to_rgb(image_bytes: bytes):
    """Convert raw image bytes → RGB numpy array."""
    nparr = np.frombuffer(image_bytes, np.uint8)
    bgr = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
    if bgr is None:
        raise ValueError("Could not decode image")
    return cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)


async def register_face(image_bytes: bytes, name: str, roll_no: str) -> dict:
    """
    Encode the face in the image and store in MongoDB.
    Returns {"success": True/False, "message": str}
    """
    try:
        rgb = _bytes_to_rgb(image_bytes)
        encodings = face_recognition.face_encodings(rgb)
        if not encodings:
            return {"success": False, "message": "No face detected in the image."}

        encoding = encodings[0].tolist()  # Convert numpy → plain list for MongoDB

        # Check if roll_no already registered → update encoding
        existing = await students_col.find_one({"roll_no": roll_no})
        if existing:
            await students_col.update_one(
                {"roll_no": roll_no},
                {"$set": {"face_encoding": encoding, "name": name}}
            )
            return {"success": True, "message": f"Face encoding updated for {name} ({roll_no})."}
        else:
            await students_col.insert_one({
                "name": name,
                "roll_no": roll_no,
                "face_encoding": encoding,
                "registered_at": datetime.utcnow().isoformat()
            })
            return {"success": True, "message": f"Student {name} ({roll_no}) registered successfully."}

    except Exception as e:
        return {"success": False, "message": f"Error: {str(e)}"}


async def recognize_face(image_bytes: bytes) -> dict:
    """
    Compare face in image against all registered students.
    Returns best match with confidence score.
    """
    try:
        rgb = _bytes_to_rgb(image_bytes)
        unknown_encodings = face_recognition.face_encodings(rgb)
        if not unknown_encodings:
            return {"success": False, "message": "No face detected in image."}

        unknown_enc = unknown_encodings[0]

        # Load all known encodings from MongoDB
        students = await students_col.find({}, {"name": 1, "roll_no": 1, "face_encoding": 1}).to_list(1000)
        if not students:
            return {"success": False, "message": "No students registered yet."}

        known_encodings = [np.array(s["face_encoding"]) for s in students]
        known_names = [s["name"] for s in students]
        known_rolls = [s["roll_no"] for s in students]
        known_ids = [str(s["_id"]) for s in students]

        distances = face_recognition.face_distance(known_encodings, unknown_enc)
        best_idx = int(np.argmin(distances))
        best_distance = float(distances[best_idx])
        confidence = round((1 - best_distance) * 100, 2)

        THRESHOLD = 0.5
        if best_distance > THRESHOLD:
            return {
                "success": False,
                "message": "No match found.",
                "confidence": confidence
            }

        matched_student = {
            "student_id": known_ids[best_idx],
            "name": known_names[best_idx],
            "roll_no": known_rolls[best_idx],
            "confidence": confidence
        }
        return {"success": True, **matched_student}

    except Exception as e:
        return {"success": False, "message": f"Error: {str(e)}"}


async def mark_attendance(student_id: str, name: str, roll_no: str, confidence: float) -> dict:
    """
    Mark attendance if not already marked today.
    """
    today = date.today().isoformat()
    existing = await attendance_col.find_one({"roll_no": roll_no, "date": today})
    if existing:
        return {
            "success": False,
            "already_marked": True,
            "message": f"Attendance already marked for {name} today."
        }

    record = {
        "student_id": student_id,
        "name": name,
        "roll_no": roll_no,
        "confidence": confidence,
        "status": "present",
        "timestamp": datetime.utcnow().isoformat(),
        "date": today
    }
    await attendance_col.insert_one(record)
    return {"success": True, "already_marked": False, "message": f"Attendance marked for {name}."}


async def get_logs(limit: int = 50) -> list:
    """Fetch latest attendance logs."""
    logs = await attendance_col.find({}, {"_id": 0}).sort("timestamp", -1).limit(limit).to_list(limit)
    return logs


async def get_analytics() -> dict:
    """Compute attendance analytics."""
    today = date.today().isoformat()
    all_students = await students_col.count_documents({})
    present_today = await attendance_col.count_documents({"date": today})
    absent_today = max(0, all_students - present_today)
    pct = round((present_today / all_students * 100), 1) if all_students else 0

    # Weekly logs (last 7 days)
    from datetime import timedelta
    weekly = []
    for i in range(6, -1, -1):
        day = (date.today() - timedelta(days=i)).isoformat()
        count = await attendance_col.count_documents({"date": day})
        weekly.append({"date": day, "present": count})

    # Monthly logs (last 30 days grouped by week)
    monthly = []
    for week in range(4):
        start = date.today() - timedelta(days=(week + 1) * 7)
        end = date.today() - timedelta(days=week * 7)
        total = 0
        for i in range(7):
            d = (start + timedelta(days=i)).isoformat()
            count = await attendance_col.count_documents({"date": d})
            total += count
        monthly.insert(0, {"week": f"Week {4 - week}", "present": total})

    return {
        "total_students": all_students,
        "present_today": present_today,
        "absent_today": absent_today,
        "attendance_percentage": pct,
        "weekly": weekly,
        "monthly": monthly
    }
