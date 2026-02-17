from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.database import engine, Base
from app import models  # noqa: F401 — ensure all models are registered

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Auto-create tables on startup (safe if they already exist)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield

app = FastAPI(
    title="Firewall Policy Converter",
    description="NSPM Platform Hub & Spoke",
    lifespan=lifespan
)

origins = [
    "http://localhost:5173",
    "http://localhost:3000",
    "*",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

from app.routers import upload, generate, history, devices, session
app.include_router(upload.router)
app.include_router(generate.router)
app.include_router(history.router)
app.include_router(devices.router)
app.include_router(session.router)

@app.get("/")
def read_root():
    return {"message": "NSPM Platform API is running"}
