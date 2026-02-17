from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc
from app import models, database
from pydantic import BaseModel
from typing import List
from sqlalchemy import delete

router = APIRouter()

@router.get("/history")
async def get_history(db: AsyncSession = Depends(database.get_db)):
    try:
        # Fetch all sessions, ordered by creation time descending
        result = await db.execute(select(models.Session).order_by(desc(models.Session.created_at)))
        sessions = result.scalars().all()
        
        # Transform to match frontend expectation
        history_list = []
        for s in sessions:
            history_list.append({
                "id": s.id,
                "created_at": s.created_at,
                "source_vendor": s.source_vendor,
                "filename": s.filename,
                "device_id": s.device_id,
                "status": "Success" # Mock status for now
            })
            
        return history_list
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# Request model
class DeleteHistoryRequest(BaseModel):
    ids: List[str]

@router.post("/history/delete")
async def delete_history(request: DeleteHistoryRequest, db: AsyncSession = Depends(database.get_db)):
    try:
        if not request.ids:
            return {"message": "No IDs provided"}

        # Manual cascade deletion because models do not have ON DELETE CASCADE set
        
        # 1. Delete Security Policies
        await db.execute(delete(models.SecurityPolicy).where(models.SecurityPolicy.session_id.in_(request.ids)))
        await db.execute(delete(models.ConvertedSecurityPolicy).where(models.ConvertedSecurityPolicy.session_id.in_(request.ids)))
        
        # 2. Delete Group Members (Network)
        # Find groups belonging to these sessions first
        net_groups_subquery = select(models.NetworkGroup.id).where(models.NetworkGroup.session_id.in_(request.ids))
        await db.execute(delete(models.NetworkGroupMember).where(models.NetworkGroupMember.group_id.in_(net_groups_subquery)))
        
        # 3. Delete Group Members (Service)
        # Find groups belonging to these sessions first
        svc_groups_subquery = select(models.ServiceGroup.id).where(models.ServiceGroup.session_id.in_(request.ids))
        await db.execute(delete(models.ServiceGroupMember).where(models.ServiceGroupMember.group_id.in_(svc_groups_subquery)))

        # 4. Delete Groups
        await db.execute(delete(models.NetworkGroup).where(models.NetworkGroup.session_id.in_(request.ids)))
        await db.execute(delete(models.ServiceGroup).where(models.ServiceGroup.session_id.in_(request.ids)))
        
        # 5. Delete Objects
        await db.execute(delete(models.NetworkObject).where(models.NetworkObject.session_id.in_(request.ids)))
        await db.execute(delete(models.ServiceObject).where(models.ServiceObject.session_id.in_(request.ids)))
        
        # 6. Delete Sessions
        await db.execute(delete(models.Session).where(models.Session.id.in_(request.ids)))
        
        await db.commit()
        
        return {"message": "Deleted successfully", "count": len(request.ids)}
    except Exception as e:
        await db.rollback()
        raise HTTPException(status_code=500, detail=str(e))
