from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc
from app import models, database
from pydantic import BaseModel
from typing import Optional
from datetime import datetime

router = APIRouter()

class DeviceCreate(BaseModel):
    name: str
    vendor: str
    ip_address: Optional[str] = None
    description: Optional[str] = None

class DeviceResponse(BaseModel):
    id: str
    name: str
    vendor: str
    ip_address: Optional[str]
    description: Optional[str]
    status: str
    last_activity: datetime
    created_at: datetime

    class Config:
        from_attributes = True

@router.get("/devices", response_model=list[DeviceResponse])
async def get_devices(db: AsyncSession = Depends(database.get_db)):
    try:
        result = await db.execute(select(models.Device).order_by(desc(models.Device.created_at)))
        return result.scalars().all()
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/devices", response_model=DeviceResponse)
async def create_device(device: DeviceCreate, db: AsyncSession = Depends(database.get_db)):
    try:
        new_device = models.Device(
            name=device.name,
            vendor=device.vendor,
            ip_address=device.ip_address,
            description=device.description,
            status="Active" # Defaulting to Active for now
        )
        db.add(new_device)
        await db.commit()
        await db.refresh(new_device)
        return new_device
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/devices/{device_id}", response_model=DeviceResponse)
async def get_device(device_id: str, db: AsyncSession = Depends(database.get_db)):
    result = await db.execute(select(models.Device).where(models.Device.id == device_id))
    device = result.scalar_one_or_none()
    if not device:
        raise HTTPException(status_code=404, detail="Device not found")
    return device

@router.delete("/devices/{device_id}")
async def delete_device(device_id: str, db: AsyncSession = Depends(database.get_db)):
    result = await db.execute(select(models.Device).where(models.Device.id == device_id))
    device = result.scalar_one_or_none()
    if not device:
        raise HTTPException(status_code=404, detail="Device not found")
    await db.delete(device)
    await db.commit()
    return {"message": f"Device '{device.name}' deleted successfully"}

@router.get("/devices/{device_id}/latest-session")
async def get_device_latest_session(device_id: str, db: AsyncSession = Depends(database.get_db)):
    # Find the most recent session for this device
    result = await db.execute(
        select(models.Session)
        .where(models.Session.device_id == device_id)
        .order_by(desc(models.Session.created_at))
        .limit(1)
    )
    session = result.scalar_one_or_none()
    
    if not session:
        return None # No session found, return null (200 OK)
    
    return {
        "id": session.id,
        "created_at": session.created_at
    }


