"""Background feat notes match the 2014 feat catalog names."""

from __future__ import annotations

import importlib.util
import json
from pathlib import Path
from typing import Any

from alembic.config import Config
from alembic.script import ScriptDirectory

BACKEND = Path(__file__).resolve().parents[1]
MIGRATION = BACKEND / "alembic/versions/b14bgnames01_background_feat_names.py"
BG_SPEC = BACKEND / "data/backgrounds/phb2014_background_catalog_spec.json"
FEAT_DIR = BACKEND / "data/feats"


def _load():
    spec = importlib.util.spec_from_file_location("b14bgnames01", MIGRATION)
    assert spec and spec.loader
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def _feat_names() -> dict[str, str]:
    out: dict[str, str] = {}
    for path in sorted(FEAT_DIR.glob("*2014_feat_catalog_spec.json")):
        payload = json.loads(path.read_text(encoding="utf-8"))
        for row in payload.get("feats") or []:
            out[str(row["slug"])] = str(row["name_ru"])
    return out


def _backgrounds() -> dict[str, dict[str, Any]]:
    payload = json.loads(BG_SPEC.read_text(encoding="utf-8"))
    return {str(row["slug"]): row for row in payload.get("backgrounds") or []}


class FakeConn:
    def __init__(self) -> None:
        self.rows: dict[str, dict[str, Any]] = {}

    def execute(self, statement: Any, params: dict[str, Any] | None = None) -> None:
        params = params or {}
        sql = str(statement)
        if sql.strip().startswith("UPDATE catalog_entries"):
            self.rows[params["slug"]] = json.loads(params["data"])
            return
        raise AssertionError(sql)


def test_lorehold_note_matches_granted_feat_name() -> None:
    feats = _feat_names()
    lorehold = _backgrounds()["lorehold-student"]
    data = lorehold["data"]
    feat_name = feats[data["granted_feat_slug"]]
    assert feat_name == "Поступивший в Стриксхейвен"
    assert feat_name in data["feat_note_ru"]
    assert feat_name in data["feature_text_ru"]
    assert "Посвящённый Стриксхейвена" not in data["feat_note_ru"]
    assert "Посвящённый Стриксхейвена" not in BG_SPEC.read_text(encoding="utf-8")


def test_rewarded_choice_names_match_catalog() -> None:
    feats = _feat_names()
    rewarded = _backgrounds()["rewarded"]["data"]
    names = [feats[slug] for slug in rewarded["granted_feat_slugs"]]
    assert names == ["Везунчик", "Посвящённый в магию", "Одарённый"]
    note = rewarded["feat_note_ru"]
    text = rewarded["feature_text_ru"]
    for name in names:
        assert name in note
        assert name in text
    assert "Везучий" not in note
    assert "Умелый" not in note


def test_gate_warden_keeps_background_name() -> None:
    gate = _backgrounds()["gate-warden"]
    assert gate["name_ru"] == "Хранитель врат"
    data = gate["data"]
    feat_name = _feat_names()[data["granted_feat_slug"]]
    assert feat_name == "Наследник внешних планов"
    assert feat_name in data["feat_note_ru"]
    assert feat_name in data["feature_text_ru"]
    assert "Наследник Внешних Планов" not in data["feature_text_ru"]


def test_migration_rewrites_rows_and_is_idempotent() -> None:
    mod = _load()
    rows = mod.load_named_backgrounds()
    assert set(rows) == set(mod.SLUGS)
    conn = FakeConn()
    mod.apply_catalog(conn)
    first = json.dumps(conn.rows, ensure_ascii=False, sort_keys=True)
    mod.apply_catalog(conn)
    second = json.dumps(conn.rows, ensure_ascii=False, sort_keys=True)
    assert first == second
    assert set(conn.rows) == set(mod.SLUGS)
    assert "Поступивший в Стриксхейвен" in conn.rows["lorehold-student"]["feat_note_ru"]
    assert "Наследник внешних планов" in conn.rows["gate-warden"]["feature_text_ru"]


def test_revision_follows_feat_catalog() -> None:
    mod = _load()
    assert mod.revision == "b14bgnames01"
    assert mod.down_revision == "b14featcat01"
    cfg = Config(str(BACKEND / "alembic.ini"))
    script = ScriptDirectory.from_config(cfg)
    assert script.get_heads() == ["r14tiefscag01"]
