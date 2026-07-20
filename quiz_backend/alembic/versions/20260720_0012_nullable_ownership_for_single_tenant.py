"""Make ownership columns nullable for single-tenant (no users) mode.

Revision ID: 20260720_0012
Revises: 20251216_0011
Create Date: 2026-07-20 12:00:00.000000
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "20260720_0012"
down_revision: Union[str, None] = "20251216_0011"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

# learning_sessions.user_id also optional in single-tenant mode
TABLES_COLUMNS = [
    ("student_projects", "user_id"),
    ("mind_maps", "user_id"),
    ("generation_jobs", "user_id"),
    ("essay_answers", "user_id"),
    ("token_usage", "user_id"),
    ("learning_sessions", "user_id"),
]


def upgrade() -> None:
    for table, column in TABLES_COLUMNS:
        try:
            with op.batch_alter_table(table) as batch_op:
                batch_op.alter_column(
                    column,
                    existing_type=sa.String(length=255),
                    nullable=True,
                )
        except Exception:
            # Best-effort for SQLite / already-nullable columns
            pass


def downgrade() -> None:
    for table, column in TABLES_COLUMNS:
        try:
            with op.batch_alter_table(table) as batch_op:
                batch_op.alter_column(
                    column,
                    existing_type=sa.String(length=255),
                    nullable=False,
                )
        except Exception:
            pass
