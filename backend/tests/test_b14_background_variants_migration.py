"""Missing 2014 background variants: spec, book filter, migration, one head."""

from __future__ import annotations

import importlib.util
import json
from pathlib import Path
from typing import Any

from alembic.config import Config
from alembic.script import ScriptDirectory

from app.services.book_sources import source_matches_allowed

MIGRATION = (
    Path(__file__).resolve().parents[1]
    / "alembic/versions/b14bgvar01_backgrounds2014_missing_variants.py"
)
SPEC = (
    Path(__file__).resolve().parents[1]
    / "data/backgrounds/phb2014_background_catalog_spec.json"
)


def _load():
    spec = importlib.util.spec_from_file_location("b14bgvar01", MIGRATION)
    assert spec and spec.loader
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def _spec_rows() -> dict[str, dict[str, Any]]:
    payload = json.loads(SPEC.read_text(encoding="utf-8"))
    return {row["slug"]: row for row in payload["backgrounds"]}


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
        self.rows: dict[str, dict[str, Any]] = {
            "city-watch": {"id": "parent-city-watch", "parent_id": None},
            "acolyte": {"id": "parent-acolyte", "parent_id": None},
            "criminal": {"id": "parent-criminal", "parent_id": None},
            "sage": {"id": "parent-sage", "parent_id": None},
            "sailor": {"id": "parent-sailor", "parent_id": None},
            "charlatan": {"id": "parent-charlatan", "parent_id": None},
            "entertainer": {"id": "parent-entertainer", "parent_id": None},
            "folk-hero": {"id": "parent-folk-hero", "parent_id": None},
            "guild-artisan": {"id": "parent-guild-artisan", "parent_id": None},
            "hermit": {"id": "parent-hermit", "parent_id": None},
            "noble": {"id": "parent-noble", "parent_id": None},
            "outlander": {"id": "parent-outlander", "parent_id": None},
            "soldier": {"id": "parent-soldier", "parent_id": None},
            "urchin": {"id": "parent-urchin", "parent_id": None},
        }

    def execute(self, statement: Any, params: dict[str, Any] | None = None) -> _Result:
        sql = " ".join(str(statement).split())
        params = params or {}
        if sql.startswith("SELECT id FROM catalog_entries") and "slug = :slug" in sql:
            row = self.rows.get(params["slug"])
            return _Result([{"id": row["id"]}] if row else [])
        if sql.startswith("UPDATE catalog_entries") and "SET name_ru" in sql:
            slug = next(key for key, row in self.rows.items() if row["id"] == params["id"])
            self.rows[slug].update(
                {
                    "name_ru": params["name_ru"],
                    "name_en": params["name_en"],
                    "source": params["source"],
                    "data": json.loads(params["data"]),
                    "sort_order": params["sort_order"],
                }
            )
            return _Result([])
        if sql.startswith("INSERT INTO catalog_entries"):
            self.rows[params["slug"]] = {
                "id": params["id"],
                "name_ru": params["name_ru"],
                "name_en": params["name_en"],
                "source": params["source"],
                "data": json.loads(params["data"]),
                "sort_order": params["sort_order"],
                "parent_id": None,
            }
            return _Result([])
        if sql.startswith("UPDATE catalog_entries") and "SET parent_id" in sql:
            for row in self.rows.values():
                if row["id"] == params["id"]:
                    row["parent_id"] = params["parent_id"]
            return _Result([])
        if sql.startswith("DELETE FROM catalog_entries"):
            self.rows.pop(params["slug"], None)
            return _Result([])
        raise AssertionError(sql)


