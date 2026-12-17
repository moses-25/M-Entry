import os
import unittest
import uuid

from alembic.autogenerate import produce_migrations
from alembic.runtime.migration import MigrationContext
from sqlalchemy import Column, Integer, MetaData, String, Table, text
from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy.pool import NullPool

from app.core.config import get_settings


def build_probe_metadata(
    schema_name: str,
    table_name: str,
    include_description: bool,
) -> MetaData:
    metadata = MetaData()
    columns = [
        Column("id", Integer, primary_key=True),
        Column("name", String(50), nullable=False),
    ]
    if include_description:
        columns.append(Column("description", String(100), nullable=True))
    Table(table_name, metadata, *columns, schema=schema_name)
    return metadata


def include_probe_schema_only(schema_name: str):
    def include_name(name, type_, parent_names):
        if type_ == "schema":
            return name == schema_name
        return parent_names.get("schema_name") == schema_name

    return include_name


@unittest.skipUnless(
    os.environ.get("RUN_DATABASE_INTEGRATION_TESTS") == "1",
    "Set RUN_DATABASE_INTEGRATION_TESTS=1 to run against local PostgreSQL",
)
class AutogenerateIntegrationTests(unittest.IsolatedAsyncioTestCase):
    async def test_add_column_is_detected_without_unrelated_operations(self):
        settings = get_settings()
        if settings.database_source != "local":
            self.skipTest("DATABASE_SOURCE is not set to local")

        schema_name = f"alembic_autogen_probe_{uuid.uuid4().hex}"
        table_name = "probe_table"
        engine = create_async_engine(
            settings.database_url.get_secret_value(),
            poolclass=NullPool,
        )
        try:
            async with engine.connect() as connection:
                transaction = await connection.begin()
                try:
                    await connection.execute(
                        text(f'CREATE SCHEMA "{schema_name}"')
                    )
                    await connection.execute(
                        text(
                            f'CREATE TABLE "{schema_name}"."{table_name}" ('
                            "id INTEGER NOT NULL, "
                            "name VARCHAR(50) NOT NULL, "
                            "PRIMARY KEY (id))"
                        )
                    )
                    target_metadata = build_probe_metadata(
                        schema_name,
                        table_name,
                        include_description=True,
                    )

                    def compare(sync_connection):
                        migration_context = MigrationContext.configure(
                            sync_connection,
                            opts={
                                "target_metadata": target_metadata,
                                "compare_type": True,
                                "compare_server_default": False,
                                "include_schemas": True,
                                "include_name": include_probe_schema_only(
                                    schema_name
                                ),
                            },
                        )
                        return produce_migrations(
                            migration_context, target_metadata
                        )

                    migration_script = await connection.run_sync(compare)
                finally:
                    await transaction.rollback()
        finally:
            try:
                async with engine.begin() as cleanup_connection:
                    await cleanup_connection.execute(
                        text(f'DROP SCHEMA IF EXISTS "{schema_name}" CASCADE')
                    )
            finally:
                await engine.dispose()

        diffs = migration_script.upgrade_ops.as_diffs()
        self.assertEqual(len(diffs), 1)
        operation, schema, table, column = diffs[0]
        self.assertEqual(operation, "add_column")
        self.assertEqual(schema, schema_name)
        self.assertEqual(table, table_name)
        self.assertEqual(column.name, "description")
        self.assertNotIn("remove_table", {diff[0] for diff in diffs})
        self.assertNotIn("remove_column", {diff[0] for diff in diffs})


if __name__ == "__main__":
    unittest.main()
