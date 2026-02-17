"""Add status and target_vendor to sessions

Revision ID: a1b2c3d4e5f6
Revises: 42843ab7f30f
Create Date: 2026-02-16 11:36:00.000000
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

# revision identifiers
revision: str = 'a1b2c3d4e5f6'
down_revision: Union[str, None] = '42843ab7f30f'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

def upgrade() -> None:
    op.add_column('sessions', sa.Column('status', sa.String(), nullable=True, server_default='parsed'))
    op.add_column('sessions', sa.Column('target_vendor', sa.String(), nullable=True))
    # Set existing rows to 'parsed' (they already have parsed data)
    op.execute("UPDATE sessions SET status = 'parsed' WHERE status IS NULL")

def downgrade() -> None:
    op.drop_column('sessions', 'target_vendor')
    op.drop_column('sessions', 'status')
