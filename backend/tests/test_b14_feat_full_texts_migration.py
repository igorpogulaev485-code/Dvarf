"""2014 feat full texts: length, complete sentences, one Alembic head."""

from __future__ import annotations

import importlib.util
import json
from pathlib import Path
from typing import Any

from alembic.config import Config
from alembic.script import ScriptDirectory

MIGRATION = (
    Path(__file__).resolve().parents[1]
    / "alembic/versions/b14feattext01_feats2014_full_texts.py"
)

# Previous short paraphrases. Full text must be longer, except Skilled,
# whose PHB sentence was already the whole rule and stays that length.
SHORT_BEFORE = {
    "strike_of_the_giants": 263,
    "knight_of_the_crown": 246,
    "planar_wanderer": 277,
    "prodigy": 138,
}


def _load():
    spec = importlib.util.spec_from_file_location("b14feattext01", MIGRATION)
    assert spec and spec.loader
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


class _Mappings:
    def __init__(self, rows: list[dict[str, Any]]):
        self._rows = rows

    def first(self) -> dict[str, Any] | None:
        return self._rows[0] if self._rows else None


class _Result:
    def __init__(self, rows: list[dict[str, Any]]):
        self._rows = rows

    def mappings(self) -> _Mappings:
        return _Mappings(self._rows)


class FakeConn:
    def __init__(self) -> None:
        self.rows: dict[str, dict[str, Any]] = {}

    def execute(self, statement: Any, params: dict[str, Any] | None = None) -> _Result:
        sql = str(statement)
        params = params or {}
        if "FROM catalog_entries" in sql and "kind = 'feat'" in sql:
            row = self.rows.get(params["slug"])
            return _Result([{"id": row["id"]}] if row else [])
        if sql.strip().startswith("UPDATE catalog_entries"):
            for row in self.rows.values():
                if row["id"] == params["id"]:
                    row["name_ru"] = params["name_ru"]
                    row["name_en"] = params["name_en"]
                    row["source"] = params["source"]
                    row["data"] = json.loads(params["data"])
                    row["sort_order"] = params["sort_order"]
            return _Result([])
        if sql.strip().startswith("INSERT INTO catalog_entries"):
            self.rows[params["slug"]] = {
                "id": params["id"],
                "name_ru": params["name_ru"],
                "name_en": params["name_en"],
                "source": params["source"],
                "data": json.loads(params["data"]),
                "sort_order": params["sort_order"],
            }
            return _Result([])
        raise AssertionError(sql)


def _ends_cleanly(text: str) -> bool:
    stripped = text.rstrip()
    if stripped[-1] in ".!?»":
        return True
    last = stripped.splitlines()[-1]
    return "|" in last and not last.endswith((" ", "-", "—"))


def test_full_texts_replace_short_paraphrases() -> None:
    mod = _load()
    rows = mod.load_feats()
    assert len(mod.FULL_TEXT_SLUGS) == 56
    for slug in mod.FULL_TEXT_SLUGS:
        text = rows[slug]["data"]["benefits_ru"]
        assert isinstance(text, str) and text.strip()
        assert _ends_cleanly(text), slug
        low = text.lower()
        assert "ttg" not in low
        assert "отметь вручную" not in low
        assert "sareas" not in low
        if slug != "skilled":
            assert len(text) > SHORT_BEFORE.get(slug, 80), slug
    strike = rows["strike_of_the_giants"]["data"]["benefits_ru"]
    assert len(strike) > SHORT_BEFORE["strike_of_the_giants"]
    for name in ("Холмовой удар", "Каменный удар", "Ледяной удар", "Огненный удар", "Облачный удар", "Штормовой удар"):
        assert name in strike
    crown = rows["knight_of_the_crown"]["data"]["benefits_ru"]
    assert "Командный клич" in crown
    assert crown.rstrip().endswith(".")
    planar = rows["planar_wanderer"]["data"]["benefits_ru"]
    assert "Взломщик порталов" in planar
    assert "Чувство порталов" in planar
    prodigy = rows["prodigy"]["data"]["benefits_ru"]
    assert "одним навыком" in prodigy
    assert "одним набором инструментов" in prodigy
    assert "компетентность" in prodigy
    skilled = rows["skilled"]["data"]["benefits_ru"]
    assert skilled == "Вы получаете владение любой комбинацией из трёх навыков или инструментов на ваш выбор."
    mark = rows["aberrant_dragonmark"]["data"]["benefits_ru"]
    assert "Телосложения" in mark
    assert "Изъяны искаженной метки" in mark
    assert "Эпический дар" not in mark
    squire = rows["squire_of_solamnia"]["data"]["benefits_ru"]
    assert "Точный удар" in squire
    assert "Членство в рыцарском ордене" not in squire
    # Catalog names from the previous slice stay put.
    assert rows["lucky"]["name_ru"] == "Везунчик"
    assert rows["prodigy"]["name_ru"] == "Вундеркинд"
    assert rows["strixhaven_initiate"]["name_ru"] == "Поступивший в Стриксхейвен"


def test_migration_rewrites_rows_and_is_idempotent() -> None:
    mod = _load()
    conn = FakeConn()
    conn.rows["strike_of_the_giants"] = {
        "id": "feat-strike",
        "name_ru": "old",
        "name_en": "old",
        "source": "bpgg",
        "data": {"source": "bpgg", "benefits_ru": "коротко"},
        "sort_order": 1,
    }
    mod.apply_catalog(conn)
    first = json.dumps(conn.rows, ensure_ascii=False, sort_keys=True)
    mod.apply_catalog(conn)
    second = json.dumps(conn.rows, ensure_ascii=False, sort_keys=True)
    assert first == second
    assert len(conn.rows) == 106
    assert conn.rows["strike_of_the_giants"]["name_ru"] == "Удар великанов"
    assert "Холмовой удар" in conn.rows["strike_of_the_giants"]["data"]["benefits_ru"]
    assert conn.rows["knight_of_the_crown"]["data"]["benefits_ru"].rstrip().endswith(".")
    assert conn.rows["prodigy"]["name_ru"] == "Вундеркинд"


def test_revision_follows_background_feat_names() -> None:
    mod = _load()
    assert mod.revision == "b14feattext01"
    assert mod.down_revision == "b14bgnames01"
    cfg = Config(str(Path(__file__).resolve().parents[1] / "alembic.ini"))
    script = ScriptDirectory.from_config(cfg)
    assert script.get_heads() == ["b14feattext01"]
