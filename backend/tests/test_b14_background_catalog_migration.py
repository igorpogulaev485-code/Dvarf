"""Backgrounds 2014 catalog migration: texts, grants, duplicates, one head."""

from __future__ import annotations

import importlib.util
import json
from pathlib import Path
from typing import Any

from alembic.config import Config
from alembic.script import ScriptDirectory

MIGRATION = (
    Path(__file__).resolve().parents[1]
    / "alembic/versions/b14bgcat01_backgrounds2014_catalog_data.py"
)


def _load():
    spec = importlib.util.spec_from_file_location("b14bgcat01", MIGRATION)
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
        self.backgrounds: dict[str, dict[str, Any]] = {}
        self.feats: dict[str, dict[str, Any]] = {}

    def execute(self, statement: Any, params: dict[str, Any] | None = None) -> _Result:
        sql = str(statement)
        params = params or {}
        if "FROM catalog_entries" in sql and "kind = 'feat'" in sql:
            row = self.feats.get(params["slug"])
            return _Result([{"id": row["id"], "data": row["data"]}] if row else [])
        if sql.strip().startswith("UPDATE catalog_entries") and "kind = 'background'" in sql:
            slug = params["slug"]
            if slug in self.backgrounds:
                self.backgrounds[slug].update(
                    {
                        "name_ru": params["name_ru"],
                        "name_en": params["name_en"],
                        "source": params["source"],
                        "data": json.loads(params["data"]),
                    }
                )
            return _Result([])
        if sql.strip().startswith("UPDATE catalog_entries") and "WHERE id" in sql:
            for row in self.feats.values():
                if row["id"] == params["id"]:
                    row["data"] = json.loads(params["data"])
            return _Result([])
        if sql.strip().startswith("DELETE FROM catalog_entries"):
            self.backgrounds.pop(params["slug"], None)
            return _Result([])
        raise AssertionError(sql)


def _seed(conn: FakeConn, mod: Any) -> None:
    for slug in mod.load_backgrounds():
        conn.backgrounds[slug] = {
            "name_ru": "old",
            "name_en": "old",
            "source": "old",
            "data": {"stale": True, "feature_text_ru": "old"},
        }
    for slug in mod.DUPLICATE_SLUGS:
        conn.backgrounds[slug] = {
            "name_ru": "dup",
            "name_en": "dup",
            "source": "dup",
            "data": {"granted_feat_slug": "x"},
        }
    for slug in mod.FEAT_SLUGS:
        conn.feats[slug] = {
            "id": f"feat-{slug}",
            "data": {"prerequisites": {"backgrounds_any": ["old_slug"]}, "keep": True},
        }


