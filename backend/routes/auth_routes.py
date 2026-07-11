"""Auth routes – register, login, /me  (clean, no duplicate attendance endpoint)"""

from fastapi import APIRouter, HTTPException, Depends, status
from models.schemas import UserCreate, UserLogin, Token
from config.database import users_collection
from utils.auth import get_password_hash, verify_password, create_access_token, get_current_user
from datetime import datetime

router = APIRouter()


@router.post("/register", summary="Register a new user (student or teacher)")
async def register(user: UserCreate):
    email_lower = user.email.lower()

    existing = await users_collection.find_one({"email": email_lower})
    if existing:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Email already registered")

    if user.role not in ["student", "teacher", "admin"]:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST,
                            detail="Invalid role. Choose: student | teacher | admin")

    user_doc = {
        "name": user.name,
        "email": email_lower,
        "password": get_password_hash(user.password),
        "role": user.role,
        "created_at": datetime.utcnow(),
        "face_encoding": None,
    }
    await users_collection.insert_one(user_doc)
    return {"status": "success", "message": f"User '{user.name}' registered successfully"}


@router.post("/login", response_model=Token, summary="Login and receive JWT")
async def login(user: UserLogin):
    email_lower = user.email.lower()
    db_user = await users_collection.find_one({"email": email_lower})

    if not db_user or not verify_password(user.password, db_user["password"]):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED,
                            detail="Invalid email or password")

    token_data = {
        "sub": str(db_user["_id"]),
        "email": db_user["email"],
        "role": db_user["role"],
    }
    access_token = create_access_token(data=token_data)
    return {"access_token": access_token, "token_type": "bearer"}


@router.get("/me", summary="Get current user profile")
async def get_me(current_user: dict = Depends(get_current_user)):
    return {
        "id": str(current_user["_id"]),
        "name": current_user["name"],
        "email": current_user["email"],
        "role": current_user["role"],
        "face_registered": current_user.get("face_encoding") is not None,
        "roll_number": current_user.get("roll_number"),
        "parent_phone": current_user.get("parent_phone"),
        "parent_name": current_user.get("parent_name"),
        "department": current_user.get("department"),
        "semester": current_user.get("semester"),
    }
