import sys
import os
import asyncio
from datetime import datetime, date
import uuid

# Add the backend directory to path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from config.database import use_mock

async def main():
    print(f"Database mode: {'Mock/JSON File' if use_mock else 'MongoDB'}")
    
    if use_mock:
        from config.database import load_all_stores, save_all_stores
        from bson import ObjectId
        
        stores = load_all_stores()
        
        # 1. Update/Add Student-Parent details
        parents = stores.setdefault("student_parents", [])
        # Remove existing if any
        parents = [p for p in parents if p.get("student_name") != "Rohit Kumar"]
        parents.append({
            "_id": ObjectId(),
            "student_name": "Rohit Kumar",
            "parent_name": "Parent of Rohit Kumar",
            "parent_phone": "970903630",
            "parent_email": "parent.rohit@example.com",
            "created_at": datetime.utcnow()
        })
        stores["student_parents"] = parents
        
        # 2. Add an Attendance Session for testing
        sessions = stores.setdefault("attendance_sessions", [])
        # Deactivate previous active session
        for s in sessions:
            s["is_active"] = False
        
        session_id = ObjectId()
        sessions.append({
            "_id": session_id,
            "class_name": "Data Structures & Algorithms",
            "start_time": datetime.utcnow(),
            "end_time": datetime.utcnow(),
            "attendance_window_seconds": 10,
            "is_active": True,
            "created_by": "admin",
            "date": date.today().isoformat()
        })
        stores["attendance_sessions"] = sessions
        
        # 3. Simulate absence and generate notification message
        attendance = stores.setdefault("attendance", [])
        # Remove existing today's attendance for Rohit Kumar
        attendance = [a for a in attendance if not (a.get("student_name") == "Rohit Kumar" and a.get("date") == date.today().isoformat())]
        
        absent_record = {
            "_id": ObjectId(),
            "student_id": f"auto-absent-{uuid.uuid4()}",
            "student_name": "Rohit Kumar",
            "parent_name": "Parent of Rohit Kumar",
            "parent_phone": "970903630",
            "parent_email": "parent.rohit@example.com",
            "timestamp": datetime.utcnow(),
            "status": "absent",
            "date": date.today().isoformat(),
            "liveness_passed": False,
            "confidence": 0.0,
            "notification_status": "simulated_sent",
            "verification_method": "auto_expired",
            "session_id": str(session_id),
        }
        attendance.append(absent_record)
        stores["attendance"] = attendance
        
        # Generate parent notification
        notifications = stores.setdefault("absent_notifications", [])
        notification_msg = (
            f"Dear Parent, Rohit Kumar was absent today. "
            f"Please check attendance details in SmartClass."
        )
        notification_record = {
            "_id": ObjectId(),
            "student_name": "Rohit Kumar",
            "parent_name": "Parent of Rohit Kumar",
            "parent_phone": "970903630",
            "parent_email": "parent.rohit@example.com",
            "message": notification_msg,
            "attendance_status": "absent",
            "notification_status": "simulated_sent",
            "status": "pending",
            "date": date.today().isoformat(),
            "timestamp": datetime.utcnow()
        }
        notifications.append(notification_record)
        stores["absent_notifications"] = notifications
        
        save_all_stores(stores)
        print("✅ Mock Database seeded successfully.")
        print(f"Generated Notification Message:\n\n{notification_msg}\n")
        
    else:
        # MongoDB Active
        from config.database import database
        from bson import ObjectId
        
        student_parents_collection = database.get_collection("student_parents")
        attendance_sessions_collection = database.get_collection("attendance_sessions")
        attendance_collection = database.get_collection("attendance")
        absent_notifications_collection = database.get_collection("absent_notifications")
        
        # 1. Update/Add Student-Parent details
        await student_parents_collection.delete_many({"student_name": "Rohit Kumar"})
        await student_parents_collection.insert_one({
            "student_name": "Rohit Kumar",
            "parent_name": "Parent of Rohit Kumar",
            "parent_phone": "970903630",
            "parent_email": "parent.rohit@example.com",
            "created_at": datetime.utcnow()
        })
        
        # 2. Add an Attendance Session for testing
        await attendance_sessions_collection.update_many({"is_active": True}, {"$set": {"is_active": False}})
        session_res = await attendance_sessions_collection.insert_one({
            "class_name": "Data Structures & Algorithms",
            "start_time": datetime.utcnow(),
            "end_time": datetime.utcnow(),
            "attendance_window_seconds": 10,
            "is_active": True,
            "created_by": "admin",
            "date": date.today().isoformat()
        })
        session_id = session_res.inserted_id
        
        # 3. Simulate absence and generate notification message
        await attendance_collection.delete_many({"student_name": "Rohit Kumar", "date": date.today().isoformat()})
        await attendance_collection.insert_one({
            "student_id": f"auto-absent-{uuid.uuid4()}",
            "student_name": "Rohit Kumar",
            "parent_name": "Parent of Rohit Kumar",
            "parent_phone": "970903630",
            "parent_email": "parent.rohit@example.com",
            "timestamp": datetime.utcnow(),
            "status": "absent",
            "date": date.today().isoformat(),
            "liveness_passed": False,
            "confidence": 0.0,
            "notification_status": "simulated_sent",
            "verification_method": "auto_expired",
            "session_id": str(session_id),
        })
        
        notification_msg = (
            f"Dear Parent, Rohit Kumar was absent today. "
            f"Please check attendance details in SmartClass."
        )
        await absent_notifications_collection.insert_one({
            "student_name": "Rohit Kumar",
            "parent_name": "Parent of Rohit Kumar",
            "parent_phone": "970903630",
            "parent_email": "parent.rohit@example.com",
            "message": notification_msg,
            "attendance_status": "absent",
            "notification_status": "simulated_sent",
            "status": "pending",
            "date": date.today().isoformat(),
            "timestamp": datetime.utcnow()
        })
        
        print("✅ MongoDB seeded successfully.")
        print(f"Generated Notification Message:\n\n{notification_msg}\n")

if __name__ == "__main__":
    asyncio.run(main())
