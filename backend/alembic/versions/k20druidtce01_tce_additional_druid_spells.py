"""TCE Additional Druid Spells: add druid to class lists.

Revision ID: k20druidtce01
Revises: k19lrcxbow01
Create Date: 2026-11-29

Tasha's optional «Additional Druid Spells» expands the 2014 druid list
(Protection from Evil and Good … Revivify … Contagion). Keep in sync with
frontend/public/spells-2014.json and tceAdditionalDruidSpells.ts.
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
from sqlalchemy import text

revision: str = "k20druidtce01"
down_revision: Union[str, Sequence[str], None] = "k19lrcxbow01"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

TCE_ADDITIONAL_DRUID_SPELL_SLUGS: tuple[str, ...] = (
    "protection_from_evil_and_good",
    "augury",
    "continual_flame",
    "aura_of_vitality",
    "elemental_weapon",
    "revivify",
    "speak_with_dead",
    "divination",
    "fire_shield",
    "contagion",
)


def upgrade() -> None:
    conn = op.get_bind()
    conn.execute(
        text(
            """
            UPDATE catalog_entries
            SET data = jsonb_set(
              jsonb_set(
                COALESCE(data, '{}'::jsonb),
                '{classes}',
                COALESCE(data->'classes', '[]'::jsonb) || '"druid"'::jsonb,
                true
              ),
              '{tce_additional_classes}',
              COALESCE(data->'tce_additional_classes', '[]'::jsonb) || '"druid"'::jsonb,
              true
            ),
            updated_at = now()
            WHERE kind = 'spell'
              AND rules_edition = '2014'
              AND slug = ANY(:slugs)
              AND NOT COALESCE(data->'classes', '[]'::jsonb) ? 'druid'
            """
        ),
        {"slugs": list(TCE_ADDITIONAL_DRUID_SPELL_SLUGS)},
    )
    # Rows that already had druid (TCE-native / prior catalog) still get the marker.
    conn.execute(
        text(
            """
            UPDATE catalog_entries
            SET data = jsonb_set(
              COALESCE(data, '{}'::jsonb),
              '{tce_additional_classes}',
              COALESCE(data->'tce_additional_classes', '[]'::jsonb) || '"druid"'::jsonb,
              true
            ),
            updated_at = now()
            WHERE kind = 'spell'
              AND rules_edition = '2014'
              AND slug = ANY(:slugs)
              AND NOT COALESCE(data->'tce_additional_classes', '[]'::jsonb) ? 'druid'
            """
        ),
        {"slugs": list(TCE_ADDITIONAL_DRUID_SPELL_SLUGS)},
    )


# Already had druid before this expansion (PHB native or prior catalog bake-in).
_NATIVE_DRUID_SLUGS: tuple[str, ...] = (
    "aura_of_vitality",
    "elemental_weapon",
    "divination",
    "contagion",
)


def downgrade() -> None:
    conn = op.get_bind()
    strip_slugs = [
        slug for slug in TCE_ADDITIONAL_DRUID_SPELL_SLUGS if slug not in _NATIVE_DRUID_SLUGS
    ]
    conn.execute(
        text(
            """
            UPDATE catalog_entries
            SET data = jsonb_set(
              jsonb_set(
                COALESCE(data, '{}'::jsonb),
                '{classes}',
                (
                  SELECT COALESCE(jsonb_agg(value), '[]'::jsonb)
                  FROM jsonb_array_elements_text(COALESCE(data->'classes', '[]'::jsonb)) AS value
                  WHERE value <> 'druid'
                ),
                true
              ),
              '{tce_additional_classes}',
              (
                SELECT COALESCE(jsonb_agg(value), '[]'::jsonb)
                FROM jsonb_array_elements_text(
                  COALESCE(data->'tce_additional_classes', '[]'::jsonb)
                ) AS value
                WHERE value <> 'druid'
              ),
              true
            ),
            updated_at = now()
            WHERE kind = 'spell'
              AND rules_edition = '2014'
              AND slug = ANY(:slugs)
            """
        ),
        {"slugs": strip_slugs},
    )
    # Clear marker only on native-druid rows.
    conn.execute(
        text(
            """
            UPDATE catalog_entries
            SET data = jsonb_set(
              COALESCE(data, '{}'::jsonb),
              '{tce_additional_classes}',
              (
                SELECT COALESCE(jsonb_agg(value), '[]'::jsonb)
                FROM jsonb_array_elements_text(
                  COALESCE(data->'tce_additional_classes', '[]'::jsonb)
                ) AS value
                WHERE value <> 'druid'
              ),
              true
            ),
            updated_at = now()
            WHERE kind = 'spell'
              AND rules_edition = '2014'
              AND slug = ANY(:slugs)
            """
        ),
        {"slugs": list(_NATIVE_DRUID_SLUGS)},
    )
