from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import aliased
from app import models, database

router = APIRouter()

@router.get("/session/{session_id}/converted-objects")
async def get_converted_objects(session_id: str, db: AsyncSession = Depends(database.get_db)):
    """Return the post-processed (renamed/mapped) objects saved during generation."""
    result = await db.execute(select(models.Session).where(models.Session.id == session_id))
    session = result.scalar_one_or_none()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    
    if session.converted_objects:
        return session.converted_objects
    
    # Fallback: return empty structure
    return {
        "network_objects": [],
        "service_objects": [],
        "network_groups": [],
        "service_groups": [],
    }

@router.get("/session/{session_id}/objects")
async def get_session_objects(session_id: str, db: AsyncSession = Depends(database.get_db)):
    try:
        # Check if session exists
        session_result = await db.execute(select(models.Session).where(models.Session.id == session_id))
        session = session_result.scalar_one_or_none()
        if not session:
            raise HTTPException(status_code=404, detail="Session not found")

        # Fetch Network Objects
        net_result = await db.execute(select(models.NetworkObject).where(models.NetworkObject.session_id == session_id))
        network_objects = net_result.scalars().all()

        # Fetch Network Groups
        net_grp_result = await db.execute(select(models.NetworkGroup).where(models.NetworkGroup.session_id == session_id))
        network_groups_orm = net_grp_result.scalars().all()

        # Fetch Network Group Members
        group_ids = [g.id for g in network_groups_orm]
        members_map = {g_id: [] for g_id in group_ids}
        
        if group_ids:
            # 2. Fetch members where member is Object
            q_obj = (
                select(models.NetworkGroupMember.group_id, models.NetworkObject.name)
                .join(models.NetworkObject, models.NetworkGroupMember.member_object_id == models.NetworkObject.id)
                .where(models.NetworkGroupMember.group_id.in_(group_ids))
            )
            res_obj = await db.execute(q_obj)
            for gid, name in res_obj.all():
                if gid in members_map:
                    members_map[gid].append(name)

            # 3. Fetch members where member is Group
            MemberGroup = aliased(models.NetworkGroup)
            q_grp = (
                select(models.NetworkGroupMember.group_id, MemberGroup.name)
                .join(MemberGroup, models.NetworkGroupMember.member_group_id == MemberGroup.id)
                .where(models.NetworkGroupMember.group_id.in_(group_ids))
            )
            res_grp = await db.execute(q_grp)
            for gid, name in res_grp.all():
                if gid in members_map:
                    members_map[gid].append(name)

        # Convert ORM objects to dicts and attach members
        network_groups = []
        for g in network_groups_orm:
            g_dict = {
                "id": g.id,
                "name": g.name,
                "session_id": g.session_id,
                "members": members_map.get(g.id, [])
            }
            network_groups.append(g_dict)

        # Fetch Service Objects
        svc_result = await db.execute(select(models.ServiceObject).where(models.ServiceObject.session_id == session_id))
        service_objects = svc_result.scalars().all()

        # Fetch Service Groups
        svc_grp_result = await db.execute(select(models.ServiceGroup).where(models.ServiceGroup.session_id == session_id))
        service_groups_orm = svc_grp_result.scalars().all()

        # Fetch Service Group Members
        svc_group_ids = [g.id for g in service_groups_orm]
        svc_members_map = {g_id: [] for g_id in svc_group_ids}

        if svc_group_ids:
            # Fetch members where member is Object
            q_svc_obj = (
                select(models.ServiceGroupMember.group_id, models.ServiceObject.name)
                .join(models.ServiceObject, models.ServiceGroupMember.member_object_id == models.ServiceObject.id)
                .where(models.ServiceGroupMember.group_id.in_(svc_group_ids))
            )
            res_svc_obj = await db.execute(q_svc_obj)
            for gid, name in res_svc_obj.all():
                if gid in svc_members_map:
                    svc_members_map[gid].append(name)

            # Fetch members where member is Group
            MemberServiceGroup = aliased(models.ServiceGroup)
            q_svc_grp = (
                select(models.ServiceGroupMember.group_id, MemberServiceGroup.name)
                .join(MemberServiceGroup, models.ServiceGroupMember.member_group_id == MemberServiceGroup.id)
                .where(models.ServiceGroupMember.group_id.in_(svc_group_ids))
            )
            res_svc_grp = await db.execute(q_svc_grp)
            for gid, name in res_svc_grp.all():
                if gid in svc_members_map:
                    svc_members_map[gid].append(name)

        # Convert ORM objects to dicts and attach members
        service_groups = []
        for g in service_groups_orm:
            g_dict = {
                "id": g.id,
                "name": g.name,
                "session_id": g.session_id,
                "members": svc_members_map.get(g.id, [])
            }
            service_groups.append(g_dict)

        # Fetch Policies
        policy_result = await db.execute(select(models.SecurityPolicy).where(models.SecurityPolicy.session_id == session_id).order_by(models.SecurityPolicy.rule_order))
        policies = policy_result.scalars().all()

        return {
            "network_objects": network_objects,
            "network_groups": network_groups,
            "service_objects": service_objects,
            "service_groups": service_groups,
            "policies": policies
        }

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/session/{session_id}/details")
async def get_session_details(session_id: str, db: AsyncSession = Depends(database.get_db)):
    try:
        result = await db.execute(select(models.Session).where(models.Session.id == session_id))
        session = result.scalar_one_or_none()
        if not session:
            raise HTTPException(status_code=404, detail="Session not found")
        
        return {
            "id": session.id,
            "source_vendor": session.source_vendor,
            "source_config": session.source_config,
            "generated_config": session.generated_config,
            "filename": session.filename,
            "security_profile_settings": session.security_profile_settings,
            "device_id": session.device_id,
            "created_at": session.created_at,
            "status": getattr(session, 'status', 'parsed'),
            "target_vendor": getattr(session, 'target_vendor', None),
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
