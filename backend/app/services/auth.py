from __future__ import annotations

import hashlib
import logging
import secrets
from datetime import UTC, datetime, timedelta
from uuid import UUID

from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.exceptions import AppError, ConflictError, NotFoundError, UnauthorizedError
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    verify_password,
)
from app.models.user import AuthProvider, AuthSession, User
from app.repositories.auth_session import AuthSessionRepository
from app.repositories.email_change import EmailChangeRepository
from app.repositories.email_verification import EmailVerificationRepository
from app.repositories.password_reset import PasswordResetRepository
from app.repositories.user import UserRepository
from app.schemas.auth import (
    AuthSessionListResponse,
    AuthSessionResponse,
    ChangePasswordResponse,
    DeleteAccountResponse,
    EmailChangeConfirmResponse,
    EmailChangeRequestResponse,
    ForgotPasswordResponse,
    RegisterResponse,
    ResendVerificationResponse,
    ResetPasswordResponse,
    RevokeSessionsResponse,
    TokenResponse,
)
from app.schemas.user import OnboardingStatePayload, UserResponse, UserUpdateRequest
from app.services.oauth.base import OAuthProfile

logger = logging.getLogger(__name__)

_APPEARANCE_THEME = {"light-designer3", "leaf-classic"}
_APPEARANCE_BG_LIGHT = {"parchment", "ivory", "linen", "stone", "moss", "azure"}
_APPEARANCE_BG_DARK = {"ink", "graphite", "night", "oak", "tar", "slate"}
_APPEARANCE_FONT = {"antiqua", "grotesk", "ustav", "pischaya", "rukopis", "tablichnaya"}
_APPEARANCE_SURVEY = {"pending", "later", "done"}


def _pick_allowed(value: object, allowed: set[str], default: str) -> str:
    if isinstance(value, str) and value in allowed:
        return value
    return default


def normalize_onboarding_payload(raw: object | None) -> OnboardingStatePayload | None:
    """Parse stored JSONB / PATCH body into a stable payload; None if empty/unset."""
    if raw is None:
        return None
    if isinstance(raw, OnboardingStatePayload):
        return raw
    if not isinstance(raw, dict):
        return None
    if not raw:
        return None
    try:
        return OnboardingStatePayload.model_validate(raw)
    except Exception:
        logger.warning("Ignoring invalid users.onboarding payload")
        return None


def serialize_user(
    user: User,
    *,
    db: Session | None = None,
    is_admin: bool | None = None,
) -> UserResponse:
    theme_id = getattr(user, "theme_id", None) or "wis"
    ability_colors = getattr(user, "ability_colors", None) or "identity"
    if theme_id not in {"str", "dex", "con", "int", "wis", "cha"}:
        theme_id = "wis"
    if ability_colors not in {"identity", "theme"}:
        ability_colors = "identity"
    appearance_theme = _pick_allowed(
        getattr(user, "appearance_theme", None),
        _APPEARANCE_THEME,
        "light-designer3",
    )
    appearance_bg_light = _pick_allowed(
        getattr(user, "appearance_bg_light", None),
        _APPEARANCE_BG_LIGHT,
        "parchment",
    )
    appearance_bg_dark = _pick_allowed(
        getattr(user, "appearance_bg_dark", None),
        _APPEARANCE_BG_DARK,
        "ink",
    )
    appearance_font = _pick_allowed(
        getattr(user, "appearance_font", None),
        _APPEARANCE_FONT,
        "antiqua",
    )
    appearance_survey = _pick_allowed(
        getattr(user, "appearance_survey", None),
        _APPEARANCE_SURVEY,
        "pending",
    )
    onboarding = normalize_onboarding_payload(getattr(user, "onboarding", None))
    admin_flag = bool(is_admin) if is_admin is not None else False
    if is_admin is None and db is not None:
        from app.services.admin import hint_is_admin

        admin_flag = hint_is_admin(db, user)
    return UserResponse(
        id=user.id,
        email=user.email,
        login=user.login,
        display_name=user.display_name,
        full_name=user.full_name,
        phone=user.phone,
        avatar_url=user.avatar_url,
        theme_id=theme_id,  # type: ignore[arg-type]
        ability_colors=ability_colors,  # type: ignore[arg-type]
        appearance_theme=appearance_theme,  # type: ignore[arg-type]
        appearance_bg_light=appearance_bg_light,  # type: ignore[arg-type]
        appearance_bg_dark=appearance_bg_dark,  # type: ignore[arg-type]
        appearance_font=appearance_font,  # type: ignore[arg-type]
        appearance_survey=appearance_survey,  # type: ignore[arg-type]
        onboarding=onboarding,
        email_verified_at=user.email_verified_at,
        created_at=user.created_at,
        updated_at=user.updated_at,
        providers=[identity.provider.value for identity in user.identities],
        is_admin=admin_flag,
    )


