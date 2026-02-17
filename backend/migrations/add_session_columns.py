
import asyncio
import os
from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy import text

# Database URL
SQLALCHEMY_DATABASE_URL = os.environ.get(
    "DATABASE_URL",
    "postgresql+asyncpg://nspm:nspm@localhost:5435/nspm"
)

async def migrate():
    engine = create_async_engine(SQLALCHEMY_DATABASE_URL, echo=True)
    
    async with engine.begin() as conn:
        print("Checking for missing columns in 'sessions' table...")
        
        # We will attempt to add columns. Postgres will error if they exist, 
        # so we wrap in a try/catch block or just use IF NOT EXISTS if supported (Postgres 9.6+ supports IF NOT EXISTS for ADD COLUMN)
        
        columns_to_add = [
            ("generated_config", "TEXT"),
            ("security_profile_settings", "JSON"),
            ("device_id", "VARCHAR"),
            ("filename", "VARCHAR")
        ]
        
        for col_name, col_type in columns_to_add:
            try:
                print(f"Adding column '{col_name}'...")
                await conn.execute(text(f"ALTER TABLE sessions ADD COLUMN IF NOT EXISTS {col_name} {col_type};"))
                print(f"Column '{col_name}' added (or already existed).")
            except Exception as e:
                print(f"Error adding {col_name}: {e}")

    await engine.dispose()

if __name__ == "__main__":
    asyncio.run(migrate())
