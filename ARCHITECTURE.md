# Firewall Policy Converter — Architecture

> **NSPM Platform Hub & Spoke**
> Last updated: 2026-02-17

---

## Table of Contents

- [Overview](#overview)
- [System Architecture](#system-architecture)
- [Technology Stack](#technology-stack)
- [Directory Structure](#directory-structure)
- [Docker Infrastructure](#docker-infrastructure)
- [Backend Architecture](#backend-architecture)
  - [Database Layer](#database-layer)
  - [Data Models (ERD)](#data-models-erd)
  - [API Endpoints](#api-endpoints)
  - [Parser Engine](#parser-engine)
  - [Generator Engine](#generator-engine)
- [Frontend Architecture](#frontend-architecture)
  - [Component Hierarchy](#component-hierarchy)
  - [Pages & Routing](#pages--routing)
  - [State Management](#state-management)
  - [Type System](#type-system)
- [Data Flow](#data-flow)
- [Deployment](#deployment)

---

## Overview

The **Firewall Policy Converter** is a full-stack web application that converts firewall configurations between different vendor formats. It parses configuration files from one vendor, extracts network objects, service objects, address/service groups, and security policies, then generates equivalent CLI scripts for the target vendor.

### Supported Vendors

| Vendor | Parser | Generator | Template |
|--------|--------|-----------|----------|
| **Checkpoint** | `checkpoint.py` (48.8 KB) | ✅ | `checkpoint.j2` |
| **FortiGate** | `fortigate.py` (15.2 KB) | ✅ | `fortigate.j2` |
| **Cisco ASA** | `cisco_asa.py` (16.5 KB) | ✅ | `asa.j2` |
| **Palo Alto** | `palo_alto.py` (13.1 KB) | ✅ | `paloalto.j2` |

---

## System Architecture

```mermaid
graph TB
    subgraph Docker["Docker Compose Environment"]
        subgraph FE["Frontend Container :5173"]
            VITE["Vite 7.3 Dev Server"]
            REACT["React 19 + TypeScript"]
        end
        
        subgraph BE["Backend Container :8000"]
            FASTAPI["FastAPI + Uvicorn"]
            PARSERS["Parser Engine"]
            GENERATOR["Generator Engine"]
            JINJA["Jinja2 Templates"]
        end
        
        subgraph DB["Database Container :5432"]
            POSTGRES["PostgreSQL 15 Alpine"]
        end
    end
    
    USER["Browser"] -->|"HTTP :5173"| VITE
    REACT -->|"Axios → HTTP :8000"| FASTAPI
    FASTAPI -->|"asyncpg"| POSTGRES
    PARSERS --> POSTGRES
    GENERATOR --> JINJA
    GENERATOR --> POSTGRES
```

---

## Technology Stack

### Backend
| Component | Technology | Version |
|-----------|-----------|---------|
| Framework | FastAPI | 0.109.0 |
| Server | Uvicorn | 0.27.0 |
| ORM | SQLAlchemy (async) | ≥ 2.0.36 |
| DB Driver | asyncpg | latest |
| Migrations | Alembic | 1.13.1 |
| Templating | Jinja2 | 3.1.3 |
| Validation | Pydantic | latest |
| Language | Python 3 | — |

### Frontend
| Component | Technology | Version |
|-----------|-----------|---------|
| Framework | React | 19.2.0 |
| Language | TypeScript | 5.9.3 |
| Build Tool | Vite | 7.3.1 |
| HTTP Client | Axios | 1.13.5 |
| State/Cache | TanStack React Query | 5.90.21 |
| Routing | React Router DOM | 7.13.0 |
| Code Editor | Monaco Editor (React) | 4.7.0 |
| Icons | Lucide React | 0.564.0 |
| CSS | Vanilla CSS + CSS Vars | — |

### Infrastructure
| Component | Technology |
|-----------|-----------|
| Orchestration | Docker Compose 3.8 |
| Database | PostgreSQL 15 Alpine |
| Dev Server | Vite HMR (hot-reload) |
| Backend Reload | Uvicorn `--reload` |

---

## Directory Structure

```
New FirewallConverter v1.1/
├── docker-compose.yml              # Dev orchestration (3 services)
├── docker-compose.prod.yml         # Prod orchestration (Nginx frontend)
│
├── backend/
│   ├── Dockerfile                  # Python base image
│   ├── requirements.txt            # Python dependencies
│   ├── start.sh                    # Container entrypoint
│   ├── alembic.ini                 # Migration config
│   ├── alembic/                    # Migration scripts
│   ├── tests/                      # pytest test suite
│   └── app/
│       ├── main.py                 # FastAPI app + CORS + lifespan
│       ├── database.py             # Async engine + session factory
│       ├── models.py               # 10 SQLAlchemy ORM models
│       ├── generator.py            # CTE-based resolver + template renderer
│       ├── parsers/
│       │   ├── base.py             # Abstract BaseParser (ABC)
│       │   ├── checkpoint.py       # Checkpoint R80+ parser
│       │   ├── fortigate.py        # FortiGate parser
│       │   ├── cisco_asa.py        # Cisco ASA parser
│       │   └── palo_alto.py        # Palo Alto parser
│       ├── routers/
│       │   ├── upload.py           # POST /upload
│       │   ├── generate.py         # GET /generate/{vendor}/{session_id}
│       │   ├── devices.py          # CRUD /devices
│       │   ├── session.py          # GET /session/{id}/objects, /details
│       │   └── history.py          # GET /history, DELETE
│       └── templates/
│           ├── fortigate.j2        # FortiGate CLI generation
│           ├── asa.j2              # Cisco ASA CLI generation
│           ├── paloalto.j2         # Palo Alto CLI generation
│           └── checkpoint.j2       # Checkpoint CLI generation
│
└── frontend/
    ├── Dockerfile                  # Production build (Nginx)
    ├── Dockerfile.dev              # Dev build (Vite HMR)
    ├── package.json                # Dependencies & scripts
    ├── tsconfig.json               # TypeScript strict config
    ├── vite.config.js              # Vite + path aliases
    ├── eslint.config.js            # ESLint for TS/TSX
    ├── index.html                  # SPA entry → main.tsx
    └── src/
        ├── main.tsx                # React root + QueryClientProvider
        ├── App.tsx                 # Router + Layout
        ├── index.css               # Design system (CSS vars)
        ├── vite-env.d.ts           # Vite client type declarations
        ├── types/
        │   ├── api.ts              # API response types
        │   └── components.ts       # Component prop interfaces
        ├── lib/
        │   └── api.ts              # Axios client + typed API functions
        ├── utils/
        │   ├── vendors.ts          # Vendor constants + mappings
        │   └── formatters.ts       # Date/size formatting
        ├── pages/
        │   ├── Devices.tsx         # Device management page
        │   ├── History.tsx         # Session history page
        │   └── DeviceWorkspace.tsx # Main workspace with tabs
        └── components/
            ├── Layout.tsx          # Shell layout + sidebar nav
            ├── StatusBar.tsx       # Status indicator bar
            ├── CodeViewer.tsx      # Monaco Editor wrapper
            ├── UploadPanel.tsx     # Drag-and-drop file upload
            ├── ControlBar.tsx      # Toolbar with actions
            ├── DeviceListTable.tsx # Device CRUD table
            ├── HistoryTable.tsx    # Session history table
            └── workspace/
                ├── OverviewTab.tsx      # Device overview
                ├── ConfigurationTab.tsx # Upload + convert config
                ├── ConversionTab.tsx    # CLI preview + download
                ├── ObjectsTab.tsx       # Objects viewer (4 sub-tabs)
                └── PoliciesTab.tsx      # Policy rules table
```

---

## Docker Infrastructure

### Development (`docker-compose.yml`)

```mermaid
graph LR
    subgraph Host["Host Machine"]
        SRC_BE["./backend"] -.->|volume mount| BE
        SRC_FE["./frontend"] -.->|volume mount| FE
    end
    
    subgraph Containers
        DB["nspm_db<br/>postgres:15-alpine<br/>:5435 → :5432"]
        BE["nspm_backend<br/>FastAPI + Uvicorn<br/>:8000 → :8000"]
        FE["nspm_frontend<br/>Vite Dev Server<br/>:5173 → :5173"]
    end
    
    DB -->|healthcheck| BE
    BE --> FE
    DB --- VOL["postgres_data volume"]
```

| Service | Container | Port | Volume | Command |
|---------|-----------|------|--------|---------|
| `db` | `nspm_db` | `5435:5432` | `postgres_data` | PostgreSQL default |
| `backend` | `nspm_backend` | `8000:8000` | `./backend:/app` | `alembic upgrade head && uvicorn --reload` |
| `frontend` | `nspm_frontend` | `5173:5173` | `./frontend:/app` | `vite --host 0.0.0.0` |

### Production (`docker-compose.prod.yml`)

| Difference | Dev | Prod |
|-----------|-----|------|
| Frontend port | `:5173` | `:80` (Nginx) |
| Frontend Dockerfile | `Dockerfile.dev` | `Dockerfile` |
| API URL | `http://localhost:8000` | `/api` (reverse proxy) |
| Code volumes | Mounted | Not mounted |
| Backend port | Exposed `8000` | Internal only |

---

## Backend Architecture

### Database Layer

- **Engine:** `asyncpg` asynchronous PostgreSQL driver
- **ORM:** SQLAlchemy 2.0+ with `Mapped` type annotations
- **Session:** `async_sessionmaker` producing `AsyncSession` instances
- **Auto-create:** Tables created on startup via `Base.metadata.create_all`
- **Migrations:** Alembic for schema versioning

```python
# Connection string pattern
DATABASE_URL = "postgresql+asyncpg://nspm:nspm@db:5432/nspm"
```

### Data Models (ERD)

```mermaid
erDiagram
    Device {
        string id PK
        string name
        string vendor
        string ip_address
        string description
        string status
        datetime last_activity
        datetime created_at
    }

    Session {
        string id PK
        string source_vendor
        text source_config
        string device_id FK
        string filename
        text generated_config
        json security_profile_settings
        string status
        string target_vendor
        json converted_objects
        datetime created_at
    }

    NetworkObject {
        int id PK
        string session_id FK
        string name
        string type
        string value
        string nat_ip
        string description
    }

    ServiceObject {
        int id PK
        string session_id FK
        string name
        string protocol
        string port
    }

    NetworkGroup {
        int id PK
        string session_id FK
        string name
    }

    ServiceGroup {
        int id PK
        string session_id FK
        string name
    }

    NetworkGroupMember {
        int id PK
        int group_id FK
        int member_object_id FK
        int member_group_id FK
    }

    ServiceGroupMember {
        int id PK
        int group_id FK
        int member_object_id FK
        int member_group_id FK
    }

    SecurityPolicy {
        int id PK
        string session_id FK
        int rule_order
        string name
        json src_zones
        json dst_zones
        json src_addresses
        json dst_addresses
        json services
        string action
        bool av_enabled
        bool ips_enabled
        string url_filter_profile
        bool ssl_inspection
    }

    ConvertedSecurityPolicy {
        int id PK
        string session_id FK
        int rule_order
        string name
        json src_zones
        json dst_zones
        json src_addresses
        json dst_addresses
        json services
        string action
        bool av_enabled
        bool ips_enabled
        string url_filter_profile
        bool ssl_inspection
    }

    Device ||--o{ Session : "has"
    Session ||--o{ NetworkObject : "contains"
    Session ||--o{ ServiceObject : "contains"
    Session ||--o{ NetworkGroup : "contains"
    Session ||--o{ ServiceGroup : "contains"
    Session ||--o{ SecurityPolicy : "contains"
    Session ||--o{ ConvertedSecurityPolicy : "contains"
    NetworkGroup ||--o{ NetworkGroupMember : "has"
    ServiceGroup ||--o{ ServiceGroupMember : "has"
    NetworkGroupMember o|--|| NetworkObject : "references"
    ServiceGroupMember o|--|| ServiceObject : "references"
```

### API Endpoints

| Method | Endpoint | Router | Description |
|--------|----------|--------|-------------|
| `GET` | `/` | `main.py` | Health check |
| `POST` | `/upload` | `upload.py` | Upload & parse config file |
| `GET` | `/generate/{vendor}/{session_id}` | `generate.py` | Generate target CLI script |
| `GET` | `/generate/{vendor}/{session_id}/preview` | `generate.py` | Preview converted policies |
| `GET` | `/devices` | `devices.py` | List all devices |
| `POST` | `/devices` | `devices.py` | Create device |
| `DELETE` | `/devices/{device_id}` | `devices.py` | Delete device |
| `GET` | `/devices/{device_id}/latest-session` | `devices.py` | Get latest session for device |
| `GET` | `/session/{session_id}/details` | `session.py` | Session metadata |
| `GET` | `/session/{session_id}/objects` | `session.py` | Parsed objects with group members |
| `GET` | `/session/{session_id}/converted-objects` | `session.py` | Post-conversion objects |
| `GET` | `/history` | `history.py` | List all sessions |
| `POST` | `/history/delete` | `history.py` | Cascade-delete sessions |

### Parser Engine

```mermaid
classDiagram
    class BaseParser {
        <<abstract>>
        +session_id: str
        +db: AsyncSession
        +parse(config_text: str)*
        +parse_objects(config_text: str)*
        +parse_policies(config_text: str)*
    }
    
    class CheckpointParser {
        +parse(config_text)
        +parse_objects(config_text)
        +parse_policies(config_text)
    }
    
    class FortigateParser {
        +parse(config_text)
        +parse_objects(config_text)
        +parse_policies(config_text)
    }
    
    class CiscoASAParser {
        +parse(config_text)
        +parse_objects(config_text)
        +parse_policies(config_text)
    }
    
    class PaloAltoParser {
        +parse(config_text)
        +parse_objects(config_text)
        +parse_policies(config_text)
    }
    
    BaseParser <|-- CheckpointParser
    BaseParser <|-- FortigateParser
    BaseParser <|-- CiscoASAParser
    BaseParser <|-- PaloAltoParser
```

**Parse flow:**
1. User uploads config file via `/upload`
2. Router detects vendor and instantiates the correct parser
3. Parser calls `parse_objects()` → extracts addresses, services, groups + members
4. Parser calls `parse_policies()` → extracts security rules with references
5. All objects are persisted to PostgreSQL via async SQLAlchemy

### Generator Engine

The generator resolves group references using **recursive CTEs** and renders vendor-specific CLI scripts via **Jinja2 templates**.

```mermaid
flowchart LR
    A["build_context()"] --> B["Fetch SecurityPolicies"]
    B --> C["Resolve Address Groups<br/>(Recursive CTE)"]
    B --> D["Resolve Service Groups<br/>(Recursive CTE)"]
    C --> E["Flatten references"]
    D --> E
    E --> F{"Target Vendor?"}
    F -->|FortiGate| G["_post_process_fortigate()"]
    F -->|Others| H["Raw context"]
    G --> I["save_conversion_results()"]
    H --> I
    I --> J["Jinja2 template.render()"]
    J --> K["CLI Script Output"]
```

**Key functions:**
- `resolve_network_group_members(db, group_id)` — Recursive CTE to flatten nested network groups
- `resolve_service_group_members(db, group_id)` — Recursive CTE to flatten nested service groups
- `build_context(db, session_id, ...)` — Assembles the full rendering context
- `_post_process_fortigate(ctx)` — FortiGate-specific service mappings and name sanitization
- `save_conversion_results(db, session_id, rules)` — Persists to `converted_security_policies`
- `generate(db, vendor, session_id, ...)` — Main entry: context → DB save → template render

---

## Frontend Architecture

### Component Hierarchy

```mermaid
graph TD
    MAIN["main.tsx<br/>QueryClientProvider"] --> APP["App.tsx<br/>BrowserRouter"]
    APP --> LAYOUT["Layout.tsx<br/>Sidebar + Content"]
    
    LAYOUT --> DEVICES["Devices.tsx"]
    LAYOUT --> HISTORY["History.tsx"]
    LAYOUT --> WORKSPACE["DeviceWorkspace.tsx"]
    
    DEVICES --> DLT["DeviceListTable.tsx"]
    HISTORY --> HT["HistoryTable.tsx"]
    
    WORKSPACE --> STATUSBAR["StatusBar.tsx"]
    WORKSPACE --> OVERVIEW["OverviewTab.tsx"]
    WORKSPACE --> CONFIG["ConfigurationTab.tsx"]
    WORKSPACE --> CONVERT["ConversionTab.tsx"]
    WORKSPACE --> OBJECTS["ObjectsTab.tsx"]
    WORKSPACE --> POLICIES["PoliciesTab.tsx"]
    
    CONFIG --> UPLOAD["UploadPanel.tsx"]
    CONVERT --> CODEVIEWER["CodeViewer.tsx"]
    CONVERT --> CONTROLBAR["ControlBar.tsx"]
```

### Pages & Routing

| Route | Page | Description |
|-------|------|-------------|
| `/` | Redirect → `/devices` | Default landing |
| `/devices` | `Devices.tsx` | Device inventory + create form |
| `/history` | `History.tsx` | Session history + bulk delete |
| `/device/:deviceId` | `DeviceWorkspace.tsx` | Main workspace with 5 tabs |

### State Management

| Concern | Solution |
|---------|----------|
| Server state | TanStack React Query (`useQuery`, `useMutation`) |
| Local UI state | React `useState` hooks |
| URL state | React Router `useParams`, `useSearchParams` |
| Cache invalidation | `queryClient.invalidateQueries()` |

**React Query patterns used:**
```typescript
// Fetch with auto-caching
const { data: device } = useQuery<Device | null>({
    queryKey: ['device', deviceId],
    queryFn: () => fetch(`${API}/devices/${deviceId}`).then(r => r.json()),
});

// Mutate with cache invalidation
const uploadMutation = useMutation({
    mutationFn: ({ file, vendor }) => uploadConfig(file, vendor, deviceId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['session'] }),
});
```

### Type System

The frontend uses **strict TypeScript** with dedicated type definition files:

```
src/types/
├── api.ts           # 10 interfaces: Device, Session, PolicyRule, etc.
└── components.ts    # 12 prop interfaces: LayoutProps, StatusBarProps, etc.
```

**Key types:**
- `Device` — Firewall device record
- `Session` — Conversion session with status tracking
- `ConvertedObjects` — Address, service, group collections
- `PolicyRule` — Security policy with zones, addresses, services
- `SecurityProfileSettings` — UTM profile toggles
- `SecurityProfilesState` — UI state for profile toggles

---

## Data Flow

### Upload → Parse → Convert → Download

```mermaid
sequenceDiagram
    actor User
    participant FE as Frontend
    participant API as FastAPI
    participant Parser as Parser Engine
    participant DB as PostgreSQL
    participant Gen as Generator
    participant TPL as Jinja2 Template

    User->>FE: Upload config file
    FE->>API: POST /upload (multipart)
    API->>Parser: Detect vendor → instantiate parser
    Parser->>DB: Save NetworkObjects
    Parser->>DB: Save ServiceObjects
    Parser->>DB: Save Groups + Members
    Parser->>DB: Save SecurityPolicies
    API-->>FE: { session_id, status: "parsed" }

    User->>FE: Select target vendor → Convert
    FE->>API: GET /generate/{vendor}/{session_id}
    API->>Gen: build_context(session_id)
    Gen->>DB: Recursive CTE: resolve groups
    Gen->>DB: Fetch policies + flatten refs
    Gen->>Gen: post_process (vendor-specific)
    Gen->>DB: Save ConvertedSecurityPolicies
    Gen->>TPL: template.render(context)
    TPL-->>API: CLI script string
    API->>DB: Save generated_config
    API-->>FE: CLI script text

    User->>FE: View / Download CLI script
```

---

## Deployment

### Development
```bash
# Start all services
docker-compose up -d

# Access
# Frontend:  http://localhost:5173
# Backend:   http://localhost:8000
# API Docs:  http://localhost:8000/docs
# Database:  localhost:5435 (user: nspm, db: nspm)
```

### Production
```bash
# Build and start production
docker-compose -f docker-compose.prod.yml up -d --build

# Access
# Application: http://localhost (Nginx serves frontend + reverse proxy to API)
```

### Useful Commands
```bash
# Type-check frontend
docker-compose exec frontend npx tsc --noEmit

# Build frontend
docker-compose exec frontend npx vite build

# Run backend tests
docker-compose exec backend pytest

# Run database migrations
docker-compose exec backend alembic upgrade head

# View logs
docker-compose logs -f backend
docker-compose logs -f frontend
```
