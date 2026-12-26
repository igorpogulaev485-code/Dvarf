"""v2 appearance migration: chain, single head, idempotent upgrade/downgrade."""

from __future__ import annotations

import importlib.util
from pathlib import Path
from typing import Any

from alembic.config import Config
from alembic.script import ScriptDirectory

BACKEND = Path(__file__).resolve().parents[1]
MIGRATION = BACKEND / "alembic/versions/v2appear01_user_v2_appearance.py"


def _load_migration():
    spec = importlib.util.spec_from_file_location("v2appear01", MIGRATION)
    assert spec and spec.loader
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


class FakeInspector:
    def __init__(self, columns: dict[str, set[str]] | None = None):
        self.columns = columns or {}

    def get_columns(self, table: str) -> list[dict[str, Any]]:
        return [{"name": n} for n in self.columns.get(table, set())]


class FakeBind:
    def __init__(self, inspector: FakeInspector):
        self.inspector = inspector


class FakeOp:
    def __init__(self, bind: FakeBind):
        self._bind = bind
        self.added_columns: list[tuple[str, str]] = []
        self.dropped_columns: list[tuple[str, str]] = []

    def get_bind(self) -> FakeBind:
        return self._bind

    def add_column(self, table: str, column):  # noqa: ANN001
        self.added_columns.append((table, column.name))
        self._bind.inspector.columns.setdefault(table, set()).add(column.name)

    def drop_column(self, table: str, name: str):
        self.dropped_columns.append((table, name))
        cols = self._bind.inspector.columns.setdefault(table, set())
        cols.discard(name)


def test_migration_revision_chain():
    mod = _load_migration()
    assert mod.revision == "v2appear01"
    assert mod.down_revision == "b14text01"


def test_alembic_single_head_is_v2appear01():
    cfg = Config(str(BACKEND / "alembic.ini"))
    cfg.set_main_option("script_location", str(BACKEND / "alembic"))
    script = ScriptDirectory.from_config(cfg)
    assert script.get_heads() == ["v2appear01"]


def test_upgrade_downgrade_idempotent(monkeypatch):
    mod = _load_migration()
    inspector = FakeInspector(columns={"users": {"id", "email", "theme_id"}})
    bind = FakeBind(inspector)
    fake = FakeOp(bind)

    import alembic.op as alembic_op
    import sqlalchemy as sa

    monkeypatch.setattr(alembic_op, "get_bind", fake.get_bind)
    monkeypatch.setattr(alembic_op, "add_column", fake.add_column)
    monkeypatch.setattr(alembic_op, "drop_column", fake.drop_column)
    monkeypatch.setattr(sa, "inspect", lambda _bind: inspector)
    monkeypatch.setattr(mod, "op", fake)
    monkeypatch.setattr(mod.sa, "inspect", lambda _bind: inspector)

    mod.upgrade()
    for name in (
        "appearance_theme",
        "appearance_bg_light",
        "appearance_bg_dark",
        "appearance_font",
        "appearance_survey",
    ):
        assert ("users", name) in fake.added_columns
        assert name in inspector.columns["users"]

    fake.added_columns.clear()
    mod.upgrade()
    assert fake.added_columns == []

    mod.downgrade()
    for name in (
        "appearance_theme",
        "appearance_bg_light",
        "appearance_bg_dark",
        "appearance_font",
        "appearance_survey",
    ):
        assert ("users", name) in fake.dropped_columns
        assert name not in inspector.columns["users"]

    fake.dropped_columns.clear()
    mod.downgrade()
    assert fake.dropped_columns == []