def test_spec_catalog_fixes() -> None:
    mod = _load()
    rows = mod.load_backgrounds()
    city = rows["city-watch"]["data"]["feature_text_ru"]
    assert city.startswith("Ваш опыт")
    inheritor = rows["inheritor"]["data"]["feature_text_ru"]
    assert inheritor.endswith("вас.")
    azorius = rows["azorius-functionary"]["data"]["feature_text_ru"]
    assert "Заклинания Гильдии" not in azorius
    giant = rows["giant-foundling"]["data"]
    assert "Удар великанов" in giant["feature_text_ru"]
    assert giant["granted_feat_slug"] == "strike_of_the_giants"
    assert giant["languages"] == ["Великаний"]
    assert giant["languages_choose"] == 1
    phil = rows["planar-philosopher"]["data"]
    assert phil["skill_proficiencies"] == ["arcana"]
    assert phil["skill_choices"]["count"] == 1
    assert len(phil["skill_choices"]["from"]) == 12
    assert rows["knight-of-solamnia"]["data"]["languages_choose"] == 2
    assert rows["gambler"]["data"]["languages_choose"] == 1
    assert rows["plaintiff"]["data"]["languages_choose"] == 1
    assert rows["rakdos-cultist"]["data"]["languages_choose"] == 1
    assert rows["boros-legionnaire"]["data"]["languages_choose"] == 1
    assert rows["clan-crafter"]["data"]["languages"] == []
    assert rows["clan-crafter"]["data"]["languages_choose"] == 1
    assert rows["ruined"]["data"]["tool_choices"]["from"] == ["gaming_sets"]
    assert rows["gladiator"]["data"]["tool_choices"]["from"] == ["musical_instruments"]
    assert rows["failed-merchant"]["name_en"] == "Failed Merchant"
    assert "сторонний" in rows["diplomat"]["data"]["notes_ru"].lower()
    assert rows["sage"]["data"]["starting_equipment"][0]["coinsGp"] == 10
    haunted_pack = rows["haunted-one"]["data"]["starting_equipment"][0]
    assert haunted_pack["coinsGp"] == 0
    assert haunted_pack["coinsSp"] == 1
    assert all(item["name"] != "1 см" for item in haunted_pack["items"])
    assert rows["boros-legionnaire"]["data"]["starting_equipment"][0]["coinsGp"] == 2
    dimir = rows["dimir-operative"]["data"]
    assert dimir["starting_equipment"][0]["coinsGp"] == 0
    assert all(
        item["name"] != "Стартовое снаряжение второй гильдии"
        for item in dimir["starting_equipment"][0]["items"]
    )
    assert dimir["equipment_or_choices"][0]["id"] == "second_guild"
    orzhov_pack = rows["orzhov-representative"]["data"]["starting_equipment"][0]
    assert orzhov_pack["coinsGp"] == 0
    assert orzhov_pack["coinsPp"] == 1
    labels = [table["labelRu"] for table in rows["azorius-functionary"]["data"]["choice_tables"]]
    assert labels == ["Связь в гильдии", "Связь вне гильдии"]
    assert rows["lorehold-student"]["data"]["spell_tables"][0]["rows"]
    assert rows["rewarded"]["data"]["choice_tables"][-1]["id"] == "trinket"
    assert rows["rewarded"]["data"]["granted_feat_slugs"] == ["lucky", "magic_initiate", "skilled"]
    assert "granted_feat_slug" not in rows["rewarded"]["data"]
    feats = mod.load_feat_prereqs()
    assert feats["squire_of_solamnia"]["prerequisites"]["backgrounds_any"] == ["knight-of-solamnia"]
    assert feats["initiate_of_high_sorcery"]["prerequisites"]["backgrounds_any"] == [
        "mage-of-high-sorcery"
    ]
    assert feats["strike_of_the_giants"]["prerequisites"]["backgrounds_any"] == ["giant-foundling"]
    assert feats["rune_shaper"]["prerequisites"]["backgrounds_any"] == ["rune-carver"]


def test_migration_rewrites_rows_and_drops_duplicates() -> None:
    mod = _load()
    conn = FakeConn()
    _seed(conn, mod)
    mod.apply_catalog(conn)
    first = json.dumps(conn.backgrounds, ensure_ascii=False, sort_keys=True)
    mod.apply_catalog(conn)
    second = json.dumps(conn.backgrounds, ensure_ascii=False, sort_keys=True)
    assert first == second
    assert conn.backgrounds["city-watch"]["data"]["feature_text_ru"].startswith("Ваш опыт")
    assert conn.backgrounds["city-watch"]["data"].get("stale") is None
    for slug in mod.DUPLICATE_SLUGS:
        assert slug not in conn.backgrounds
    assert conn.feats["squire_of_solamnia"]["data"]["prerequisites"]["backgrounds_any"] == [
        "knight-of-solamnia"
    ]
    assert conn.feats["squire_of_solamnia"]["data"]["keep"] is True


def test_revision_is_single_head() -> None:
    mod = _load()
    assert mod.revision == "b14bgcat01"
    assert mod.down_revision == "r14racechoice01"
    cfg = Config(str(Path(__file__).resolve().parents[1] / "alembic.ini"))
    script = ScriptDirectory.from_config(cfg)
    assert script.get_heads() == ["b14feattext01"]
