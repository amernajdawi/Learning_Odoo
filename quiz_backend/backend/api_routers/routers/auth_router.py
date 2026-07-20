from datetime import date
from enum import Enum
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from pydantic import BaseModel, EmailStr, Field
from fastapi.responses import JSONResponse

from backend.database.db import get_db
from backend.database.sqlite_dal import User, Subscription
from backend.utils.auth import (
    authenticate_user,
    create_access_token,
    get_user_by_id,
    verify_token,
)
from backend.utils.admin import get_user_account_type
from backend.utils.credits import count_monthly_generations
from backend.config import get_pro_generation_limit

router = APIRouter()

# Optional by default — missing/invalid tokens fall back to the shared guest user
optional_oauth2_scheme = OAuth2PasswordBearer(tokenUrl="auth/login", auto_error=False)


class Gender(str, Enum):
    male = "male"
    female = "female"
    non_binary = "non_binary"
    prefer_not_to_say = "prefer_not_to_say"
    other = "other"


class UserRegister(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6, max_length=72)
    first_name: str = Field(..., min_length=1, max_length=100)
    last_name: str = Field(..., min_length=1, max_length=100)
    birth_date: date
    gender: Gender


class SubscriptionInfo(BaseModel):
    plan_type: str
    status: str
    current_period_end: Optional[str] = None
    cancel_at_period_end: bool = False
    monthly_generations: Optional[int] = None
    remaining_generations: Optional[int] = None
    monthly_limit: Optional[int] = None


class UserResponse(BaseModel):
    id: str
    email: str
    is_active: bool
    first_name: Optional[str]
    last_name: Optional[str]
    birth_date: Optional[date]
    gender: Optional[Gender]
    free_tokens: Optional[int]
    account_type: Optional[str] = None
    subscription: Optional[SubscriptionInfo] = None


class Token(BaseModel):
    access_token: str
    token_type: str
    user: UserResponse


class UserUpdate(BaseModel):
    first_name: Optional[str] = Field(None, min_length=1, max_length=100)
    last_name: Optional[str] = Field(None, min_length=1, max_length=100)
    birth_date: Optional[date] = None
    gender: Optional[Gender] = None

    def apply(self, user: User) -> None:
        if self.first_name is not None:
            user.first_name = self.first_name
        if self.last_name is not None:
            user.last_name = self.last_name
        if self.birth_date is not None:
            user.birth_date = self.birth_date
        if self.gender is not None:
            user.gender = self.gender.value if isinstance(self.gender, Enum) else self.gender


def _serialize_user(user: User, db: Session) -> UserResponse:
    """Serialize user with subscription information"""
    account_type = get_user_account_type(user)

    active_subscription = db.query(Subscription).filter(
        Subscription.user_id == user.id,
        Subscription.status == "active",
    ).first()

    subscription_info = None
    if active_subscription:
        display_plan_type = active_subscription.plan_type
        if display_plan_type == "premium":
            display_plan_type = "pro"
        elif display_plan_type == "unknown":
            display_plan_type = "pro"

        pro_monthly_limit = get_pro_generation_limit()
        monthly_generations = count_monthly_generations(db, user, active_subscription)
        remaining_generations = max(0, pro_monthly_limit - monthly_generations)

        subscription_info = SubscriptionInfo(
            plan_type=display_plan_type,
            status=active_subscription.status,
            current_period_end=(
                active_subscription.current_period_end.isoformat()
                if active_subscription.current_period_end
                else None
            ),
            cancel_at_period_end=active_subscription.cancel_at_period_end,
            monthly_generations=monthly_generations,
            remaining_generations=remaining_generations,
            monthly_limit=pro_monthly_limit,
        )

    return UserResponse(
        id=user.id,
        email=user.email,
        is_active=user.is_active,
        first_name=user.first_name,
        last_name=user.last_name,
        birth_date=user.birth_date,
        gender=Gender(user.gender) if user.gender else None,
        free_tokens=user.free_tokens,
        account_type=account_type,
        subscription=subscription_info,
    )


def _validate_birth_date(birth_date_value: date) -> None:
    today = date.today()
    if birth_date_value > today:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Birth date cannot be in the future",
        )

    age_years = today.year - birth_date_value.year - (
        (today.month, today.day) < (birth_date_value.month, birth_date_value.day)
    )
    if age_years < 13:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You must be at least 13 years old to register",
        )


