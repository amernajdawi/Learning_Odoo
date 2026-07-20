"""Add participant fields to quiz_attempts

Revision ID: 20251216_0011
Revises: 20251127_0001
Create Date: 2025-12-16
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "20251216_0011"
down_revision: Union[str, None] = "20251127_0001"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if "quiz_attempts" not in inspector.get_table_names():
        return

    columns = {col["name"] for col in inspector.get_columns("quiz_attempts")}
    if "participant_first_name" not in columns:
        op.add_column("quiz_attempts", sa.Column("participant_first_name", sa.String(), nullable=True))
    if "participant_last_name" not in columns:
        op.add_column("quiz_attempts", sa.Column("participant_last_name", sa.String(), nullable=True))
    if "participant_email" not in columns:
        op.add_column("quiz_attempts", sa.Column("participant_email", sa.String(), nullable=True))


def downgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if "quiz_attempts" not in inspector.get_table_names():
        return

    columns = {col["name"] for col in inspector.get_columns("quiz_attempts")}
    if "participant_email" in columns:
        op.drop_column("quiz_attempts", "participant_email")
    if "participant_last_name" in columns:
        op.drop_column("quiz_attempts", "participant_last_name")
    if "participant_first_name" in columns:
        op.drop_column("quiz_attempts", "participant_first_name")
