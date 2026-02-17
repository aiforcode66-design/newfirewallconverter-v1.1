"""add nat_ip

Revision ID: f123456789ab
Revises: e87da3948c27
Create Date: 2026-02-15 11:30:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'f123456789ab'
down_revision: Union[str, Sequence[str], None] = 'e87da3948c27'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Add nat_ip column to network_objects table
    # We check if column exists first? No, standard alembic just tries to add it.
    # If it fails, constraints might be an issue, but adding a nullable column is usually safe.
    op.add_column('network_objects', sa.Column('nat_ip', sa.String(), nullable=True))


def downgrade() -> None:
    op.drop_column('network_objects', 'nat_ip')
