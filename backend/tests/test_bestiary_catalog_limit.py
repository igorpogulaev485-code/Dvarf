"""Bestiary list cap: combobox default 40, picker may request up to 500."""

from __future__ import annotations

from unittest.mock import MagicMock

from app.models.catalog import CatalogKind
from app.repositories.catalog import CatalogRepository


def test_bestiary_picker_limit_overrides_default_cap(monkeypatch) -> None:
    repo = CatalogRepository(MagicMock())
    captured: dict = {}

    def fake_scalars(stmt):
        captured["stmt"] = stmt
        return MagicMock(all=lambda: [])

    repo.db.scalars = fake_scalars  # type: ignore[method-assign]

    repo.list_entries(kind=CatalogKind.bestiary, edition="2014", limit=500)

    assert "stmt" in captured
    compile = captured["stmt"].compile()
    sql = str(compile)
    assert "LIMIT" in sql.upper()
    assert compile.params.get("param_1") == 500 or "500" in sql


def test_bestiary_without_limit_uses_combobox_default(monkeypatch) -> None:
    repo = CatalogRepository(MagicMock())
    captured: dict = {}

    def fake_scalars(stmt):
        captured["stmt"] = stmt
        return MagicMock(all=lambda: [])

    repo.db.scalars = fake_scalars  # type: ignore[method-assign]

    repo.list_entries(kind=CatalogKind.bestiary, edition="2014")

    compile = captured["stmt"].compile()
    sql = str(compile)
    assert "LIMIT" in sql.upper()
    assert compile.params.get("param_1") == 40 or "40" in sql