def test_missing_variants_are_children_with_full_features() -> None:
    mod = _load()
    rows = mod.load_new_backgrounds()
    assert set(rows) == set(mod.NEW_SLUGS)
    assert len(mod.NEW_SLUGS) == 24

    investigator = rows["city-watch-investigator"]
    assert investigator["parent_slug"] == "city-watch"
    assert investigator["data"]["skill_proficiencies"] == ["insight", "investigation"]
    assert investigator["data"]["feature_text_ru"].startswith("Ваш опыт")

    assert rows["luxonborn"]["parent_slug"] == "acolyte"
    assert "Люксон" in rows["luxonborn"]["data"]["feature_text_ru"]
    assert rows["augen-trust"]["parent_slug"] == "criminal"
    assert rows["revelry-pirate"]["parent_slug"] == "sailor"
    assert rows["cobalt-scholar"]["parent_slug"] == "sage"
    assert rows["myriad-operative"]["parent_slug"] == "criminal"

    bg = [slug for slug in mod.NEW_SLUGS if slug.startswith("baldurs-gate-")]
    assert len(bg) == 13
    noble = rows["baldurs-gate-noble"]["data"]
    assert noble["feature_name_ru"] == "Патриар"
    assert "Привилегированность" in noble["feature_text_ru"]
    soldier = rows["baldurs-gate-soldier"]["data"]["feature_text_ru"]
    assert "Воинское звание" not in soldier
    assert "Городской стражник" in soldier
    assert "Чутьё на честность" in soldier
    assert soldier.rstrip().endswith(".")

    for slug in ("amonkhet-initiate", "amonkhet-vizier", "innistrad-inquisitor"):
        assert not rows[slug].get("parent_slug")
        assert not (rows[slug].get("data") or {}).get("variant_of")
    assert rows["amonkhet-initiate-dissenter"]["parent_slug"] == "amonkhet-initiate"
    assert rows["amonkhet-vizier-dissenter"]["parent_slug"] == "amonkhet-vizier"
    assert rows["amonkhet-initiate-dissenter"]["data"]["feature_name_ru"] == "Убежище инакомыслящих"

    for slug, row in rows.items():
        text = row["data"]["feature_text_ru"]
        assert len(text) >= 80, slug
        assert text.rstrip()[-1] in ".!?»", slug


def test_book_filter_hides_bgdia_variants_until_book_allowed() -> None:
    rows = _spec_rows()
    bg = [row for row in rows.values() if str(row["slug"]).startswith("baldurs-gate-")]
    assert len(bg) == 13
    assert all(not source_matches_allowed(row.get("source"), ["phb", "scag"]) for row in bg)
    assert all(source_matches_allowed(row.get("source"), ["bgdia"]) for row in bg)
    assert source_matches_allowed("scag", ["phb", "scag"])
    assert rows["city-watch-investigator"]["source"] == "scag"
    assert source_matches_allowed("egw", ["egw"])
    assert not source_matches_allowed("psa", ["phb"])
    assert source_matches_allowed("psa", ["psa"])
    assert source_matches_allowed("psi", ["psi"])


def test_migration_inserts_variants_and_is_idempotent() -> None:
    mod = _load()
    conn = FakeConn()
    mod.apply_catalog(conn)
    first = json.dumps(conn.rows, ensure_ascii=False, sort_keys=True)
    mod.apply_catalog(conn)
    second = json.dumps(conn.rows, ensure_ascii=False, sort_keys=True)
    assert first == second
    assert conn.rows["city-watch-investigator"]["parent_id"] == "parent-city-watch"
    assert conn.rows["augen-trust"]["parent_id"] == "parent-criminal"
    assert conn.rows["baldurs-gate-soldier"]["parent_id"] == "parent-soldier"
    assert conn.rows["amonkhet-initiate"]["parent_id"] is None
    assert conn.rows["amonkhet-initiate-dissenter"]["parent_id"] == conn.rows["amonkhet-initiate"]["id"]
    assert conn.rows["innistrad-inquisitor"]["source"] == "psi"


def test_revision_is_single_head() -> None:
    mod = _load()
    assert mod.revision == "b14bgvar01"
    assert mod.down_revision == "r14setrace01"
    cfg = Config(str(Path(__file__).resolve().parents[1] / "alembic.ini"))
    script = ScriptDirectory.from_config(cfg)
    assert script.get_heads() == ["b14feattext01"]
