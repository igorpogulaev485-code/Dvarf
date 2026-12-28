"""v2 appearance fields on /auth/me serialize + PATCH (no live DB)."""

from __future__ import annotations

from datetime import UTC, datetime
from types import SimpleNamespace
from unittest.mock import MagicMock
from uuid import uuid4

import pytest
from pydantic import ValidationError

from app.schemas.user import UserUpdateRequest
from app.services.auth import AuthService, serialize_user


def _user(**kwargs):
    now = datetime.now(UTC)
    base = dict(
        id=uuid4(),
        email="player@example.com",
        login=None,
        display_name="Игрок",
        full_name=None,
        phone=None,
        avatar_url=None,
        theme_id="wis",
        ability_colors="identity",
        appearance_theme="light-designer3",
        appearance_bg_light="parchment",
        appearance_bg_dark="ink",
        appearance_font="antiqua",
        appearance_survey="pending",
        onboarding=None,
        email_verified_at=None,
        created_at=now,
        updated_at=now,
        identities=[],
    )
    base.update(kwargs)
    return SimpleNamespace(**base)


def test_serialize_user_includes_v2_appearance_defaults():
    out = serialize_user(_user())
    assert out.theme_id == "wis"
    assert out.ability_colors == "identity"
    assert out.appearance_theme == "light-designer3"
    assert out.appearance_bg_light == "parchment"
    assert out.appearance_bg_dark == "ink"
    assert out.appearance_font == "antiqua"
    assert out.appearance_survey == "pending"


def test_serialize_user_falls_back_when_v2_fields_missing_or_invalid():
    out = serialize_user(
        _user(
            appearance_theme="nope",
            appearance_bg_light=None,
            appearance_bg_dark="parchment",
            appearance_font="",
            appearance_survey="maybe",
        )
    )
    assert out.appearance_theme == "light-designer3"
    assert out.appearance_bg_light == "parchment"
    assert out.appearance_bg_dark == "ink"
    assert out.appearance_font == "antiqua"
    assert out.appearance_survey == "pending"


def test_update_request_rejects_invalid_v2_values():
    with pytest.raises(ValidationError):
        UserUpdateRequest.model_validate({"appearance_theme": "parchment"})
    with pytest.raises(ValidationError):
        UserUpdateRequest.model_validate({"appearance_bg_light": "ink"})
    with pytest.raises(ValidationError):
        UserUpdateRequest.model_validate({"appearance_bg_dark": "ivory"})
    with pytest.raises(ValidationError):
        UserUpdateRequest.model_validate({"appearance_font": "comic"})
    with pytest.raises(ValidationError):
        UserUpdateRequest.model_validate({"appearance_survey": "skipped"})


def test_update_me_writes_v2_appearance_and_keeps_wave_a_theme():
    user = _user(theme_id="cha", ability_colors="theme")
    db = MagicMock()
    svc = AuthService(db)
    svc.users = MagicMock()
    svc.users.get_by_id.return_value = user

    result = svc.update_me(
        user.id,
        UserUpdateRequest(
            appearance_theme="leaf-classic",
            appearance_bg_light="linen",
            appearance_bg_dark="oak",
            appearance_font="tablichnaya",
            appearance_survey="done",
            theme_id="str",
            ability_colors="identity",
        ),
    )
    assert user.appearance_theme == "leaf-classic"
    assert user.appearance_bg_light == "linen"
    assert user.appearance_bg_dark == "oak"
    assert user.appearance_font == "tablichnaya"
    assert user.appearance_survey == "done"
    assert user.theme_id == "str"
    assert user.ability_colors == "identity"
    assert result.appearance_theme == "leaf-classic"
    assert result.appearance_survey == "done"
    db.commit.assert_called()


def test_update_me_wave_a_patch_leaves_v2_fields():
    user = _user(
        appearance_theme="leaf-classic",
        appearance_bg_dark="slate",
        appearance_font="rukopis",
        appearance_survey="later",
    )
    db = MagicMock()
    svc = AuthService(db)
    svc.users = MagicMock()
    svc.users.get_by_id.return_value = user

    svc.update_me(user.id, UserUpdateRequest(theme_id="dex", ability_colors="theme"))
    assert user.theme_id == "dex"
    assert user.ability_colors == "theme"
    assert user.appearance_theme == "leaf-classic"
    assert user.appearance_bg_dark == "slate"
    assert user.appearance_font == "rukopis"
    assert user.appearance_survey == "later"
