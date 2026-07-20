"""add ai_feedback column to quiz_attempts

Revision ID: 20251111_0002_add_ai_feedback_to_quiz_attempts
Revises: 20251108_0001_add_share_code_to_quizzes
Create Date: 2025-11-11 00:02:00.000000
"""

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = "20251111_0002_add_ai_feedback_to_quiz_attempts"
down_revision = "20251108_0001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if "quiz_attempts" not in inspector.get_table_names():
        return
    columns = {col["name"] for col in inspector.get_columns("quiz_attempts")}
    if "ai_feedback" not in columns:
        op.add_column("quiz_attempts", sa.Column("ai_feedback", sa.Text(), nullable=True))


def downgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if "quiz_attempts" not in inspector.get_table_names():
        return
    columns = {col["name"] for col in inspector.get_columns("quiz_attempts")}
    if "ai_feedback" in columns:
        op.drop_column("quiz_attempts", "ai_feedback")
