import asyncio
import os
import sys
from datetime import datetime

# Adjust path to import backend modules
BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.append(BACKEND_DIR)

# Set correct env variables from .env
from dotenv import load_dotenv
load_dotenv(os.path.join(BACKEND_DIR, ".env"))

from routes.attendance_routes import send_twilio_sms, _build_absent_sms
from config.database import users_collection

async def main():
    student_name = "Rohit kumar"
    # Find student details in MongoDB
    student = await users_collection.find_one({"name": student_name})
    if not student:
        # Try case-insensitive or partial match
        student = await users_collection.find_one({"name": {"$regex": f"^{student_name}$", "$options": "i"}})
        
    if not student:
        print(f"❌ Error: Student '{student_name}' not found in MongoDB!")
        return

    parent_phone = student.get("parent_phone", "")
    parent_name = student.get("parent_name", "")
    roll_number = student.get("roll_number", "")
    sname = student.get("name", student_name)

    if not parent_phone:
        print(f"❌ Error: Parent phone number not set for '{sname}'!")
        return

    print(f"📱 Found student '{sname}' with parent phone: {parent_phone}")

    # Build the absent message
    message = await _build_absent_sms(sname, roll_number)
    print(f"\n💬 Message to send:\n--------------------\n{message}\n--------------------")

    print("\n🚀 Dispatching SMS...")
    # Send the SMS
    success = await send_twilio_sms(parent_phone, message, student_name=sname)
    
    if success:
        print("\n✅ SMS sent successfully to parent's phone! 🎉")
    else:
        print("\n❌ SMS sending failed.")
        print("👉 Please make sure you have configured valid TWILIO_* credentials in backend/.env")
        print("👉 If using a Twilio Trial Account, make sure the number +919709036030 is added to your 'Verified Caller IDs' in Twilio Console.")

if __name__ == "__main__":
    asyncio.run(main())
