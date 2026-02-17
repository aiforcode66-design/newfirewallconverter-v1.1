#!/bin/sh

# Run database migrations if alembic.ini exists
if [ -f "alembic.ini" ]; then
    echo "Running database migrations..."
    alembic upgrade head || echo "WARNING: Migration failed, continuing startup..."
else
    echo "No alembic.ini found, skipping migrations..."
fi

echo "Starting server..."
exec uvicorn app.main:app --host 0.0.0.0 --port 8000