async def get_current_user_dependency(
    token: Optional[str] = Depends(optional_oauth2_scheme),
    db: Session = Depends(get_db),
) -> Optional[User]:
    """
    Single-tenant mode: no required user.
    A valid Bearer token still resolves to that user (admin/legacy);
    otherwise returns None — product routes must tolerate anonymous access.
    """
    if not token:
        return None
    payload = verify_token(token)
    if not payload:
        return None
    user_id = payload.get("sub")
    if not user_id:
        return None
    user = get_user_by_id(db, user_id)
    if user and user.is_active:
        return user
    return None


async def get_optional_current_user_dependency(
    token: Optional[str] = Depends(optional_oauth2_scheme),
    db: Session = Depends(get_db),
) -> Optional[User]:
    return await get_current_user_dependency(token=token, db=db)


@router.post("/guest")
async def guest_session():
    """Removed in single-tenant mode — no guest accounts."""
    raise HTTPException(
        status_code=status.HTTP_410_GONE,
        detail="Guest sessions are disabled. This app runs without user accounts.",
    )


@router.post("/register", status_code=status.HTTP_410_GONE)
async def register(user_data: UserRegister):
    """Registration disabled in single-tenant mode."""
    _ = user_data
    raise HTTPException(
        status_code=status.HTTP_410_GONE,
        detail="Registration is disabled. This app runs without user accounts.",
    )


@router.post("/login", status_code=status.HTTP_410_GONE)
async def login(form_data: OAuth2PasswordRequestForm = Depends()):
    """Login disabled in single-tenant mode."""
    _ = form_data
    raise HTTPException(
        status_code=status.HTTP_410_GONE,
        detail="Login is disabled. This app runs without user accounts.",
    )


@router.get("/me")
async def get_current_user(
    current_user: Optional[User] = Depends(get_current_user_dependency),
    db: Session = Depends(get_db),
):
    """No authenticated user in single-tenant mode."""
    if not current_user:
        return JSONResponse(
            content={"authenticated": False, "user": None},
            headers={"Content-Type": "application/json; charset=utf-8"},
        )
    return _serialize_user(current_user, db)


@router.get("/me/subscription", tags=["Subscription"])
async def get_current_user_subscription(
    current_user: Optional[User] = Depends(get_current_user_dependency),
    db: Session = Depends(get_db),
) -> JSONResponse:
    """Subscription info — always free/unlimited in single-tenant mode."""
    if not current_user:
        return JSONResponse(
            content={
                "has_subscription": False,
                "plan_type": None,
                "status": None,
                "unlimited": True,
            },
            headers={"Content-Type": "application/json; charset=utf-8"},
        )

    active_subscription = db.query(Subscription).filter(
        Subscription.user_id == current_user.id,
        Subscription.status == "active",
    ).first()

    if active_subscription:
        display_plan_type = active_subscription.plan_type
        if display_plan_type == "premium":
            display_plan_type = "pro"
        elif display_plan_type == "unknown":
            display_plan_type = "pro"

        pro_monthly_limit = get_pro_generation_limit()
        monthly_generations = count_monthly_generations(db, current_user, active_subscription)
        remaining_generations = max(0, pro_monthly_limit - monthly_generations)

        return JSONResponse(
            content={
                "has_subscription": True,
                "plan_type": display_plan_type,
                "status": active_subscription.status,
                "current_period_end": (
                    active_subscription.current_period_end.isoformat()
                    if active_subscription.current_period_end
                    else None
                ),
                "cancel_at_period_end": active_subscription.cancel_at_period_end,
                "stripe_subscription_id": active_subscription.stripe_subscription_id,
                "monthly_generations": monthly_generations,
                "remaining_generations": remaining_generations,
                "monthly_limit": pro_monthly_limit,
            },
            headers={"Content-Type": "application/json; charset=utf-8"},
        )

    return JSONResponse(
        content={
            "has_subscription": False,
            "plan_type": None,
            "status": None,
            "unlimited": True,
        },
        headers={"Content-Type": "application/json; charset=utf-8"},
    )


@router.put("/me", status_code=status.HTTP_410_GONE)
async def update_current_user(update_data: UserUpdate):
    _ = update_data
    raise HTTPException(
        status_code=status.HTTP_410_GONE,
        detail="Profile updates are disabled. This app runs without user accounts.",
    )
