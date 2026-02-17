from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import PlainTextResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app import models, database
from app.generator import generate as generate_output, get_generated_context

router = APIRouter()

@router.get("/generate/{vendor}/{session_id}")
async def generate_config(
    vendor: str,
    session_id: str,
    security_profiles: bool = Query(False),
    enable_av: bool = Query(False),
    enable_ips: bool = Query(False),
    enable_url: bool = Query(False),
    enable_ssl: bool = Query(False),
    db: AsyncSession = Depends(database.get_db)
):
    # Validate session exists
    result = await db.execute(select(models.Session).filter_by(id=session_id))
    session = result.scalars().first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    
    try:
        # Backward compatibility: if security_profiles is True, enable all logic unless specific flags are set
        # Actually, simpler logic: if security_profiles is True, it acts as a master switch enabling everything by default
        # BUT the plan said we want granular control.
        # Let's say: if security_profiles=True, we treat it as "enable all" IF the granular ones are False (default).
        # Or better yet, solely rely on granular flags if provided?
        # Let's map security_profiles=True to enabling all defaults if granular ones are unspecified.
        
        # If the user toggles the main switch in UI, they likely want everything on by default.
        # Let's pass all flags to the generator.
        
        output, ctx = await generate_output(
            db, 
            vendor, 
            session_id, 
            security_profiles=security_profiles,
            enable_av=enable_av,
            enable_ips=enable_ips,
            enable_url=enable_url,
            enable_ssl=enable_ssl
        )
        
        # Save generated output and settings to session
        session.generated_config = output
        session.status = "converted"
        session.target_vendor = vendor
        session.security_profile_settings = {
            "security_profiles": security_profiles,
            "enable_av": enable_av,
            "enable_ips": enable_ips,
            "enable_url": enable_url,
            "enable_ssl": enable_ssl
        }
        # Save converted objects (post-processed by _post_process_fortigate etc.)
        session.converted_objects = {
            "network_objects": ctx.get("network_objects", []),
            "service_objects": ctx.get("service_objects", []),
            "network_groups": ctx.get("network_groups", []),
            "service_groups": ctx.get("service_groups", []),
        }
        await db.commit()

    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Generation failed: {str(e)}")
    
    return PlainTextResponse(content=output, media_type="text/plain")


@router.get("/generate/preview/{vendor}/{session_id}")
async def get_preview(
    vendor: str,
    session_id: str,
    security_profiles: bool = Query(False),
    enable_av: bool = Query(False),
    enable_ips: bool = Query(False),
    enable_url: bool = Query(False),
    enable_ssl: bool = Query(False),
    db: AsyncSession = Depends(database.get_db)
):
    # Validate session exists
    result = await db.execute(select(models.Session).filter_by(id=session_id))
    session = result.scalars().first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    
    # Try to fetch from database first
    stmt = select(models.ConvertedSecurityPolicy).filter_by(session_id=session_id).order_by(models.ConvertedSecurityPolicy.rule_order)
    result = await db.execute(stmt)
    rows = result.scalars().all()
    
    if rows and len(rows) > 0:
        # Construct rules list from DB rows
        rules = []
        for r in rows:
            rules.append({
                "rule_order": r.rule_order,
                "name": r.name,
                "action": r.action,
                "src_zones": r.src_zones,
                "dst_zones": r.dst_zones,
                "src_addresses": r.src_addresses,
                "dst_addresses": r.dst_addresses,
                "services": r.services,
                "av_enabled": r.av_enabled,
                "ips_enabled": r.ips_enabled,
                "url_filter_profile": r.url_filter_profile,
                "ssl_inspection": r.ssl_inspection
            })
        return {"rules": rules}

    try:
        # Fallback to on-the-fly generation if not in DB
        ctx = await get_generated_context(
            db, 
            vendor, 
            session_id, 
            security_profiles=security_profiles, 
            enable_av=enable_av,
            enable_ips=enable_ips,
            enable_url=enable_url,
            enable_ssl=enable_ssl
        )
        return ctx

    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Preview generation failed: {str(e)}")

