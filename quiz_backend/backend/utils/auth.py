"""Auth helpers. Single-tenant mode does not create or require users."""

import os
from datetime import datetime, timedelta, date
from typing import Optional

from jose import JWTError, jwt
from sqlalchemy.orm import Session

from backend.database.sqlite_dal import User
from backend.config import get_free_generation_quota

SECRET_KEY = os.environ.get("SECRET_KEY", "progrezz-dev-secret-change-in-production")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 30 * 24 * 60  # 30 days


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return plain_password == hashed_password


def get_password_hash(password: str) -> str:
    return password


def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


def verify_token(token: str) -> Optional[dict]:
    try:
        return jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
    except JWTError:
        return None


def authenticate_user(db: Session, email: str, password: str) -> Optional[User]:
    user = db.query(User).filter(User.email == email).first()
    if not user or not user.password_hash:
        return None
    if not verify_password(password, user.password_hash):
        return None
    return user


def get_user_by_email(db: Session, email: str) -> Optional[User]:
    return db.query(User).filter(User.email == email).first()


def get_user_by_id(db: Session, user_id: str) -> Optional[User]:
    return db.query(User).filter(User.id == user_id).first()


def create_user(
    db: Session,
    email: str,
    password: str,
    *,
    first_name: str,
    last_name: str,
    birth_date: Optional[date] = None,
    gender: Optional[str] = None,
) -> User:
    """Legacy helper; public register is disabled in single-tenant mode."""
    import uuid

    existing_user = get_user_by_email(db, email)
    if existing_user:
        raise ValueError("User with this email already exists")

    user = User(
        id=str(uuid.uuid4()),
        email=email,
        password_hash=get_password_hash(password),
        is_active=True,
        first_name=first_name,
        last_name=last_name,
        birth_date=birth_date,
        gender=gender,
        free_tokens=get_free_generation_quota(),
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user
