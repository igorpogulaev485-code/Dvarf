"""Chain Lightning RU name reaches an existing database (p24n01r03)."""

from __future__ import annotations

import json
from pathlib import Path

import pytest
import sqlalchemy as sa
from alembic.config import Config
from alembic.script import ScriptDirectory

ROOT = Path(__file__).resolve().parents[2]
BACKEND = ROOT / "backend"
VERSIONS = BACKEND / "alembic" / "versions"


def test_chain_lightning_seed_names_are_chain_ru():
    catalog = json.loads(
        (BACKEND / "data/srd/2014/catalog.json").read_text(encoding="utf-8")
    )
    row = next(item for item in catalog if item.get("slug") == "chain_lightning")
    assert row["name_ru"] == "Цепная молния"
    assert row["name_en"] == "Chain Lightning"

    spells = json.loads(
        (BACKEND / "data/srd/2024/live/spells_srd.json").read_text(encoding="utf-8")
    )
    live = next(item for item in spells["entries"] if item.get("slug") == "chain-lightning")
    assert live["name_ru"] == "Цепная молния"

    blob = ""
    for name in ("creatures_srd.json", "creatures_aud.json", "creatures_rtw.json"):
        blob += (BACKEND / "data/srd/2024/live" / name).read_text(encoding="utf-8")
    assert "Пляшущая молния" not in blob
    assert "Цепная молния" in blob


def test_alembic_head_is_chain_lightning_rename():
    cfg = Config(str(BACKEND / "alembic.ini"))
    cfg.set_main_option("script_location", str(BACKEND / "alembic"))
    script = ScriptDirectory.from_config(cfg)
    assert script.get_heads() == ["b14feattext01"]
    rev = script.get_revision("p24n01r03")
    assert rev is not None
    assert rev.down_revision == "p24n01r02"
    mid = script.get_revision("i10sunf9a2c")
    assert mid is not None
    assert mid.down_revision == "p24n01r03"
    sun = script.get_revision("j11sunfwep01")
    assert sun is not None
    assert sun.down_revision == "i10sunf9a2c"
    toll = script.get_revision("k12tolldead01")
    assert toll is not None
    assert toll.down_revision == "j11sunfwep01"
    hare = script.get_revision("k13harenhop01")
    assert hare is not None
    assert hare.down_revision == "k12tolldead01"
    dipl = script.get_revision("k14diplbg01")
    assert dipl is not None
    assert dipl.down_revision == "k13harenhop01"
    luck = script.get_revision("k15luckbow01")
    assert luck is not None
    assert luck.down_revision == "k14diplbg01"
    bracers = script.get_revision("k16bracers01")
    assert bracers is not None
    assert bracers.down_revision == "k15luckbow01"
    brace = script.get_revision("k17braceammo01")
    assert brace is not None
    assert brace.down_revision == "k16bracers01"
    bard = script.get_revision("k18bardtce01")
    assert bard is not None
    assert bard.down_revision == "k17braceammo01"
    tip = script.get_revision("k19lrcxbow01")
    assert tip is not None
    assert tip.down_revision == "k18bardtce01"
    races = script.get_revision("r13racecat01")
    assert races is not None
    assert races.down_revision == "k19lrcxbow01"
    counters = script.get_revision("r14racecnt01")
    assert counters is not None
    assert counters.down_revision == "r13racecat01"
    yuan = script.get_revision("r14yuanuses01")
    assert yuan is not None
    assert yuan.down_revision == "r14racecnt01"
    choices = script.get_revision("r14racechoice01")
    assert choices is not None
    assert choices.down_revision == "r14yuanuses01"
    backgrounds = script.get_revision("b14bgcat01")
    variants = script.get_revision("b14bgvar01")
    assert variants is not None
    setting = script.get_revision("r14setrace01")
    assert setting is not None
    assert setting.down_revision == "b14bgcat01"
    assert variants.down_revision == "r14setrace01"
    assert backgrounds is not None
    assert backgrounds.down_revision == "r14racechoice01"
    wallet = script.get_revision("b14bggold01")
    assert wallet is not None
    assert wallet.down_revision == "b14bgvar01"
    feats = script.get_revision("b14featcat01")
    assert feats is not None
    assert feats.down_revision == "b14bggold01"
    names = script.get_revision("b14bgnames01")
    assert names is not None
    assert names.down_revision == "b14featcat01"
    text = (VERSIONS / "p24n01r03_chain_lightning_ru.py").read_text(encoding="utf-8")
    assert "Цепная молния" in text
    assert "chain_lightning" in text
    assert "chain-lightning" in text
    assert "characters" in text
    assert "catalog_name_revisions" in text


def _postgres_url() -> str:
    import os

    return (
        os.environ.get("TEST_DATABASE_URL")
        or os.environ.get("DATABASE_URL")
        or "postgresql+psycopg://dvarf:dvarf@127.0.0.1:5432/dvarf_mig"
    )


def _postgres_up() -> bool:
    try:
        engine = sa.create_engine(_postgres_url(), pool_pre_ping=True)
        with engine.connect() as conn:
            conn.execute(sa.text("SELECT 1"))
        engine.dispose()
        return True
    except Exception:
        return False


@pytest.mark.skipif(not _postgres_up(), reason="Postgres not available")
def test_sheet_json_phrase_becomes_chain_lightning():
    """The same replace the migration runs on characters.sheet."""
    engine = sa.create_engine(_postgres_url(), pool_pre_ping=True)
    old = "Пляшущая молния"
    new = "Цепная молния"
    sheet = {
        "spells": {
            "known": [
                {
                    "id": "spell:chain_lightning",
                    "name": old,
                    "catalog_id": "186d1f78-d202-592b-a533-35d029ea03a6",
                    "prepared": True,
                }
            ]
        }
    }
    with engine.begin() as conn:
        conn.execute(sa.text("DROP TABLE IF EXISTS chain_ru_sheet_probe"))
        conn.execute(sa.text("CREATE TABLE chain_ru_sheet_probe (sheet jsonb NOT NULL)"))
        conn.execute(
            sa.text("INSERT INTO chain_ru_sheet_probe (sheet) VALUES (CAST(:sheet AS jsonb))"),
            {"sheet": json.dumps(sheet, ensure_ascii=False)},
        )
        conn.execute(
            sa.text(
                """
                UPDATE chain_ru_sheet_probe
                SET sheet = replace(sheet::text, :old_ru, :new_ru)::jsonb
                WHERE sheet::text LIKE :like_ru
                """
            ),
            {"old_ru": old, "new_ru": new, "like_ru": f"%{old}%"},
        )
        name = conn.execute(
            sa.text("SELECT sheet #>> '{spells,known,0,name}' FROM chain_ru_sheet_probe")
        ).scalar()
        conn.execute(sa.text("DROP TABLE chain_ru_sheet_probe"))
    engine.dispose()
    assert name == new
