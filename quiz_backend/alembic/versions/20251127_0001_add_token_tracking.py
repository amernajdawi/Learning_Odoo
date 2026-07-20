"""Add token tracking to generation_jobs and create token_usage table

Revision ID: 20251127_0001
Revises: 20251126_0010_relax_mind_maps_topic_not_null
Create Date: 2025-11-27 00:01:00.000000
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "20251127_0001"
down_revision: Union[str, None] = "20251126_0010_relax_mind_maps_topic_not_null"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    tables = set(inspector.get_table_names())

    if "generation_jobs" in tables:
        columns = {col["name"] for col in inspector.get_columns("generation_jobs")}
        with op.batch_alter_table("generation_jobs", schema=None) as batch_op:
            if "input_tokens" not in columns:
                batch_op.add_column(sa.Column("input_tokens", sa.Integer(), nullable=True))
            if "output_tokens" not in columns:
                batch_op.add_column(sa.Column("output_tokens", sa.Integer(), nullable=True))
            if "total_tokens" not in columns:
                batch_op.add_column(sa.Column("total_tokens", sa.Integer(), nullable=True))

    if "token_usage" not in tables:
        op.create_table(
            "token_usage",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("user_id", sa.String(length=255), sa.ForeignKey("users.id"), nullable=False),
            sa.Column("generation_type", sa.String(length=50), nullable=False),
            sa.Column("topic_id", sa.Integer(), nullable=True),
            sa.Column("input_tokens", sa.Integer(), nullable=False),
            sa.Column("output_tokens", sa.Integer(), nullable=False),
            sa.Column("total_tokens", sa.Integer(), nullable=False),
            sa.Column("created_at", sa.DateTime(), nullable=False, server_default=sa.func.now()),
        )


def downgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    tables = set(inspector.get_table_names())

    if "token_usage" in tables:
        op.drop_table("token_usage")

    if "generation_jobs" in tables:
        columns = {col["name"] for col in inspector.get_columns("generation_jobs")}
        with op.batch_alter_table("generation_jobs", schema=None) as batch_op:
            if "total_tokens" in columns:
                batch_op.drop_column("total_tokens")
            if "output_tokens" in columns:
                batch_op.drop_column("output_tokens")
            if "input_tokens" in columns:
                batch_op.drop_column("input_tokens")
