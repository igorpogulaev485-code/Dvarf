"""2014 feat catalog migration: names, sources, grants, one head."""

from __future__ import annotations

import importlib.util
import json
from pathlib import Path
from typing import Any

from alembic.config import Config
from alembic.script import ScriptDirectory

MIGRATION = (
    Path(__file__).resolve().parents[1]
    / "alembic/versions/b14featcat01_feats2014_catalog_data.py"
)


def _load():
    spec = importlib.util.spec_from_file_location("b14featcat01", MIGRATION)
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


def test_spec_catalog_fixes() -> None:
    mod = _load()
    rows = mod.load_feats()
    assert len(rows) == 106
    accuracy = rows["elven_accuracy"]
    assert accuracy["source"] == "xge"
    assert accuracy["data"]["source"] == "xge"
    blade = rows["revenant_blade"]
    assert blade["name_ru"] == "Призрачный клинок"
    assert blade["source"] == "erlw"
    assert blade["data"]["prerequisites"]["races_any"] == ["elf"]
    assert "weapon_proficiencies" not in blade["data"]["grants"]
    assert "half_elf" not in blade["data"]["prerequisites"]["races_any"]
    assert "+1 к КД" in blade["data"]["benefits_ru"]
    assert "фехтовальное" in blade["data"]["benefits_ru"]
    assert rows["lucky"]["name_ru"] == "Везунчик"
    assert rows["skulker"]["name_ru"] == "Проныра"
    assert rows["stealthy"]["name_ru"] == "Скрытный (UA)"
    assert rows["athlete"]["data"]["prerequisites_ru"] is None
    assert rows["athlete"]["data"]["prerequisites"] == {}
    assert not str(rows["ritual_caster"]["data"]["benefits_ru"]).startswith("Предпосылка")
    svir = rows["svirfneblin_magic"]
    assert svir["source"] == "scag"
    assert svir["data"]["source"] == "scag"
    mark = rows["aberrant_dragonmark"]
    assert mark["name_ru"] == "Искажённая метка дракона"
    assert mark["data"]["prerequisites"]["no_dragonmark"] is True
    assert mark["data"]["grants"]["casting_ability"] == "con"
    assert all(choice.get("id") != "cast" for choice in mark["data"]["choices"])
    prodigy = rows["prodigy"]["data"]["choices"][0]
    assert prodigy["skill_count"] == 1
    assert prodigy["tool_count"] == 1
    assert rows["gunner"]["data"]["grants"]["weapon_proficiencies"] == ["Огнестрельное оружие"]
    assert "Великаний подкидыш" in rows["strike_of_the_giants"]["data"]["prerequisites_ru"]
    college = rows["strixhaven_initiate"]["data"]["choices"][0]["options"][0]["label_ru"]
    assert "Свет" in college
    assert "Light" not in college
    assert rows["scion_of_the_outer_planes"]["data"]["prerequisites"]["campaign_ru"] == "Плэйнскейп"
    assert rows["squire_of_solamnia"]["data"]["prerequisites"]["campaign_ru"] == "Сага о Копье"
    assert "экспертиз" not in rows["squat_nimbleness"]["data"]["benefits_ru"]
    assert "захвата" in rows["squat_nimbleness"]["data"]["benefits_ru"]


def test_migration_rewrites_rows_and_is_idempotent() -> None:
    mod = _load()
    conn = FakeConn()
    conn.rows["elven_accuracy"] = {
        "id": "feat-elven",
        "name_ru": "old",
        "name_en": "old",
        "source": "tce",
        "data": {"source": "tce", "stale": True},
        "sort_order": 1,
    }
    conn.rows["revenant_blade"] = {
        "id": "feat-blade",
        "name_ru": "Клинок вернувшегося",
        "name_en": "Revenant Blade",
        "source": "wgte",
        "data": {
            "source": "wgte",
            "prerequisites": {"races_any": ["elf", "half_elf"]},
            "grants": {"weapon_proficiencies": ["Двуклинковый ятаган"]},
        },
        "sort_order": 1,
    }
    mod.apply_catalog(conn)
    first = json.dumps(conn.rows, ensure_ascii=False, sort_keys=True)
    mod.apply_catalog(conn)
    second = json.dumps(conn.rows, ensure_ascii=False, sort_keys=True)
    assert first == second
    assert len(conn.rows) == 106
    assert conn.rows["elven_accuracy"]["source"] == "xge"
    assert conn.rows["elven_accuracy"]["data"].get("stale") is None
    assert conn.rows["revenant_blade"]["source"] == "erlw"
    assert conn.rows["revenant_blade"]["name_ru"] == "Призрачный клинок"
    assert conn.rows["lucky"]["name_ru"] == "Везунчик"
    assert conn.rows["athlete"]["data"]["prerequisites_ru"] is None


def test_revision_follows_background_gold() -> None:
    mod = _load()
    assert mod.revision == "b14featcat01"
    assert mod.down_revision == "b14bggold01"
    cfg = Config(str(Path(__file__).resolve().parents[1] / "alembic.ini"))
    script = ScriptDirectory.from_config(cfg)
    assert script.get_heads() == ["r14tiefscag01"]
