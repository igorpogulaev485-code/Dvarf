from __future__ import annotations

from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

ThemeId = Literal["str", "dex", "con", "int", "wis", "cha"]
AbilityColorsMode = Literal["identity", "theme"]
OnboardingSegment = Literal["dnd_new", "product_new", "skip"]
AppearanceTheme = Literal["light-designer3", "leaf-classic"]
AppearanceBgLight = Literal["parchment", "ivory", "linen", "stone", "moss", "azure"]
AppearanceBgDark = Literal["ink", "graphite", "night", "oak", "tar", "slate"]
AppearanceFont = Literal["antiqua", "grotesk", "ustav", "pischaya", "rukopis", "tablichnaya"]
AppearanceSurvey = Literal["pending", "later", "done"]


class OnboardingStatePayload(BaseModel):
    """Durable onboarding flags stored on the user (ONB-03).

    Session-only pendingReadyBridge / pendingSheetTour stay in the browser.
    """

    model_config = ConfigDict(extra="ignore")

    version: Literal[1] = 1
    welcomeDone: bool = False
    segment: OnboardingSegment | None = None
    sheetTourDone: bool = False
    lobbyTourDone: bool = False
    createHintVersion: int | None = None
    helpOpened: bool | None = None


def _blank_to_none(value: str | None) -> str | None:
    if value is None:
        return None
    stripped = value.strip()
    return stripped or None


def normalize_phone(value: str | None) -> str | None:
    """Accept masked RU input; store as +7XXXXXXXXXX or None."""
    cleaned = _blank_to_none(value)
    if cleaned is None:
        return None

    digits = "".join(ch for ch in cleaned if ch.isdigit())
    if digits.startswith("8") and len(digits) == 11:
        digits = "7" + digits[1:]
    if digits.startswith("7") and len(digits) == 11:
        return f"+{digits}"
    if len(digits) == 10:
        return f"+7{digits}"

    raise ValueError("Укажите телефон в формате +7 (XXX) XXX-XX-XX")


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    email: str | None = None
    login: str | None = None
    display_name: str | None = None
    full_name: str | None = None
    phone: str | None = None
    avatar_url: str | None = None
    theme_id: ThemeId = "wis"
    ability_colors: AbilityColorsMode = "identity"
    appearance_theme: AppearanceTheme = "light-designer3"
    appearance_bg_light: AppearanceBgLight = "parchment"
    appearance_bg_dark: AppearanceBgDark = "ink"
    appearance_font: AppearanceFont = "antiqua"
    appearance_survey: AppearanceSurvey = "pending"
    onboarding: OnboardingStatePayload | None = None
    email_verified_at: datetime | None = None
    created_at: datetime
    updated_at: datetime
    providers: list[str] = Field(default_factory=list)
    # Подсказка для ссылки в кабинете. Права всегда проверяются на сервере.
    is_admin: bool = False


class UserUpdateRequest(BaseModel):
    display_name: str | None = Field(default=None, max_length=128)
    full_name: str | None = Field(default=None, max_length=255)
    phone: str | None = Field(default=None, max_length=32)
    theme_id: ThemeId | None = None
    ability_colors: AbilityColorsMode | None = None
    appearance_theme: AppearanceTheme | None = None
    appearance_bg_light: AppearanceBgLight | None = None
    appearance_bg_dark: AppearanceBgDark | None = None
    appearance_font: AppearanceFont | None = None
    appearance_survey: AppearanceSurvey | None = None
    onboarding: OnboardingStatePayload | None = None

    @field_validator("display_name", "full_name", mode="before")
    @classmethod
    def empty_string_to_none(cls, value: object) -> object:
        if isinstance(value, str):
            return _blank_to_none(value)
        return value

    @field_validator("phone", mode="before")
    @classmethod
    def normalize_phone_field(cls, value: object) -> object:
        if value is None or isinstance(value, str):
            return normalize_phone(value)
        return value
