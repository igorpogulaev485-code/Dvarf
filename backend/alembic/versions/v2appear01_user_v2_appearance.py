"""Add v2 appearance fields on users (L3/I2, backgrounds, font, survey).

Revision ID: v2appear01
Revises: b14text01
Create Date: 2026-12-26

Nullable columns with server defaults. Wave A theme_id and ability_colors stay.
"""

from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "v2appear01"
down_revision: Union[str, Sequence[str], None] = "b14text01"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

_COLUMNS: tuple[tuple[str, str, str], ...] = (
    ("appearance_theme", "light-designer3", "32"),
    ("appearance_bg_light", "parchment", "16"),
    ("appearance_bg_dark", "ink", "16"),
    ("appearance_font", "antiqua", "16"),
    ("appearance_survey", "pending", "16"),
)


def upgrade() -> None:
    bind = op.get_bind()
    cols = {c["name"] for c in sa.inspect(bind).get_columns("users")}
    for name, default, length in _COLUMNS:
        if name not in cols:
            op.add_column(
                "users",
                sa.Column(
                    name,
                    sa.String(length=int(length)),
                    nullable=True,
                    server_default=default,
                ),
            )


def downgrade() -> None:
    bind = op.get_bind()
    cols = {c["name"] for c in sa.inspect(bind).get_columns("users")}
    for name, _default, _length in reversed(_COLUMNS):
        if name in cols:
            op.drop_column("users", name)
