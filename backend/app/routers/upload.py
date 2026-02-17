import zipfile
import io
from fastapi import APIRouter, UploadFile, File, Form, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from app import models, database
from app.parsers.cisco_asa import CiscoASAParser
from app.parsers.fortigate import FortiGateParser
from app.parsers.palo_alto import PaloAltoParser
from app.parsers.checkpoint import CheckPointParser

router = APIRouter()

PARSER_MAP = {
    'cisco_asa': CiscoASAParser,
    'fortigate': FortiGateParser,
    'palo_alto': PaloAltoParser,
    'checkpoint': CheckPointParser,
}

@router.post("/upload")
async def upload_config(
    file: UploadFile = File(...),
    vendor: str = Form(...),
    device_id: str | None = Form(None),
    db: AsyncSession = Depends(database.get_db)
):
    content = await file.read()
    filename = file.filename.lower() if file.filename else ""
    
    files_content = {}
    
    # robust ZIP detection: check filename OR magic bytes
    is_zip = filename.endswith(".zip")
    if not is_zip and len(content) > 4:
         # PK\x03\x04
         if content.startswith(b'\x50\x4b\x03\x04'):
             is_zip = True

    # Handle ZIP upload (Multi-file ingestion)
    if is_zip:
        try:
            with zipfile.ZipFile(io.BytesIO(content)) as z:
                # Extract specific files expected for Check Point (or others in future)
                # We use case-insensitive matching if needed, but for now strict names:
                
                # Check Point Files
                for name in z.namelist():
                    lower_name = name.lower()
                    if "objects_5_0.c" in lower_name:
                        files_content['objects'] = z.read(name).decode("utf-8", errors="ignore")
                    elif "policy.csv" in lower_name:
                        files_content['policy'] = z.read(name).decode("utf-8", errors="ignore")
                    elif "nat.csv" in lower_name:
                        files_content['nat'] = z.read(name).decode("utf-8", errors="ignore")
                    # Fallback or other vendor files could be added here
                
                # If no specific recognized files found, maybe treat entire first file as config?
                if not files_content:
                     # Fallback: Find the first file that looks like text (skipping __MACOSX, .DS_Store etc)
                     for name in z.namelist():
                         if name.startswith("__MACOSX") or name.endswith(".DS_Store"):
                             continue
                         
                         try:
                            # Try to read as utf-8
                            content_text = z.read(name).decode("utf-8", errors="ignore")
                            # Simple heuristic: if it has enough characters, use it
                            if len(content_text.strip()) > 10:
                                files_content['config'] = content_text
                                filename = name # Update filename reference if needed
                                break
                         except Exception:
                             continue

                if not files_content:
                     return {"error": "No valid configuration files found in ZIP"}
                     
        except zipfile.BadZipFile:
            return {"error": "Invalid ZIP file"}
    else:
        # Single file upload
        files_content['config'] = content.decode("utf-8", errors="ignore")  
    
    # Create Session
    # Store the primary config text in source_config (for single file)
    # OR a summary/concatenation for ZIP?
    # For Check Point, 'policy.csv' is the "main" displayable config, or maybe objects.
    # Let's store a generic marker or the main policy text.
    
    source_conf_display = files_content.get('config') or files_content.get('policy') or files_content.get('objects') or "Multi-file Upload"

    db_session = models.Session(
        source_vendor=vendor,
        source_config=source_conf_display,
        filename=file.filename, # Use original filename
        device_id=device_id
    )
    db.add(db_session)
    await db.commit()
    await db.refresh(db_session)
    
    # Trigger Parser
    parser_class = PARSER_MAP.get(vendor.lower())
    if not parser_class:
        return {"message": f"Vendor '{vendor}' parser not implemented yet", "session_id": db_session.id}
    
    parser = parser_class(session_id=db_session.id, db=db)
    try:
        if vendor.lower() == 'checkpoint':
            # Check Point requires multi-file dict
            await parser.parse(files_content)
        else:
            # Legacy/Single-file parsers expect a string
            # If we uploaded a ZIP for them but they only support string, pick 'config'
            raw_text = files_content.get('config') or (list(files_content.values())[0] if files_content else "")
            await parser.parse(raw_text)
            
    except Exception as e:
        return {"error": str(e), "session_id": db_session.id}
    
    # Update session status to parsed
    db_session.status = "parsed"
    await db.commit()
        
    return {"message": "Upload and parse successful", "session_id": db_session.id, "filename": file.filename}
