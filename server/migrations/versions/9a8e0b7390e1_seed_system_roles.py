"""seed system roles

Revision ID: 9a8e0b7390e1
Revises: 82fa28a30bcf
Create Date: 2026-12-22 01:18:37.468009

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.engine import Connection


# revision identifiers, used by Alembic.
revision: str = '9a8e0b7390e1'
down_revision: Union[str, Sequence[str], None] = '82fa28a30bcf'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

SYSTEM_ROLE_NAMES = (
    'ADMINISTRATOR',
    'ORGANIZER',
    'ATTENDEE',
    'USHER',
)

roles_table = sa.table(
    'roles',
    sa.column('role_id', sa.Integer()),
    sa.column('role_name', sa.String(length=50)),
    sa.column('description', sa.Text()),
    sa.column('created_at', sa.DateTime(timezone=True)),
)
user_roles_table = sa.table(
    'user_roles',
    sa.column('role_id', sa.Integer()),
)


def _require_online_connection(operation: str) -> Connection:
    if op.get_context().as_sql:
        raise RuntimeError(
            f'{operation} requires an online database connection'
        )
    return op.get_bind()


def upgrade() -> None:
    """Seed system roles."""
    bind = _require_online_connection('System-role seed upgrade')
    existing_roles = list(
        bind.execute(
            sa.select(roles_table.c.role_name)
            .where(roles_table.c.role_name.in_(SYSTEM_ROLE_NAMES))
            .order_by(roles_table.c.role_name)
        ).scalars()
    )
    if existing_roles:
        raise RuntimeError(
            'Refusing to seed system roles because canonical roles already '
            f'exist: {", ".join(existing_roles)}'
        )

    bind.execute(
        sa.insert(roles_table).values(
            role_name=sa.bindparam('role_name'),
            description=sa.null(),
            created_at=sa.func.now(),
        ),
        [{'role_name': role_name} for role_name in SYSTEM_ROLE_NAMES],
    )


def downgrade() -> None:
    """Remove system roles."""
    bind = _require_online_connection('System-role seed downgrade')
    referenced_roles = list(
        bind.execute(
            sa.select(roles_table.c.role_name)
            .select_from(
                user_roles_table.join(
                    roles_table,
                    user_roles_table.c.role_id == roles_table.c.role_id,
                )
            )
            .where(roles_table.c.role_name.in_(SYSTEM_ROLE_NAMES))
            .distinct()
            .order_by(roles_table.c.role_name)
        ).scalars()
    )
    if referenced_roles:
        raise RuntimeError(
            'Refusing to remove system roles because they are referenced by '
            f'user_roles: {", ".join(referenced_roles)}'
        )

    bind.execute(
        sa.delete(roles_table).where(
            roles_table.c.role_name.in_(SYSTEM_ROLE_NAMES)
        )
    )
