# FirewallConverter - Technical Architecture Documentation

## Table of Contents

1. [Project Overview](#project-overview)
2. [System Architecture](#system-architecture)
3. [Frontend Architecture](#frontend-architecture)
4. [Backend Architecture](#backend-architecture)
5. [Database Architecture](#database-architecture)
6. [API Reference](#api-reference)
7. [DevOps & Infrastructure](#devops--infrastructure)
8. [Security Architecture](#security-architecture)
9. [Performance Considerations](#performance-considerations)
10. [Development Workflow](#development-workflow)
11. [Deployment Architecture](#deployment-architecture)

---

## Project Overview

**FirewallConverter** (NSPM Platform) is a web-based firewall policy conversion platform that automates the translation of firewall configurations between different vendors. The application enables network engineers to migrate firewall policies from devices like Cisco ASA, FortiGate, Palo Alto, and Check Point to standardized formats or other vendor-specific configurations.

### Core Capabilities

- **Multi-Vendor Support**: Cisco ASA, FortiGate, Palo Alto, Check Point
- **Policy Conversion**: Transform security rules between different vendor formats
- **Object Management**: Handle network objects, service objects, and nested object groups
- **UTM Profile Support**: Anti-virus (AV), IPS, URL filtering, SSL inspection
- **Device Inventory**: Manage multiple firewall devices
- **Configuration Preview**: Live preview of converted configurations
- **Session Management**: Track conversion history and sessions
- **Recursive Group Resolution**: CTE-based resolution for nested object groups
- **Multi-file Upload**: ZIP archive support for Check Point configurations

### Project Metadata

| Property | Value |
|----------|-------|
| **Project Name** | FirewallConverter (NSPM Platform) |
| **Version** | 1.1 |
| **Architecture Type** | Hub-and-Spoke Web Application |
| **Backend Framework** | FastAPI (Python 3.13) |
| **Frontend Framework** | React 19 + Vite |
| **Database** | PostgreSQL 15 |
| **Containerization** | Docker + Docker Compose |
| **API Title** | Firewall Policy Converter |
| **API Description** | NSPM Platform Hub & Spoke |

---

## System Architecture

### High-Level Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         NSPM Platform (FirewallConverter)                    │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  ┌──────────────┐         ┌──────────────┐         ┌──────────────┐         │
│  │              │         │              │         │              │         │
│  │   Frontend   │────────▶│   Backend    │────────▶│  PostgreSQL  │         │
│  │  (React 19)  │  HTTP   │  (FastAPI)   │  SQL    │   Database   │         │
│  │  Nginx:80    │         │  Uvicorn:8000│         │   Port:5432  │         │
│  │              │         │              │         │              │         │
│  │ - Monaco Ed. │         │ - Parsers    │         │ - Devices    │         │
│  │ - React Rtr  │         │ - Generator  │         │ - Sessions   │         │
│  │ - Tailwind   │         │ - Jinja2     │         │ - Policies   │         │
│  │ - Axios      │         │ - SQLAlchemy │         │ - Objects    │         │
│  └──────────────┘         └──────────────┘         └──────────────┘         │
│                                                                              │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Component Interaction Flow

```
┌─────────────┐                    ┌──────────────┐
│   Browser   │                    │  Frontend    │
│             │                    │   (React)    │
│  File Upload│                    │              │
└──────┬──────┘                    └──────┬───────┘
       │                                  │
       │                                  │ Axios POST /upload
       ▼                                  ▼
┌──────────────────────────────────────────────────────┐
│                      Backend API                     │
│                     (FastAPI)                        │
│  ┌────────────────────────────────────────────────┐  │
│  │  POST /upload                                  │  │
│  │  - Detect ZIP (filename or magic bytes)        │  │
│  │  - Extract files (objects, policy, nat)       │  │
│  │  - Create Session                              │  │
│  │  - Dispatch to Parser                          │  │
│  │  - Store objects/policies in DB               │  │
│  └────────────────────────────────────────────────┘  │
│                                                      │
│  ┌────────────────────────────────────────────────┐  │
│  │  GET /generate/{vendor}/{id}                    │  │
│  │  - Resolve groups (recursive CTE)             │  │
│  │  - Apply UTM profiles                          │  │
│  │  - Render Jinja2 template                      │  │
│  │  - Return CLI config                           │  │
│  └────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────┘
```

---

## Frontend Architecture

### Technology Stack

| Technology | Version | Purpose |
|------------|---------|---------|
| **React** | 19.2.0 | UI Framework |
| **Vite** | 7.3.1 | Build Tool & Dev Server |
| **React Router DOM** | 7.13.0 | Client-side Routing |
| **Monaco Editor** | 4.7.0 | Code Editor Component |
| **Tailwind CSS** | 4.1.18 | Styling Framework |
| **Lucide React** | 0.564.0 | Icon Library |
| **React Split** | 2.0.14 | Split Pane Layouts |
| **React Diff Viewer** | 4.1.2 | Configuration Diff Viewer |
| **Axios** | Latest | HTTP Client |
| **clsx** | 2.1.1 | Conditional className utility |
| **tailwind-merge** | 3.4.0 | Merge Tailwind classes |

### Frontend Directory Structure

```
frontend/
├── public/
│   └── vite.svg                           # Vite logo
│
├── src/
│   ├── assets/
│   │   └── react.svg                       # React logo
│   │
│   ├── lib/
│   │   └── api.js                          # Axios API client
│   │                                        # - uploadConfig(file, vendor)
│   │                                        # - generateConfig(id, vendor, profiles)
│   │
│   ├── components/
│   │   ├── Layout.jsx                      # Main app layout
│   │   ├── UploadPanel.jsx                 # File upload interface
│   │   ├── ControlBar.jsx                  # Toolbar with actions
│   │   ├── StatusBar.jsx                   # Status display
│   │   ├── CodeViewer.jsx                  # Monaco editor wrapper
│   │   ├── DeviceListTable.jsx             # Device management table
│   │   ├── HistoryTable.jsx                # Session history display
│   │   └── workspace/
│   │       ├── OverviewTab.jsx             # Overview tab
│   │       ├── ConversionTab.jsx           # Conversion tab
│   │       ├── ConfigurationTab.jsx        # Generated config view
│   │       ├── PoliciesTab.jsx             # Policies table
│   │       └── ObjectsTab.jsx              # Objects/groups tree
│   │
│   ├── pages/
│   │   ├── Devices.jsx                     # Device listing page
│   │   ├── DeviceWorkspace.jsx             # Device workspace (new/edit)
│   │   └── History.jsx                     # History view page
│   │
│   ├── App.jsx                             # Main React app with routing
│   ├── main.jsx                            # ReactDOM entry point
│   └── index.css                           # Global styles (Tailwind)
│
├── index.html                              # HTML template
├── package.json                            # Dependencies
├── vite.config.js                          # Vite config (port 5173)
├── tailwind.config.js                      # Tailwind config
├── postcss.config.js                       # PostCSS config
├── eslint.config.js                        # ESLint config
├── nginx.conf                              # Nginx config (production)
├── .env.production                         # Production env vars
└── Dockerfile                              # Production container build
```

### Frontend Routing

```jsx
// App.jsx - Route definitions
<Routes>
  <Route path="/" element={<Navigate to="/devices" replace />} />
  <Route path="/devices" element={<Devices />} />
  <Route path="/devices/new" element={<DeviceWorkspace />} />
  <Route path="/devices/:deviceId" element={<DeviceWorkspace />} />
  <Route path="/history" element={<History />} />
</Routes>
```

| Route | Component | Purpose |
|-------|-----------|---------|
| `/` | Redirect | Redirects to /devices |
| `/devices` | Devices | Device listing page |
| `/devices/new` | DeviceWorkspace | Create new device |
| `/devices/:deviceId` | DeviceWorkspace | Edit/view device |
| `/history` | History | Session history view |

### API Client (lib/api.js)

```javascript
import axios from 'axios';

const API_BASE_URL = 'http://localhost:8000';
export const api = axios.create({ baseURL: API_BASE_URL });

// Upload configuration file
export const uploadConfig = async (file, vendor) => {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('vendor', vendor);
  return await api.post('/upload', formData);
};

// Generate target configuration
export const generateConfig = async (sessionId, targetVendor, applyProfiles = false) => {
  const params = {};
  if (typeof applyProfiles === 'object') {
    params.security_profiles = applyProfiles.enabled;
    params.enable_av = applyProfiles.av;
    params.enable_ips = applyProfiles.ips;
    params.enable_url = applyProfiles.url;
    params.enable_ssl = applyProfiles.ssl;
  }
  return await api.get(`/generate/${targetVendor}/${sessionId}`, { params });
};
```

### Vite Configuration

```javascript
// vite.config.js
export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    watch: { usePolling: true }
  }
});
```

---

## Backend Architecture

### Technology Stack

| Technology | Version | Purpose |
|------------|---------|---------|
| **Python** | 3.13-slim | Runtime Environment |
| **FastAPI** | 0.109.0 | Web Framework |
| **Uvicorn** | 0.27.0 | ASGI Server |
| **SQLAlchemy** | 2.0+ | Async ORM |
| **Alembic** | 1.13.1 | Database Migrations |
| **Pydantic** | Latest | Data Validation |
| **asyncpg** | Latest | Async PostgreSQL Driver |
| **psycopg** | Latest | PostgreSQL Binary |
| **Jinja2** | 3.1.3 | Template Engine |
| **python-multipart** | 0.0.6 | Form Data Parsing |

### Backend Directory Structure

```
backend/
├── app/
│   ├── __init__.py                         # App initialization
│   ├── main.py                             # FastAPI entry point
│   ├── database.py                         # Async SQLAlchemy setup
│   ├── models.py                           # 10 ORM models
│   ├── generator.py                        # Jinja2 CLI generator
│   ├── start.sh                            # Startup script
│   │
│   ├── routers/                            # API route handlers
│   │   ├── __init__.py
│   │   ├── upload.py                       # POST /upload
│   │   ├── generate.py                     # GET /generate/{vendor}/{id}
│   │   ├── history.py                      # GET /history, POST /history/delete
│   │   ├── devices.py                      # Device CRUD
│   │   └── session.py                      # Session endpoints
│   │
│   ├── parsers/                            # Vendor-specific parsers
│   │   ├── __init__.py
│   │   ├── base.py                         # Abstract base parser
│   │   ├── cisco_asa.py                    # Cisco ASA parser
│   │   ├── fortigate.py                    # FortiGate parser
│   │   ├── palo_alto.py                    # Palo Alto parser
│   │   └── checkpoint.py                   # Check Point parser
│   │
│   └── templates/                          # Jinja2 templates
│       ├── asa.j2                          # Cisco ASA output
│       ├── fortigate.j2                    # FortiGate output
│       ├── paloalto.j2                     # Palo Alto output
│       └── checkpoint.j2                   # Check Point output
│
├── alembic/                                # Database migrations
│   ├── env.py
│   ├── script.py.mako
│   └── versions/                           # Migration files
│
├── tests/                                  # Test suite (empty)
├── alembic.ini                             # Alembic configuration
├── requirements.txt                        # Python dependencies
├── pytest.ini                              # Pytest configuration
├── Dockerfile                              # Python 3.13-slim container
└── start.sh                                # Startup script
```

### FastAPI Application Structure

```python
# app/main.py
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.database import engine, Base
from app import models

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Auto-create tables on startup
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield

app = FastAPI(
    title="Firewall Policy Converter",
    description="NSPM Platform Hub & Spoke",
    lifespan=lifespan
)

# CORS (allows all origins in current setup)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Router registration (no prefix)
from app.routers import upload, generate, history, devices, session
app.include_router(upload.router)
app.include_router(generate.router)
app.include_router(history.router)
app.include_router(devices.router)
app.include_router(session.router)

@app.get("/")
def read_root():
    return {"message": "NSPM Platform API is running"}
```

### Database Layer

```python
# app/database.py
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker
from sqlalchemy.orm import DeclarativeBase
import os

SQLALCHEMY_DATABASE_URL = os.environ.get(
    "DATABASE_URL",
    "postgresql+asyncpg://nspm:nspm@localhost:5435/nspm"
)

engine = create_async_engine(SQLALCHEMY_DATABASE_URL, echo=False)
AsyncSessionLocal = async_sessionmaker(bind=engine, class_=AsyncSession, expire_on_commit=False)

class Base(DeclarativeBase):
    pass

async def get_db():
    async with AsyncSessionLocal() as db:
        yield db
```

### Parser Architecture

```python
# Parser Map (routers/upload.py)
PARSER_MAP = {
    'cisco_asa': CiscoASAParser,
    'fortigate': FortiGateParser,
    'palo_alto': PaloAltoParser,
    'checkpoint': CheckPointParser,
}
```

**Parser Capabilities:**

| Parser | Single File | ZIP Support | Special Features |
|--------|-------------|-------------|------------------|
| Cisco ASA | ✅ | ✅ | object network/service, object-group, access-list |
| FortiGate | ✅ | ✅ | config firewall policy, objects, addresses |
| Palo Alto | ✅ | ✅ | XML-based config parsing |
| Check Point | ❌ | ✅ | objects_5_0.c, policy.csv, nat.csv (multi-file) |

### Generator Architecture

**Key Functions in `generator.py`:**

- `resolve_network_group_members()` - Recursive CTE for nested network groups
- `resolve_service_group_members()` - Recursive CTE for nested service groups
- `build_context()` - Build template context with resolved objects and policies
- `generate()` - Render Jinja2 template and return CLI output
- `save_conversion_results()` - Save converted policies to database
- `get_generated_context()` - Get context without rendering (for preview)

**Template Map:**
```python
template_map = {
    "cisco_asa": "asa.j2",
    "fortigate": "fortigate.j2",
    "palo_alto": "paloalto.j2",
    "checkpoint": "checkpoint.j2",
}
```

---

## Database Architecture

### Database Technology

| Property | Value |
|----------|-------|
| **Database** | PostgreSQL |
| **Version** | 15-alpine (Docker) |
| **Driver** | asyncpg (Async) |
| **ORM** | SQLAlchemy 2.0+ |
| **Migration Tool** | Alembic 1.13.1 |
| **Container Port** | 5432 |
| **Connection String** | `postgresql+asyncpg://nspm:nspm@db:5432/nspm` |

### Schema Overview

```
Device (String PK)
  │ 1:N
  ▼
Session (String PK)
  │ 1:N                    ┌──────────────────┐
  ├──► NetworkObject       │ SecurityPolicy   │
  │     (Integer PK)       │   (Integer PK)   │
  │                        │                  │
  ├──► ServiceObject       │                  │
  │     (Integer PK)       │                  │
  │                        │                  │
  ├──► NetworkGroup ────────┤ NetworkGroupMember
  │     (Integer PK)       │   (Integer PK)
  │                        │                  │
  ├──► ServiceGroup ────────┤ ServiceGroupMember
  │     (Integer PK)       │   (Integer PK)
  │                        │                  │
  └──► ConvertedSecurityPolicy (Integer PK)
```

### Database Models

#### 1. Device Model

```python
class Device(Base):
    __tablename__ = "devices"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=generate_uuid)
    name: Mapped[str] = mapped_column(String, index=True)
    vendor: Mapped[str] = mapped_column(String)
    ip_address: Mapped[str | None] = mapped_column(String, nullable=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(String, default="Active")
    last_activity: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
```

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | String | PK, UUID | Auto-generated |
| name | String | Indexed | Device name |
| vendor | String | | Vendor identifier |
| ip_address | String | Nullable | IPv4/IPv6 address |
| description | Text | Nullable | Description |
| status | String | Default: "Active" | Active, Inactive, Warning |
| last_activity | DateTime | Default: utcnow | Last activity timestamp |
| created_at | DateTime | Default: utcnow | Creation timestamp |

#### 2. Session Model

```python
class Session(Base):
    __tablename__ = "sessions"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=generate_uuid)
    source_vendor: Mapped[str | None] = mapped_column(String)
    source_config: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    device_id: Mapped[str | None] = mapped_column(String, index=True)
    filename: Mapped[str | None] = mapped_column(String)
    generated_config: Mapped[str | None] = mapped_column(Text)
    security_profile_settings: Mapped[dict | None] = mapped_column(JSON)
    status: Mapped[str] = mapped_column(String, default="uploaded")
    target_vendor: Mapped[str | None] = mapped_column(String, nullable=True)
    converted_objects: Mapped[dict | None] = mapped_column(JSON, nullable=True)
```

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | String | PK, UUID | Auto-generated |
| source_vendor | String | Nullable | Source vendor |
| target_vendor | String | Nullable | Target vendor |
| source_config | Text | Nullable | Original config |
| generated_config | Text | Nullable | Generated CLI |
| status | String | Default: "uploaded" | uploaded, parsed, converted |
| device_id | String | Indexed | Associated device |
| filename | String | Nullable | Original filename |
| security_profile_settings | JSON | Nullable | UTM settings |
| converted_objects | JSON | Nullable | Converted data |
| created_at | DateTime | Default: utcnow | Creation timestamp |

#### 3. NetworkObject Model

```python
class NetworkObject(Base):
    __tablename__ = "network_objects"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    session_id: Mapped[str] = mapped_column(String, ForeignKey("sessions.id"))
    name: Mapped[str] = mapped_column(String, index=True)
    type: Mapped[str | None] = mapped_column(String)  # host, network, range, fqdn
    value: Mapped[str | None] = mapped_column(String)
    nat_ip: Mapped[str | None] = mapped_column(String, nullable=True)
    description: Mapped[str | None] = mapped_column(String, nullable=True)
```

**Types:** `host`, `network`, `range`, `fqdn`

#### 4. ServiceObject Model

```python
class ServiceObject(Base):
    __tablename__ = "service_objects"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    session_id: Mapped[str] = mapped_column(String, ForeignKey("sessions.id"))
    name: Mapped[str] = mapped_column(String, index=True)
    protocol: Mapped[str | None] = mapped_column(String)  # tcp, udp, icmp
    port: Mapped[str | None] = mapped_column(String)  # "80", "80-443"
```

#### 5. NetworkGroup & NetworkGroupMember Models

```python
class NetworkGroup(Base):
    __tablename__ = "network_groups"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    session_id: Mapped[str] = mapped_column(String, ForeignKey("sessions.id"))
    name: Mapped[str] = mapped_column(String, index=True)

class NetworkGroupMember(Base):
    __tablename__ = "network_group_members"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    group_id: Mapped[int] = mapped_column(Integer, ForeignKey("network_groups.id"), index=True)
    member_object_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("network_objects.id"), nullable=True)
    member_group_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("network_groups.id"), nullable=True)
```

#### 6. ServiceGroup & ServiceGroupMember Models

Similar structure to network groups.

#### 7. SecurityPolicy Model

```python
class SecurityPolicy(Base):
    __tablename__ = "security_policies"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    session_id: Mapped[str] = mapped_column(String, ForeignKey("sessions.id"))
    rule_order: Mapped[int | None] = mapped_column(Integer)
    name: Mapped[str | None] = mapped_column(String, nullable=True)
    src_zones: Mapped[list | None] = mapped_column(JSON, nullable=True)
    dst_zones: Mapped[list | None] = mapped_column(JSON, nullable=True)
    src_addresses: Mapped[list | None] = mapped_column(JSON, nullable=True)
    dst_addresses: Mapped[list | None] = mapped_column(JSON, nullable=True)
    services: Mapped[list | None] = mapped_column(JSON, nullable=True)
    action: Mapped[str | None] = mapped_column(String)  # permit, deny
    av_enabled: Mapped[bool] = mapped_column(Boolean, default=False)
    ips_enabled: Mapped[bool] = mapped_column(Boolean, default=False)
    url_filter_profile: Mapped[str | None] = mapped_column(String, nullable=True)
    ssl_inspection: Mapped[bool] = mapped_column(Boolean, default=False)
```

**Address/Service Reference Format:**
```json
[
  {"type": "any"},
  {"type": "object", "id": 123, "name": "WebServer"},
  {"type": "group", "id": 456, "name": "WebServers"},
  {"type": "host", "name": "10.0.0.1", "value": "10.0.0.1"}
]
```

#### 8. ConvertedSecurityPolicy Model

Similar structure to SecurityPolicy but stores flattened/converted data for preview and display.

### Recursive Group Resolution (CTE)

```sql
WITH RECURSIVE group_tree AS (
    -- Base case: direct object members
    SELECT group_id, member_object_id, member_group_id
    FROM network_group_members
    WHERE group_id = :gid

    UNION ALL

    -- Recursive case: members of nested groups
    SELECT ngm2.group_id, ngm2.member_object_id, ngm2.member_group_id
    FROM network_group_members ngm2
    INNER JOIN group_tree gt ON ngm2.group_id = gt.member_group_id
)
SELECT DISTINCT no.id, no.name, no.type, no.value
FROM group_tree gt
INNER JOIN network_objects no ON no.id = gt.member_object_id
WHERE gt.member_object_id IS NOT NULL
```

---

## API Reference

### Base URL

- **Development:** `http://localhost:8000`
- **Production:** `/api` (proxied through nginx)

### API Endpoints

#### 1. Upload Endpoint

**POST `/upload`**

Upload and parse a firewall configuration file.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| file | UploadFile | Yes | Configuration file |
| vendor | string | Yes | cisco_asa, fortigate, palo_alto, checkpoint |
| device_id | string | No | Associated device ID |

**Response:**
```json
{
  "message": "Upload and parse successful",
  "session_id": "uuid",
  "filename": "config.conf"
}
```

**ZIP Detection:** Uses filename (.zip) OR magic bytes (PK\x03\x04)

**Check Point Multi-file:**
- `objects_5_0.c` - Network/service objects
- `policy.csv` - Security policies
- `nat.csv` - NAT rules

#### 2. Device Management Endpoints

**GET `/devices`**

List all devices ordered by created_at DESC.

**Response:** Array of Device objects

---

**POST `/devices`**

Create a new device.

**Request:**
```json
{
  "name": "FW-Primary",
  "vendor": "cisco",
  "ip_address": "10.0.0.1",
  "description": "Primary firewall"
}
```

**Response:** Device object

---

**GET `/devices/{device_id}`**

Get specific device details.

---

**DELETE `/devices/{device_id}`**

Delete a device.

**Response:**
```json
{
  "message": "Device 'FW-Primary' deleted successfully"
}
```

---

**GET `/devices/{device_id}/latest-session`**

Get the most recent session for a device.

**Response:** Session object or `null`

#### 3. Session Management Endpoints

**GET `/session/{session_id}/details`**

Get session metadata.

**Response:**
```json
{
  "id": "uuid",
  "source_vendor": "cisco",
  "target_vendor": "fortinet",
  "filename": "config.conf",
  "source_config": "...",
  "generated_config": "...",
  "security_profile_settings": {...},
  "device_id": "device-uuid",
  "created_at": "2025-02-17T10:30:00Z",
  "status": "parsed"
}
```

---

**GET `/session/{session_id}/objects`**

Get all parsed objects with resolved group members.

**Response:**
```json
{
  "network_objects": [...],
  "network_groups": [
    {
      "id": 1,
      "name": "WebServers",
      "session_id": "uuid",
      "members": ["WebServer", "DMZ-Server"]
    }
  ],
  "service_objects": [...],
  "service_groups": [...],
  "policies": [...]
}
```

---

**GET `/session/{session_id}/converted-objects`**

Get converted/normalized objects saved during generation.

**Response:** Converted objects dict

#### 4. Policy Generation Endpoints

**GET `/generate/{vendor}/{session_id}`**

Generate CLI configuration for target vendor.

| Query Parameter | Type | Default | Description |
|----------------|------|---------|-------------|
| security_profiles | boolean | false | Master UTM switch |
| enable_av | boolean | false | Enable anti-virus |
| enable_ips | boolean | false | Enable IPS |
| enable_url | boolean | false | Enable URL filtering |
| enable_ssl | boolean | false | Enable SSL inspection |

**Response:** `text/plain` (CLI configuration)

---

**GET `/generate/preview/{vendor}/{session_id}`**

Preview converted policies as JSON.

**Query Parameters:** Same as `/generate`

**Response:**
```json
{
  "rules": [
    {
      "rule_order": 1,
      "name": "Allow_Web",
      "action": "accept",
      "src_zones": ["outside"],
      "dst_zones": ["inside"],
      "src_addresses": [...],
      "dst_addresses": [...],
      "services": [...],
      "av_enabled": true,
      "ips_enabled": true,
      "url_filter_profile": "default",
      "ssl_inspection": true
    }
  ]
}
```

#### 5. History Endpoints

**GET `/history`**

List all conversion sessions ordered by created_at DESC.

**Response:** Array of session objects

---

**POST `/history/delete`**

Batch delete sessions with manual cascade.

**Request:**
```json
{
  "ids": ["uuid1", "uuid2", "uuid3"]
}
```

**Response:**
```json
{
  "message": "Deleted successfully",
  "count": 3
}
```

### Root Endpoint

**GET `/`**

Health check endpoint.

**Response:**
```json
{
  "message": "NSPM Platform API is running"
}
```

---

## DevOps & Infrastructure

### Docker Compose Configuration

```yaml
# docker-compose.yml
version: '3.8'

services:
  db:
    image: postgres:15-alpine
    container_name: nspm_db_prod
    restart: always
    environment:
      POSTGRES_USER: nspm
      POSTGRES_PASSWORD: nspm
      POSTGRES_DB: nspm
      POSTGRES_HOST_AUTH_METHOD: trust
    volumes:
      - postgres_data_prod:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U nspm"]
      interval: 5s
      timeout: 5s
      retries: 5

  backend:
    build: ./backend
    container_name: nspm_backend_prod
    restart: always
    environment:
      DATABASE_URL: postgresql+asyncpg://nspm:nspm@db:5432/nspm
    depends_on:
      db:
        condition: service_healthy

  frontend:
    build:
      context: ./frontend
      dockerfile: Dockerfile
      args:
        VITE_API_URL: /api
    container_name: nspm_frontend_prod
    restart: always
    ports:
      - "80:80"
    depends_on:
      - backend

volumes:
  postgres_data_prod:
```

### Service Dependencies

```
┌─────────────┐
│   frontend  │  (nginx:alpine:80)
│  :80 (host) │
└──────┬──────┘
       │  /api/* → http://backend:8000
       ▼
┌─────────────┐
│   backend   │  (python:3.13-slim:8000)
│  :8000      │  depends_on: db (healthy)
└──────┬──────┘
       │
       ▼
┌─────────────┐
│     db      │  (postgres:15-alpine:5432)
│  :5432      │  healthcheck: pg_isready
└─────────────┘
```

### Port Mapping

| Service | Container Port | Host Port | Protocol |
|---------|----------------|-----------|----------|
| frontend | 80 | 80 | HTTP |
| backend | 8000 | internal | HTTP |
| db | 5432 | internal | PostgreSQL |

### Nginx Configuration

```nginx
server {
    listen 80;
    server_name localhost;
    root /usr/share/nginx/html;
    index index.html;

    # SPA fallback
    location / {
        try_files $uri $uri/ /index.html;
    }

    # Proxy API requests to backend
    location /api/ {
        rewrite ^/api/(.*) /$1 break;
        proxy_pass http://backend:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        client_max_body_size 50M;
    }

    # Gzip compression
    gzip on;
    gzip_types text/plain text/css application/json application/javascript text/xml;
}
```

### Backend Dockerfile

```dockerfile
FROM python:3.13-slim

WORKDIR /app

# Install system dependencies for psycopg
RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc libpq-dev && \
    rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

RUN chmod +x start.sh

EXPOSE 8000

CMD ["./start.sh"]
```

**start.sh:**
```bash
alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port 8000
```

### Frontend Dockerfile

```dockerfile
# Stage 1: Build
FROM node:20-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ARG VITE_API_URL
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build

# Stage 2: Serve with Nginx
FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
```

---

## Security Architecture

### Current Security Measures

| Aspect | Implementation | Status |
|--------|----------------|--------|
| CORS | Allows all origins (`*`) | ⚠️ Permissive |
| SQL Injection | SQLAlchemy ORM | ✅ Protected |
| XSS | React auto-escaping | ✅ Protected |
| File Upload | File type validation | ✅ Implemented |
| Authentication | None | ⚠️ Not Implemented |
| HTTPS | Not configured | ⚠️ Production Required |
| Rate Limiting | None | ⚠️ Not Implemented |

---

## Performance Considerations

### Database Optimization

- **Recursive CTE** for nested group resolution
- **Indexed columns** on foreign keys and name fields
- **JSONB** for flexible data storage
- **Manual cascade deletion** for control
- **Async operations** throughout

### Frontend Performance

- **Vite** for fast HMR
- **Code splitting** via dynamic imports
- **Gzip compression** via nginx
- **Monaco Editor** lazy loading

---

## Development Workflow

### Local Development Setup

```bash
# Start services
docker-compose up --build

# Access
# Frontend: http://localhost:80
# API (via nginx): http://localhost:80/api
# API (direct): http://localhost:8000
# API Docs: http://localhost:80/api/docs
```

### Database Operations

```bash
cd backend
alembic revision --autogenerate -m "description"
alembic upgrade head
alembic downgrade -1
alembic history
```

---

## Deployment Architecture

### Deployment Options

**Docker Compose:**
```bash
docker-compose up -d
```

**Kubernetes:**
- Use provided deployment manifests
- Configure secrets for database credentials
- Set up Ingress for SSL termination

**Cloud Platforms:**
- AWS: ECS + RDS PostgreSQL
- Azure: Container Instances + Azure Database
- GCP: Cloud Run + Cloud SQL

---

## Appendix

### Supported Firewall Vendors

| Vendor | Parser | Template | Status |
|--------|--------|----------|--------|
| Cisco ASA | ✅ | ✅ | Fully Supported |
| FortiGate | ✅ | ✅ | Fully Supported |
| Palo Alto | ✅ | ✅ | Fully Supported |
| Check Point | ✅ (multi-file) | ✅ | Supported |

### UTM Feature Support

| Feature | Cisco ASA | FortiGate | Palo Alto | Check Point |
|---------|-----------|-----------|-----------|-------------|
| Anti-Virus | ✅ | ✅ | ✅ | ✅ |
| IPS | ✅ | ✅ | ✅ | ✅ |
| URL Filtering | ✅ | ✅ | ✅ | ✅ |
| SSL Inspection | ✅ | ✅ | ✅ | ✅ |

### File Paths Reference

| Component | Path |
|-----------|------|
| Backend entry | `backend/app/main.py` |
| Database models | `backend/app/models.py` |
| Generator | `backend/app/generator.py` |
| Parsers | `backend/app/parsers/` |
| Templates | `backend/app/templates/` |
| Routers | `backend/app/routers/` |
| Frontend entry | `frontend/src/main.jsx` |
| App routes | `frontend/src/App.jsx` |
| API client | `frontend/src/lib/api.js` |
| Docker compose | `docker-compose.yml` |
| Nginx config | `frontend/nginx.conf` |

### Key Architectural Patterns

| Pattern | Implementation |
|---------|----------------|
| Strategy | Vendor-specific parsers |
| Template Method | Jinja2-based CLI generation |
| Repository | SQLAlchemy ORM models |
| Recursive Resolution | CTE-based group flattening |
| Lifespan Management | Auto table creation on startup |

---

## Document Information

| Property | Value |
|----------|-------|
| **Document Name** | Technical Architecture Documentation |
| **Version** | 2.1 |
| **Last Updated** | 2025-02-17 |
| **Project** | NSPM Platform (FirewallConverter) |
| **Status** | Current |

---

*This document is maintained as part of the FirewallConverter project.*