def _hash_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def _hash_reset_token(token: str) -> str:
    return _hash_token(token)


def serialize_session(session: AuthSession, *, current_id: UUID | None) -> AuthSessionResponse:
    return AuthSessionResponse(
        id=session.id,
        created_at=session.created_at,
        last_seen_at=session.last_seen_at,
        expires_at=session.expires_at,
        user_agent=session.user_agent,
        ip_address=session.ip_address,
        current=current_id is not None and session.id == current_id,
    )


class AuthService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.users = UserRepository(db)
        self.password_resets = PasswordResetRepository(db)
        self.email_changes = EmailChangeRepository(db)
        self.email_verifications = EmailVerificationRepository(db)
        self.sessions = AuthSessionRepository(db)

    def issue_tokens(
        self,
        user: User,
        *,
        user_agent: str | None = None,
        ip_address: str | None = None,
        existing_session: AuthSession | None = None,
    ) -> TokenResponse:
        expires_at = datetime.now(UTC) + timedelta(days=settings.refresh_token_ttl_days)
        ua = (user_agent or "")[:512] or None
        ip = (ip_address or "")[:64] or None

        if existing_session is not None:
            session = existing_session
            # Placeholder hash until refresh token is minted.
            access = create_access_token(user.id, session_id=session.id)
            refresh = create_refresh_token(user.id, session_id=session.id)
            self.sessions.touch(session, refresh_token_hash=_hash_token(refresh))
        else:
            # Create session row first with temporary hash, then mint tokens with sid.
            placeholder = _hash_token(secrets.token_urlsafe(32))
            session = self.sessions.create(
                user_id=user.id,
                refresh_token_hash=placeholder,
                expires_at=expires_at,
                user_agent=ua,
                ip_address=ip,
            )
            access = create_access_token(user.id, session_id=session.id)
            refresh = create_refresh_token(user.id, session_id=session.id)
            session.refresh_token_hash = _hash_token(refresh)
            session.last_seen_at = datetime.now(UTC)
            self.db.add(session)

        self.db.commit()
        loaded = self.users.get_by_id(user.id)
        assert loaded is not None
        return TokenResponse(
            access_token=access,
            refresh_token=refresh,
            user=serialize_user(loaded, db=self.db),
        )

    def _issue_verification_and_send(self, user: User) -> tuple[str, str | None]:
        """Create verification token and send (or stub). Returns (message, debug_url)."""
        from app.services.mail import MailError, send_registration_verify_email, smtp_configured

        assert user.email is not None
        self.email_verifications.invalidate_active_for_user(user.id)
        raw_token = secrets.token_urlsafe(32)
        self.email_verifications.create(
            user_id=user.id,
            token_hash=_hash_reset_token(raw_token),
            expires_at=datetime.now(UTC)
            + timedelta(minutes=settings.email_verification_ttl_minutes),
        )
        self.db.commit()

        verify_url = (
            f"{settings.app_public_url.rstrip('/')}/verify-email?token={raw_token}"
        )
        debug_url: str | None = None

        if settings.auth_email_stub or not smtp_configured():
            logger.info("Email verification stub for %s: %s", user.email, verify_url)
            if settings.auth_email_stub:
                debug_url = verify_url
            message = (
                f"Аккаунт создан. Подтвердите email {user.email} по ссылке ниже "
                "(режим разработки — письмо не отправлялось)."
            )
        else:
            try:
                send_registration_verify_email(to=user.email, verify_url=verify_url)
            except MailError as exc:
                raise AppError(
                    "Не удалось отправить письмо. Попробуйте позже.",
                    code="mail_send_failed",
                    status_code=502,
                ) from exc
            message = (
                f"Мы отправили ссылку подтверждения на {user.email}. "
                "Аккаунт активируется после перехода по ссылке."
            )

        return message, debug_url

    def register(self, email: str, password: str, display_name: str) -> RegisterResponse:
        name = display_name.strip()
        if len(name) < 2:
            raise AppError(
                "Укажите никнейм не короче 2 символов",
                code="display_name_too_short",
                status_code=400,
            )

        existing = self.users.get_by_email(email)
        if existing is not None:
            # Unverified signup stuck without mail: re-apply password/nickname and resend.
            if existing.password_hash and existing.email_verified_at is None:
                existing.password_hash = hash_password(password)
                existing.display_name = name
                self.db.add(existing)
                self.db.commit()
                message, debug_url = self._issue_verification_and_send(existing)
                return RegisterResponse(
                    message=(
                        f"Этот email уже ждёт подтверждения. "
                        f"Мы отправили новую ссылку на {existing.email}."
                    )
                    if not settings.auth_email_stub
                    else message,
                    stub=settings.auth_email_stub,
                    debug_verify_url=debug_url,
                )
            raise ConflictError(
                "Такой email уже зарегистрирован. Войдите или восстановите пароль.",
                code="email_taken",
            )

        user = self.users.create_user(
            email=email,
            password_hash=hash_password(password),
            display_name=name,
            email_verified_at=None,
        )
        self.users.add_identity(
            user=user,
            provider=AuthProvider.password,
            provider_user_id=str(user.id),
        )
        self.db.commit()

        from app.models.product_event import ProductEventType
        from app.services.product_events import record_product_event

        record_product_event(
            self.db,
            ProductEventType.signup,
            user_id=user.id,
        )

        message, debug_url = self._issue_verification_and_send(user)
        return RegisterResponse(
            message=message,
            stub=settings.auth_email_stub,
            debug_verify_url=debug_url,
        )

    def login(
        self,
        email: str,
        password: str,
        *,
        user_agent: str | None = None,
        ip_address: str | None = None,
    ) -> TokenResponse:
        from app.services.admin import raise_if_blocked

        user = self.users.get_by_email(email)
        if user is None or not user.password_hash:
            raise UnauthorizedError("Неверный email или пароль")
        if not verify_password(password, user.password_hash):
            raise UnauthorizedError("Неверный email или пароль")
        if user.email_verified_at is None:
            raise AppError(
                "Подтвердите email по ссылке из письма. Без этого вход недоступен.",
                code="email_not_verified",
                status_code=403,
            )
        raise_if_blocked(user)

        loaded = self.users.get_by_id(user.id)
        assert loaded is not None
        tokens = self.issue_tokens(loaded, user_agent=user_agent, ip_address=ip_address)

        from app.models.product_event import ProductEventType
        from app.services.product_events import record_product_event

        record_product_event(
            self.db,
            ProductEventType.login,
            user_id=loaded.id,
        )
        return tokens

    def verify_email(
        self,
        token: str,
        *,
        user_agent: str | None = None,
        ip_address: str | None = None,
    ) -> TokenResponse:
        record = self.email_verifications.get_active_by_hash(_hash_reset_token(token))
        if record is None or record.user is None:
            raise AppError(
                "Ссылка подтверждения недействительна или устарела",
                code="invalid_verification_token",
                status_code=400,
            )

        user = record.user
        self.users.mark_email_verified(user)
        self.email_verifications.mark_used(record)
        self.db.commit()

        loaded = self.users.get_by_id(user.id)
        assert loaded is not None
        return self.issue_tokens(loaded, user_agent=user_agent, ip_address=ip_address)

    def resend_verification(self, email: str) -> ResendVerificationResponse:
        """Same public message whether or not the account exists / needs verify."""
        public = (
            "Если аккаунт с таким email ждёт подтверждения, мы отправили новую ссылку."
        )
        user = self.users.get_by_email(email)
        debug_url: str | None = None

        if user is not None and user.password_hash and user.email_verified_at is None:
            message, debug_url = self._issue_verification_and_send(user)
            return ResendVerificationResponse(
                message=message,
                stub=settings.auth_email_stub,
                debug_verify_url=debug_url,
            )

        return ResendVerificationResponse(
            message=public,
            stub=settings.auth_email_stub,
            debug_verify_url=None,
        )

    def refresh(
        self,
        refresh_token: str,
        *,
        user_agent: str | None = None,
        ip_address: str | None = None,
    ) -> TokenResponse:
        from sqlalchemy import text
        from sqlalchemy.exc import OperationalError

        # Parallel refresh (several tabs) used to pile UPDATE locks on auth_sessions
        # until nginx 504'd and the character list spun «Загрузка…» forever.
        self.db.execute(text("SET LOCAL lock_timeout = '2s'"))

        try:
            payload = decode_token(refresh_token)
        except Exception as exc:  # noqa: BLE001
            raise UnauthorizedError("Недействительный refresh-токен") from exc

        if payload.get("type") != "refresh":
            raise UnauthorizedError("Недействительный refresh-токен")

        sid_raw = payload.get("sid")
        if not sid_raw:
            raise UnauthorizedError("Сессия устарела — войдите снова")

        try:
            session = self.sessions.get_active_by_id(UUID(str(sid_raw)))
            if session is None or session.refresh_token_hash != _hash_token(refresh_token):
                raise UnauthorizedError("Сессия недействительна — войдите снова")

            user = self.users.get_by_id(UUID(payload["sub"]))
            if user is None or user.id != session.user_id:
                raise UnauthorizedError("Пользователь не найден")

            from app.services.admin import raise_if_blocked

            raise_if_blocked(user)

            if user_agent:
                session.user_agent = user_agent[:512]
            if ip_address:
                session.ip_address = ip_address[:64]

            return self.issue_tokens(
                user,
                user_agent=session.user_agent,
                ip_address=session.ip_address,
                existing_session=session,
            )
        except OperationalError as exc:
            # lock_timeout / deadlock → ask the client to re-login instead of hang.
            self.db.rollback()
            raise UnauthorizedError("Сессия занята — войдите снова") from exc

    def list_sessions(self, user_id: UUID, *, current_session_id: UUID | None) -> AuthSessionListResponse:
        items = [
            serialize_session(session, current_id=current_session_id)
            for session in self.sessions.list_active_for_user(user_id)
        ]
        return AuthSessionListResponse(items=items)

    def revoke_session(
        self,
        user_id: UUID,
        session_id: UUID,
        *,
        current_session_id: UUID | None,
    ) -> RevokeSessionsResponse:
        session = self.sessions.get_by_id(session_id)
        if session is None or session.user_id != user_id:
            raise AppError("Сессия не найдена", code="session_not_found", status_code=404)
        if session.revoked_at is not None:
            return RevokeSessionsResponse(message="Сессия уже завершена", revoked=0)

        self.sessions.revoke(session)
        self.db.commit()
        label = "текущая сессия" if current_session_id == session_id else "сессия"
        return RevokeSessionsResponse(message=f"Завершена {label}", revoked=1)

    def revoke_other_sessions(
        self,
        user_id: UUID,
        *,
        current_session_id: UUID,
    ) -> RevokeSessionsResponse:
        count = self.sessions.revoke_all_for_user(user_id, except_id=current_session_id)
        self.db.commit()
        return RevokeSessionsResponse(
            message="Все остальные сессии завершены",
            revoked=count,
        )

    def revoke_all_sessions(self, user_id: UUID) -> RevokeSessionsResponse:
        count = self.sessions.revoke_all_for_user(user_id)
        self.db.commit()
        return RevokeSessionsResponse(
            message="Все сессии завершены",
            revoked=count,
        )

    def logout_current(self, *, session_id: UUID | None) -> None:
        if session_id is None:
            return
        session = self.sessions.get_by_id(session_id)
        if session is not None and session.revoked_at is None:
            self.sessions.revoke(session)
            self.db.commit()

    def get_me(self, user_id: UUID) -> UserResponse:
        user = self.users.get_by_id(user_id)
        if user is None:
            raise UnauthorizedError("Пользователь не найден")
        return serialize_user(user, db=self.db)

    def update_me(self, user_id: UUID, payload: UserUpdateRequest) -> UserResponse:
        user = self.users.get_by_id(user_id)
        if user is None:
            raise UnauthorizedError("Пользователь не найден")

        data = payload.model_dump(exclude_unset=True)
        if any(key in data for key in ("display_name", "full_name", "phone")):
            self.users.update_profile(
                user,
                display_name=data["display_name"] if "display_name" in data else user.display_name,
                full_name=data["full_name"] if "full_name" in data else user.full_name,
                phone=data["phone"] if "phone" in data else user.phone,
            )
        if "theme_id" in data and data["theme_id"] is not None:
            user.theme_id = data["theme_id"]
            self.db.add(user)
        if "ability_colors" in data and data["ability_colors"] is not None:
            user.ability_colors = data["ability_colors"]
            self.db.add(user)
        for field in (
            "appearance_theme",
            "appearance_bg_light",
            "appearance_bg_dark",
            "appearance_font",
            "appearance_survey",
        ):
            if field in data and data[field] is not None:
                setattr(user, field, data[field])
                self.db.add(user)
        if "onboarding" in data:
            # Explicit null clears server progress (e.g. «Показать подсказки снова»).
            raw = data["onboarding"]
            if raw is None:
                user.onboarding = None
            elif isinstance(raw, OnboardingStatePayload):
                user.onboarding = raw.model_dump(mode="json")
            elif isinstance(raw, dict):
                parsed = normalize_onboarding_payload(raw)
                user.onboarding = parsed.model_dump(mode="json") if parsed else None
            else:
                user.onboarding = None
            self.db.add(user)
        self.db.commit()
        loaded = self.users.get_by_id(user_id)
        assert loaded is not None
        return serialize_user(loaded, db=self.db)

    def login_with_oauth_profile(
        self,
        profile: OAuthProfile,
        *,
        user_agent: str | None = None,
        ip_address: str | None = None,
    ) -> TokenResponse:
        from app.services.admin import raise_if_blocked

        from app.models.product_event import ProductEventType
        from app.services.product_events import record_product_event, record_product_events

        existing = self.users.get_by_identity(profile.provider, profile.provider_user_id)
        if existing is not None:
            raise_if_blocked(existing)
            if profile.avatar_url and not existing.avatar_url:
                existing.avatar_url = profile.avatar_url
                self.db.commit()
                loaded = self.users.get_by_id(existing.id)
                assert loaded is not None
                tokens = self.issue_tokens(loaded, user_agent=user_agent, ip_address=ip_address)
                record_product_event(self.db, ProductEventType.login, user_id=loaded.id)
                return tokens
            tokens = self.issue_tokens(existing, user_agent=user_agent, ip_address=ip_address)
            record_product_event(self.db, ProductEventType.login, user_id=existing.id)
            return tokens

        if profile.email:
            email_owner = self.users.get_by_email(profile.email)
            if email_owner is not None:
                raise ConflictError(
                    "Этот email уже занят другим аккаунтом. Войдите и привяжите способ входа позже в личном кабинете.",
                    code="email_taken",
                )

        user = self.users.create_user(
            email=profile.email,
            display_name=profile.display_name,
            full_name=profile.full_name,
            avatar_url=profile.avatar_url,
            email_verified_at=datetime.now(UTC) if profile.email else None,
        )
        self.users.add_identity(
            user=user,
            provider=profile.provider,
            provider_user_id=profile.provider_user_id,
        )
        self.db.commit()
        loaded = self.users.get_by_id(user.id)
        assert loaded is not None
        tokens = self.issue_tokens(loaded, user_agent=user_agent, ip_address=ip_address)
        record_product_events(
            self.db,
            [
                (ProductEventType.signup, loaded.id, None),
                (ProductEventType.login, loaded.id, None),
            ],
        )
        return tokens

    def link_oauth_profile(self, user_id: UUID, profile: OAuthProfile) -> UserResponse:
        """Attach provider identity to an existing logged-in account (cabinet)."""
        if profile.provider == AuthProvider.password:
            raise AppError(
                "Нельзя привязать пароль через OAuth",
                code="invalid_provider",
                status_code=400,
            )

        user = self.users.get_by_id(user_id)
        if user is None:
            raise NotFoundError("Пользователь не найден")

        owner = self.users.get_by_identity(profile.provider, profile.provider_user_id)
        if owner is not None and owner.id != user.id:
            raise ConflictError(
                "Этот аккаунт Яндекс/VK уже привязан к другому пользователю КриD20.",
                code="oauth_identity_taken",
            )
        if owner is not None and owner.id == user.id:
            return serialize_user(owner, db=self.db)

        already = next(
            (identity for identity in user.identities if identity.provider == profile.provider),
            None,
        )
        if already is not None:
            raise ConflictError(
                "Этот способ входа уже привязан. Сначала отвяжите его, затем привяжите снова.",
                code="oauth_provider_already_linked",
            )

        self.users.add_identity(
            user=user,
            provider=profile.provider,
            provider_user_id=profile.provider_user_id,
        )
        if profile.avatar_url and not user.avatar_url:
            user.avatar_url = profile.avatar_url
        if profile.display_name and not user.display_name:
            user.display_name = profile.display_name
        if profile.full_name and not user.full_name:
            user.full_name = profile.full_name
        self.db.commit()
        loaded = self.users.get_by_id(user.id)
        assert loaded is not None
        return serialize_user(loaded, db=self.db)

    def unlink_oauth_provider(self, user: User, provider: AuthProvider) -> UserResponse:
        if provider == AuthProvider.password:
            raise AppError(
                "Пароль нельзя отвязать здесь — смените или удалите аккаунт.",
                code="cannot_unlink_password",
                status_code=400,
            )
        if provider not in {AuthProvider.yandex, AuthProvider.vk}:
            raise AppError(
                "Неподдерживаемый OAuth-провайдер",
                code="unsupported_provider",
                status_code=400,
            )

        loaded = self.users.get_by_id(user.id)
        if loaded is None:
            raise NotFoundError("Пользователь не найден")

        if not any(identity.provider == provider for identity in loaded.identities):
            raise NotFoundError("Этот способ входа не привязан")

        if len(loaded.identities) <= 1:
            raise AppError(
                "Нельзя отвязать единственный способ входа — иначе вы потеряете доступ к аккаунту.",
                code="last_login_method",
                status_code=400,
            )

        self.users.remove_identity(user=loaded, provider=provider)
        self.db.commit()
        refreshed = self.users.get_by_id(user.id)
        assert refreshed is not None
        return serialize_user(refreshed, db=self.db)

    def forgot_password(self, email: str) -> ForgotPasswordResponse:
        """Always returns the same public message (no email enumeration)."""
        from app.services.mail import MailError, send_password_reset_email, smtp_configured

        if settings.auth_email_stub:
            public_message = (
                "Если аккаунт с таким email существует, ссылка для восстановления "
                "будет показана ниже (режим разработки)."
            )
        else:
            public_message = (
                "Если аккаунт с таким email существует, мы отправили инструкции по восстановлению."
            )

        user = self.users.get_by_email(email)
        debug_reset_url: str | None = None

        if user is not None and user.password_hash and user.email:
            raw_token = secrets.token_urlsafe(32)
            self.password_resets.create(
                user_id=user.id,
                token_hash=_hash_reset_token(raw_token),
                expires_at=datetime.now(UTC)
                + timedelta(minutes=settings.password_reset_ttl_minutes),
            )
            self.db.commit()

            reset_url = f"{settings.app_public_url.rstrip('/')}/reset-password?token={raw_token}"
            if settings.auth_email_stub or not smtp_configured():
                logger.info("Password reset stub for %s: %s", user.email, reset_url)
                if settings.auth_email_stub:
                    debug_reset_url = reset_url
            else:
                try:
                    send_password_reset_email(to=user.email, reset_url=reset_url)
                except MailError as exc:
                    raise AppError(
                        "Не удалось отправить письмо. Попробуйте позже.",
                        code="mail_send_failed",
                        status_code=502,
                    ) from exc

        return ForgotPasswordResponse(
            message=public_message,
            stub=settings.auth_email_stub,
            debug_reset_url=debug_reset_url,
        )

    def reset_password(self, token: str, password: str) -> ResetPasswordResponse:
        record = self.password_resets.get_active_by_hash(_hash_reset_token(token))
        if record is None or record.user is None:
            raise AppError(
                "Ссылка или код восстановления недействительны",
                code="invalid_reset_token",
                status_code=400,
            )

        user = record.user
        user.password_hash = hash_password(password)
        self.password_resets.mark_used(record)
        self.db.commit()
        return ResetPasswordResponse(message="Пароль успешно обновлён. Теперь можно войти.")

    def change_password(
        self,
        user_id: UUID,
        current_password: str,
        new_password: str,
    ) -> ChangePasswordResponse:
        user = self.users.get_by_id(user_id)
        if user is None:
            raise UnauthorizedError("Пользователь не найден")

        if not user.password_hash:
            raise AppError(
                "У аккаунта нет пароля. Сначала войдите через email/пароль или задайте пароль позже.",
                code="password_not_set",
                status_code=400,
            )

        if not verify_password(current_password, user.password_hash):
            raise AppError(
                "Текущий пароль неверный",
                code="wrong_current_password",
                status_code=400,
            )

        if current_password == new_password:
            raise AppError(
                "Новый пароль должен отличаться от текущего",
                code="password_unchanged",
                status_code=400,
            )

        user.password_hash = hash_password(new_password)
        self.db.commit()
        return ChangePasswordResponse(message="Пароль изменён")

    def upload_avatar(self, user_id: UUID, data: bytes, content_type: str | None) -> UserResponse:
        from app.services.avatar import save_avatar_image

        user = self.users.get_by_id(user_id)
        if user is None:
            raise UnauthorizedError("Пользователь не найден")

        avatar_url = save_avatar_image(user_id=user_id, data=data, content_type=content_type)
        self.users.set_avatar_url(user, avatar_url)
        self.db.commit()
        loaded = self.users.get_by_id(user_id)
        assert loaded is not None
        return serialize_user(loaded, db=self.db)

    def delete_avatar(self, user_id: UUID) -> UserResponse:
        from app.services.avatar import delete_avatar_file, is_uploaded_avatar_url

        user = self.users.get_by_id(user_id)
        if user is None:
            raise UnauthorizedError("Пользователь не найден")

        if is_uploaded_avatar_url(user.avatar_url):
            delete_avatar_file(user_id)
        self.users.set_avatar_url(user, None)
        self.db.commit()
        loaded = self.users.get_by_id(user_id)
        assert loaded is not None
        return serialize_user(loaded, db=self.db)

    def request_email_change(self, user_id: UUID, new_email: str) -> EmailChangeRequestResponse:
        """Send confirmation to CURRENT email. Change applies only after confirm."""
        from app.services.mail import MailError, send_email_change_confirm, smtp_configured

        user = self.users.get_by_id(user_id)
        if user is None:
            raise UnauthorizedError("Пользователь не найден")
        if not user.email:
            raise AppError(
                "У аккаунта нет текущей почты — сменить email нельзя",
                code="email_missing",
                status_code=400,
            )

        normalized = new_email.strip().lower()
        if normalized == user.email.lower():
            raise AppError(
                "Новый email совпадает с текущим",
                code="email_unchanged",
                status_code=400,
            )

        existing = self.users.get_by_email(normalized)
        if existing is not None and existing.id != user.id:
            raise ConflictError("Этот email уже занят", code="email_taken")

        self.email_changes.invalidate_active_for_user(user.id)
        raw_token = secrets.token_urlsafe(32)
        self.email_changes.create(
            user_id=user.id,
            new_email=normalized,
            token_hash=_hash_reset_token(raw_token),
            expires_at=datetime.now(UTC)
            + timedelta(minutes=settings.email_change_ttl_minutes),
        )
        self.db.commit()

        confirm_url = (
            f"{settings.app_public_url.rstrip('/')}/confirm-email?token={raw_token}"
        )
        current_email = user.email
        # ADM-QF: смена на bootstrap-адрес — письмо на НОВЫЙ ящик (как в админке).
        bootstrap = (settings.admin_bootstrap_email or "").strip().lower()
        confirm_to_new = bool(bootstrap and normalized == bootstrap)
        mail_to = normalized if confirm_to_new else current_email

        if settings.auth_email_stub or not smtp_configured():
            logger.info(
                "Email change stub for %s → %s (to=%s): %s",
                current_email,
                normalized,
                mail_to,
                confirm_url,
            )
            if confirm_to_new:
                message = (
                    f"Ссылка подтверждения для новой почты готова "
                    f"(режим разработки — письмо на {normalized} не отправлялось)."
                )
            else:
                message = (
                    f"Ссылка подтверждения для смены email готова "
                    f"(режим разработки — письмо на {current_email} не отправлялось)."
                )
            debug_url = confirm_url if settings.auth_email_stub else None
        else:
            try:
                if confirm_to_new:
                    from app.services.mail import send_admin_email_change_confirm

                    send_admin_email_change_confirm(
                        to=normalized,
                        confirm_url=confirm_url,
                    )
                else:
                    send_email_change_confirm(
                        to=current_email,
                        new_email=normalized,
                        confirm_url=confirm_url,
                    )
            except MailError as exc:
                raise AppError(
                    "Не удалось отправить письмо. Попробуйте позже.",
                    code="mail_send_failed",
                    status_code=502,
                ) from exc
            if confirm_to_new:
                message = (
                    f"Мы отправили ссылку подтверждения на новый адрес {normalized}. "
                    "Смена email произойдёт только после перехода по ссылке."
                )
            else:
                message = (
                    f"Мы отправили ссылку подтверждения на текущую почту {current_email}. "
                    "Смена email произойдёт только после перехода по ссылке."
                )
            debug_url = None

        return EmailChangeRequestResponse(
            message=message,
            stub=settings.auth_email_stub,
            debug_confirm_url=debug_url,
        )

    def confirm_email_change(self, token: str) -> EmailChangeConfirmResponse:
        record = self.email_changes.get_active_by_hash(_hash_reset_token(token))
        if record is None or record.user is None:
            raise AppError(
                "Ссылка подтверждения недействительна или устарела",
                code="invalid_email_change_token",
                status_code=400,
            )

        user = record.user
        new_email = record.new_email.lower()
        owner = self.users.get_by_email(new_email)
        if owner is not None and owner.id != user.id:
            raise ConflictError("Этот email уже занят", code="email_taken")

        self.users.set_email(user, new_email)
        if user.email_verified_at is None:
            self.users.mark_email_verified(user)
        self.email_changes.mark_used(record)
        self.db.commit()
        loaded = self.users.get_by_id(user.id)
        assert loaded is not None
        return EmailChangeConfirmResponse(
            message="Email успешно изменён",
            user=serialize_user(loaded, db=self.db),
        )

    def delete_account(
        self,
        user_id: UUID,
        *,
        confirm_email: str,
        password: str | None,
    ) -> DeleteAccountResponse:
        user = self.users.get_by_id(user_id)
        if user is None:
            raise UnauthorizedError("Пользователь не найден")

        if not user.email:
            raise AppError(
                "Нельзя удалить аккаунт без email: обратитесь в поддержку",
                code="email_missing",
                status_code=400,
            )

        if confirm_email.strip().lower() != user.email.lower():
            raise AppError(
                "Введите текущий email для подтверждения удаления",
                code="email_confirm_mismatch",
                status_code=400,
            )

        if user.password_hash:
            if not password:
                raise AppError(
                    "Укажите пароль для подтверждения удаления",
                    code="password_required",
                    status_code=400,
                )
            if not verify_password(password, user.password_hash):
                raise AppError(
                    "Неверный пароль",
                    code="wrong_password",
                    status_code=400,
                )

        from app.services.avatar import delete_avatar_file, is_uploaded_avatar_url

        if is_uploaded_avatar_url(user.avatar_url):
            delete_avatar_file(user.id)

        self.users.delete_user(user)
        self.db.commit()
        return DeleteAccountResponse(
            message="Аккаунт удалён. Все данные стёрты безвозвратно.",
        )
