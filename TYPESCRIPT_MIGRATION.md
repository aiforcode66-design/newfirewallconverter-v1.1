# Frontend TypeScript Migration Plan

## Context7 Documentation Philosophy

This migration follows **Context7** best practices for LLM-friendly code documentation:

### Principles

1. **Explicit Type Contracts**: All interfaces have JSDoc comments explaining:
   - Purpose: What the type represents
   - Source: Which backend model/endpoint it maps to
   - Property meanings: Clear descriptions for each field

2. **Function Documentation**: All functions document:
   - Purpose: What the operation does
   - Backend mapping: Which FastAPI endpoint/handler it calls
   - Parameters: Input types and meanings
   - Returns: Output type and structure

3. **AI Tool Comprehension**: Types serve as living documentation:
   - IDE autocomplete shows inline documentation
   - AI tools understand data relationships
   - Refactoring is safer with typed contracts

4. **Backend-Frontend Mapping**: Explicit links to backend:
   - Type comments reference backend Pydantic models
   - Function comments reference FastAPI endpoints
   - Query keys match REST resource patterns

### Documentation Template

```typescript
/**
 * TypeName - Human-readable description
 *
 * Extended explanation of purpose and usage.
 * References backend: backend/path/to/file.py:ClassName
 *
 * @property propName - Description with type constraints
 */
export interface TypeName {
  propName: string;
}

/**
 * functionName - Action verb description
 *
 * Detailed explanation of operation.
 * Backend: backend/app/routers/router.py:endpoint_name
 *
 * @param paramName - Parameter description
 * @returns Return type description
 */
export async function functionName(paramName: string): Promise<ReturnType> {
  // implementation
}
```

---

## Context

The FirewallConverter frontend is built with React 19 + Vite but uses JavaScript (.jsx files). Migrating to TypeScript will provide:

1. **Type Safety**: Catch errors at compile time instead of runtime
2. **Better IDE Support**: Autocomplete, inline documentation, refactoring tools
3. **Improved Developer Experience**: Clear interfaces for props, state, and API responses
4. **Better AI Tool Comprehension**: TypeScript helps AI tools understand code structure
5. **Easier Maintenance**: Self-documenting code through type definitions

### Current State Analysis

**Project Structure:**
```
frontend/
├── src/
│   ├── App.jsx                      # Main routing
│   ├── main.jsx                     # Entry point
│   ├── components/
│   │   ├── Layout.jsx               # App shell
│   │   ├── DeviceListTable.jsx      # Device CRUD
│   │   ├── HistoryTable.jsx         # Session history
│   │   ├── StatusBar.jsx            # Status indicator
│   │   ├── ControlBar.jsx           # Generation controls
│   │   ├── UploadPanel.jsx          # File upload
│   │   ├── CodeViewer.jsx           # Monaco editor wrapper
│   │   └── workspace/
│   │       ├── OverviewTab.jsx      # Session overview
│   │       ├── ConfigurationTab.jsx # Source config viewer
│   │       ├── ConversionTab.jsx    # Generated config viewer
│   │       ├── ObjectsTab.jsx       # Parsed objects viewer
│   │       └── PoliciesTab.jsx      # Policy rules viewer
│   ├── pages/
│   │   ├── Devices.jsx              # Device management page
│   │   ├── DeviceWorkspace.jsx      # Device workspace page
│   │   └── History.jsx              # History page
│   └── lib/
│       └── api.js                   # API calls with axios
```

**Existing Type Support:**
- `@types/react` and `@types/react-dom` already installed
- No `.d.ts` files or type definitions
- No PropTypes or JSDoc comments
- TanStack Query used for state management

**Docker Environment:**
- Development: `docker-compose.yml` with hot-reload enabled
- Frontend container uses `Dockerfile.dev` with Vite dev server
- Volume mount: `./frontend:/app` (changes reflect immediately)
- Container port: `5173:5173`
- Backend container: `8000:8000`
- Database: PostgreSQL on host port `5435` (container port `5432`)

**Important:** All commands run INSIDE the Docker container, NOT on localhost.

---

## Docker-Based Development Workflow

**Important:** This project uses Docker containers for development. All npm commands must run inside the Docker container, NOT on the host machine.

### Container Architecture

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│   nspm_frontend │────▶│  nspm_backend   │────▶│      nspm_db    │
│      :5173      │     │      :8000      │     │  5435:5432      │
│  (Vite Dev)     │     │   (FastAPI)     │     │  (PostgreSQL)   │
└─────────────────┘     └─────────────────┘     └─────────────────┘
        ▲                       ▲
        │                       │
        └───────┬───────────────┘
                │
        ┌───────▼────────┐
        │ Host Machine   │
        │ (Windows)      │
        └────────────────┘
```

### Common Docker Commands for TypeScript Migration

```bash
# Start all containers
docker-compose up -d

# View frontend logs (for TypeScript errors)
docker-compose logs -f frontend

# Run npm commands inside container
docker-compose exec frontend npm run lint:types
docker-compose exec frontend npm run build
docker-compose exec frontend npm install <package>

# Access container shell directly
docker exec -it nspm_frontend sh

# Restart frontend after config changes
docker-compose restart frontend

# Rebuild frontend (after Dockerfile changes)
docker-compose up -d --build frontend

# Stop all containers
docker-compose down
```

### File Changes & Hot Reload

The frontend container uses volume mounting (`./frontend:/app`), so:
- ✅ File changes on your host are immediately visible in the container
- ✅ Vite's HMR works automatically
- ✅ No container restart needed for code changes
- ⚠️ Container restart needed for: `package.json`, `Dockerfile`, `tsconfig.json`, `vite.config.js`

### Troubleshooting

| Issue | Solution |
|-------|----------|
| TypeScript errors not showing | Check `docker-compose logs frontend` |
| Changes not reflecting | Verify volume mount works; try `docker-compose restart frontend` |
| `npm install` not persisting | Check `/app/node_modules` volume is mounted |
| Can't access dev server | Ensure ports not in use; check firewall |

---

## Implementation Plan

### Phase 1: Foundation Setup (2-3 hours)

**1.1 Install TypeScript Dependencies (Inside Docker Container)**

```bash
# Option A: Exec into running container
docker exec -it nspm_frontend sh
npm install --save-dev typescript @typescript-eslint/parser @typescript-eslint/eslint-plugin typescript-eslint

# Option B: Run command via docker-compose
docker-compose exec frontend npm install --save-dev typescript @typescript-eslint/parser @typescript-eslint/eslint-plugin typescript-eslint

# Option C: Rebuild container (after Dockerfile changes)
docker-compose up --build frontend
```

**Note:** After installing dependencies, the `node_modules` volume will persist. No need to rebuild unless dependencies are added to `Dockerfile.dev`.

**1.2 Create `tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "lib": ["DOM", "DOM.Iterable", "ES6"],
    "allowJs": true,
    "skipLibCheck": true,
    "esModuleInterop": true,
    "allowSyntheticDefaultImports": true,
    "strict": true,
    "forceConsistentCasingInFileNames": true,
    "module": "ESNext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "noEmit": true,
    "jsx": "react-jsx",
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noFallthroughCasesInSwitch": true
  },
  "include": ["src"],
  "exclude": ["node_modules", "dist"]
}
```

**1.3 Update `vite.config.js`**

Add path aliases for cleaner imports:
```javascript
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': './src',
    },
  },
  // existing config...
})
```

**1.4 Update `package.json` Scripts**

```json
{
  "scripts": {
    "dev": "vite --host 0.0.0.0",
    "build": "tsc && vite build",
    "lint": "eslint .",
    "lint:types": "tsc --noEmit",
    "preview": "vite preview"
  }
}
```

**1.5 Restart Docker Container**

After completing 1.1-1.4, restart the frontend container to pick up changes:

```bash
docker-compose restart frontend
# OR
docker-compose up -d --build frontend
```

---

### Phase 2: Core Type Definitions (3-4 hours)

**2.1 Create `src/types/api.ts`**

Context7: Type definitions for API contracts between frontend and FastAPI backend.
These types mirror the Pydantic models in backend/app/models.py and API response schemas.

```typescript
// Context7: API Response Types
// Purpose: Type-safe contracts for firewall device and session data
// Source: Matches backend Pydantic models (Device, Session, SecurityProfileSettings)

/**
 * Device - Firewall device inventory record
 *
 * Represents a managed firewall device in the system.
 * Matches backend model: backend/app/models.py:Device
 *
 * @property id - UUID unique identifier
 * @property name - Device hostname or display name
 * @property vendor - Firewall platform (cisco_asa, fortigate, palo_alto, checkpoint)
 * @property ip_address - Management IP address (optional)
 * @property description - Device description notes (optional)
 * @property status - Device state: Active, Warning, Inactive
 * @property last_activity - ISO timestamp of last conversion (optional)
 * @property created_at - ISO timestamp of device creation
 */
export interface Device {
  id: string;
  name: string;
  vendor: 'cisco_asa' | 'fortigate' | 'palo_alto' | 'checkpoint';
  ip_address?: string;
  description?: string;
  status: 'Active' | 'Warning' | 'Inactive';
  last_activity?: string;
  created_at: string;
}

/**
 * Session - Firewall conversion session record
 *
 * Represents a complete parsing and conversion workflow.
 * Matches backend model: backend/app/models.py:Session
 *
 * @property id - UUID session identifier
 * @property device_id - Parent device UUID (optional for standalone sessions)
 * @property source_vendor - Original config vendor
 * @property target_vendor - Target conversion vendor (optional until generated)
 * @property source_config - Raw uploaded configuration text
 * @property generated_config - Generated target config (optional)
 * @property filename - Original uploaded filename
 * @property created_at - ISO timestamp of session creation
 * @property status - Session state: 'parsed' (objects extracted) or 'converted' (policy generated)
 * @property security_profile_settings - UTM profile configuration (optional)
 * @property converted_objects - Parsed objects/groups after vendor transforms (optional)
 */
export interface Session {
  id: string;
  device_id?: string;
  source_vendor: string;
  target_vendor?: string;
  source_config: string;
  generated_config?: string;
  filename: string;
  created_at: string;
  status?: 'parsed' | 'converted';
  security_profile_settings?: SecurityProfileSettings;
  converted_objects?: ConvertedObjects;
}

/**
 * SecurityProfileSettings - UTM/Security profile configuration
 *
 * Controls which security profiles are enabled in generated policies.
 * Maps to query parameters in POST /generate endpoint.
 *
 * @property security_profiles - Master switch for all UTM features
 * @property enable_av - Enable antivirus profile
 * @property enable_ips - Enable IPS/IDS profile
 * @property enable_url - Enable URL filtering profile
 * @property enable_ssl - Enable SSL inspection profile
 */
export interface SecurityProfileSettings {
  security_profiles: boolean;
  enable_av?: boolean;
  enable_ips?: boolean;
  enable_url?: boolean;
  enable_ssl?: boolean;
}

/**
 * ConvertedObjects - Post-processed objects after vendor transformation
 *
 * Contains flattened object groups with all members resolved.
 * Returned by GET /session/{id}/converted-objects endpoint.
 *
 * Context7: The backend applies vendor-specific transformations before
 * returning these objects (e.g., FortiGate address format conversion).
 *
 * @property network_objects - Flattened list of all network objects with members
 * @property service_objects - Flattened list of all service objects with members
 * @property network_groups - Flattened list of all network groups with members
 * @property service_groups - Flattened list of all service groups with members
 */
export interface ConvertedObjects {
  network_objects?: NetworkObject[];
  service_objects?: ServiceObject[];
  network_groups?: NetworkGroup[];
  service_groups?: ServiceGroup[];
}

/**
 * NetworkObject - Network address object
 *
 * Represents a single network entity (host, subnet, range, or FQDN).
 *
 * @property name - Object name/identifier
 * @property type - Object category: host (single IP), network (subnet), range (IP range), fqdn (domain)
 * @property value - IP address, CIDR, IP range, or domain name
 */
export interface NetworkObject {
  name: string;
  type: 'host' | 'network' | 'range' | 'fqdn';
  value: string;
}

/**
 * ServiceObject - Network service object
 *
 * Represents a protocol/port combination.
 *
 * @property name - Service name/identifier
 * @property protocol - Layer 4 protocol: tcp, udp, icmp, etc.
 * @property port - Port number or range (e.g., "80", "443", "1000-2000")
 */
export interface ServiceObject {
  name: string;
  protocol: string;
  port: string;
}

/**
 * NetworkGroup - Group of network objects
 *
 * Represents a nested or flat group of network objects.
 * Members are resolved server-side via recursive CTE.
 *
 * @property name - Group name/identifier
 * @property members - Array of member object names (flattened, no nested groups)
 */
export interface NetworkGroup {
  name: string;
  members?: string[];
}

/**
 * ServiceGroup - Group of service objects
 *
 * Represents a nested or flat group of service objects.
 * Members are resolved server-side via recursive CTE.
 *
 * @property name - Group name/identifier
 * @property members - Array of member service names (flattened, no nested groups)
 */
export interface ServiceGroup {
  name: string;
  members?: string[];
}

/**
 * PolicyRule - Security policy/firewall rule
 *
 * Represents a single converted firewall rule.
 * Returned by GET /generate/{vendor}/{id}/preview endpoint.
 *
 * @property rule_order - Original rule number from source config
 * @property name - Rule name/comment
 * @property action - Rule action: allow, deny, accept
 * @property src_addresses - Source address references (objects, groups, any, raw IPs)
 * @property dst_addresses - Destination address references
 * @property services - Service references (objects, groups, any, raw ports)
 * @property av_enabled - Antivirus enabled flag (FortiGate UTM)
 * @property ips_enabled - IPS enabled flag (FortiGate UTM)
 * @property ssl_inspection - SSL inspection enabled flag
 */
export interface PolicyRule {
  rule_order: number;
  name: string;
  action: 'allow' | 'deny' | 'accept';
  src_addresses?: Reference[];
  dst_addresses?: Reference[];
  services?: Reference[];
  av_enabled?: boolean;
  ips_enabled?: boolean;
  ssl_inspection?: boolean;
}

/**
 * Reference - Object reference in policy rules
 *
 * Represents how objects are referenced in converted policies.
 *
 * @property name - Display name of the referenced object
 * @property type - Reference category: 'any' (wildcard), 'object' (single), 'group' (multiple), 'raw' (inline value)
 * @property id - Database UUID of referenced object (optional)
 * @property value - Raw value for 'raw' type references (optional)
 */
export interface Reference {
  name: string;
  type: 'any' | 'object' | 'group' | 'raw';
  id?: string;
  value?: string;
}

// Context7: API Request/Response Types
// Purpose: Type-safe API call contracts
// Matches backend FastAPI endpoint schemas

/**
 * UploadResponse - Response from POST /upload endpoint
 *
 * Returned after successful config file upload and parsing.
 *
 * @property session_id - UUID of created session
 * @property message - Success message (optional)
 * @property error - Error message if upload failed (optional)
 * @property filename - Processed filename (optional)
 */
export interface UploadResponse {
  session_id: string;
  message?: string;
  error?: string;
  filename?: string;
}

/**
 * GenerateParams - Parameters for policy generation
 *
 * Used when calling POST /generate endpoint.
 *
 * @property sessionId - Target session UUID
 * @property targetVendor - Destination vendor (cisco_asa, fortigate, palo_alto, checkpoint)
 * @property applyProfiles - Security profile settings (boolean for legacy, object for full control)
 */
export interface GenerateParams {
  sessionId: string;
  targetVendor: string;
  applyProfiles?: SecurityProfileSettings | boolean;
}
```

**2.2 Create `src/types/components.ts`**

Context7: React component prop interfaces.
Enables type-safe component composition and IDE autocomplete.

```typescript
import { ReactNode } from 'react';

// Context7: Base Component Props
// Purpose: Shared props for all UI components

/**
 * BaseProps - Common props for all components
 *
 * Provides consistent className and children props across component library.
 *
 * @property className - Tailwind CSS class names for styling override
 * @property children - React node(s) to render as children
 */
export interface BaseProps {
  className?: string;
  children?: ReactNode;
}

// Context7: Component-Specific Props
// Purpose: Type-safe contracts for each component's input interface

/**
 * LayoutProps - Props for Layout component
 *
 * Layout is the app shell containing navigation and routing.
 *
 * @property children - Route content to render within layout
 */
export interface LayoutProps extends BaseProps {
  children: ReactNode;
}

/**
 * DeviceListTableProps - Props for DeviceListTable component
 *
 * Displays device inventory with CRUD operations.
 *
 * @property devices - Array of device records to display
 * @property onLoadDevice - Callback when user clicks device row (navigate to workspace)
 * @property onNewDevice - Callback when user clicks "New Device" button
 * @property onDeleteDevice - Callback when user deletes a device
 */
export interface DeviceListTableProps {
  devices: Device[];
  onLoadDevice: (deviceId: string) => void;
  onNewDevice: () => void;
  onDeleteDevice: (deviceId: string) => void;
}

/**
 * HistoryTableProps - Props for HistoryTable component
 *
 * Displays session conversion history.
 *
 * @property sessions - Array of session records to display
 * @property onLoadSession - Callback when user clicks session row (load into workspace)
 * @property onDeleteSessions - Callback when user deletes selected sessions (batch delete)
 */
export interface HistoryTableProps {
  sessions: Session[];
  onLoadSession: (sessionId: string) => void;
  onDeleteSessions: (sessionIds: string[]) => void;
}

/**
 * StatusBarProps - Props for StatusBar component
 *
 * Displays current operation status (idle, loading, success, error).
 *
 * @property status - Status object containing type and message
 */
export interface StatusBarProps {
  status: Status;
}

/**
 * Status - Status state for operations
 *
 * Represents the current state of async operations.
 *
 * @property type - Status category determining icon and color
 * @property message - Human-readable status description
 */
export interface Status {
  type: 'idle' | 'loading' | 'success' | 'error';
  message: string;
}

/**
 * ControlBarProps - Props for ControlBar component
 *
 * Contains policy generation controls and security profile toggles.
 *
 * @property sourceVendor - Detected source vendor (display only)
 * @property targetVendor - Selected target vendor for conversion
 * @property onTargetChange - Callback when target vendor selection changes
 * @property onGenerate - Callback when user clicks "Generate" button
 * @property onDownload - Callback when user clicks "Download" button
 * @property generating - True while generation is in progress (show spinner)
 * @property hasOutput - True when generated config exists (enable download)
 * @property securityProfiles - Current security profile settings
 * @property onSecurityProfileChange - Callback when security profile toggles change
 * @property fileName - Source config filename (display)
 * @property onReset - Callback when user clicks "Reset" button (clear workspace)
 */
export interface ControlBarProps {
  sourceVendor: string;
  targetVendor: string;
  onTargetChange: (vendor: string) => void;
  onGenerate: () => void;
  onDownload: () => void;
  generating: boolean;
  hasOutput: boolean;
  securityProfiles: SecurityProfileSettings;
  onSecurityProfileChange: (profiles: SecurityProfileSettings) => void;
  fileName: string;
  onReset: () => void;
}

/**
 * UploadPanelProps - Props for UploadPanel component
 *
 * File upload interface for config files.
 *
 * @property onUpload - Callback when user uploads file (returns Promise for async handling)
 */
export interface UploadPanelProps {
  onUpload: (file: File, vendor: string) => Promise<UploadResponse>;
}

/**
 * CodeViewerProps - Props for CodeViewer component
 *
 * Monaco editor wrapper for config display/editing.
 *
 * @property value - Editor content (config text)
 * @property language - Monaco language ID (e.g., 'python', 'javascript', 'plaintext')
 * @property readOnly - True for view-only mode, false for editing
 * @property onChange - Callback when editor content changes
 */
export interface CodeViewerProps extends BaseProps {
  value: string;
  language?: string;
  readOnly?: boolean;
  onChange?: (value: string) => void;
}
```

---

### Phase 3: API Layer Migration (2-3 hours)

**3.1 Migrate `src/lib/api.js` to `src/lib/api.ts`**

Context7: Type-safe API client using axios.
Mirrors all FastAPI backend endpoints with proper request/response types.

```typescript
// Context7: API Client
// Purpose: Type-safe HTTP client for FastAPI backend
// Base URL: http://localhost:8000 (via Docker network: backend:8000)

import axios from 'axios';
import type {
  Device, Session, UploadResponse, PolicyRule,
  ConvertedObjects, SecurityProfileSettings
} from '@/types/api';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

/**
 * uploadConfig - Upload and parse firewall configuration file
 *
 * POST /upload
 * Backend: backend/app/routers/upload.py:upload_config
 *
 * @param file - Configuration file (e.g., .conf, .txt)
 * @param vendor - Source vendor: cisco_asa, fortigate, palo_alto, checkpoint
 * @param deviceId - Optional device ID to associate session with device
 * @returns UploadResponse with session_id
 */
export async function uploadConfig(
  file: File,
  vendor: string,
  deviceId?: string
): Promise<UploadResponse> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('vendor', vendor);
  if (deviceId) {
    formData.append('device_id', deviceId);
  }

  const response = await api.post<UploadResponse>('/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
}

/**
 * generateConfig - Generate converted configuration
 *
 * GET /generate/{target_vendor}/{session_id}
 * Backend: backend/app/routers/generate.py:generate_config
 *
 * @param sessionId - Session UUID to convert
 * @param targetVendor - Destination vendor
 * @param applyProfiles - Security profile settings (boolean or object)
 * @returns Generated CLI configuration as string
 */
export async function generateConfig(
  sessionId: string,
  targetVendor: string,
  applyProfiles: SecurityProfileSettings | boolean = false
): Promise<string> {
  const params: Record<string, any> = {};

  if (typeof applyProfiles === 'object') {
    params.security_profiles = applyProfiles.security_profiles;
    if (applyProfiles.security_profiles) {
      params.enable_av = applyProfiles.enable_av;
      params.enable_ips = applyProfiles.enable_ips;
      params.enable_url = applyProfiles.enable_url;
      params.enable_ssl = applyProfiles.enable_ssl;
    }
  } else {
    params.security_profiles = applyProfiles;
  }

  const response = await api.get<string>(
    `/generate/${targetVendor}/${sessionId}`,
    { params }
  );
  return response.data;
}

/**
 * getDevices - List all devices
 *
 * GET /devices
 * Backend: backend/app/routers/devices.py:get_devices
 *
 * @returns Array of all Device records
 */
export async function getDevices(): Promise<Device[]> {
  const response = await api.get<Device[]>('/devices');
  return response.data;
}

/**
 * createDevice - Create new device record
 *
 * POST /devices
 * Backend: backend/app/routers/devices.py:create_device
 *
 * @param device - Device object with name, vendor, optional ip_address and description
 * @returns Created Device record
 */
export async function createDevice(device: {
  name: string;
  vendor: string;
  ip_address?: string;
  description?: string;
}): Promise<Device> {
  const response = await api.post<Device>('/devices', device);
  return response.data;
}

/**
 * deleteDevice - Delete device record
 *
 * DELETE /devices/{device_id}
 * Backend: backend/app/routers/devices.py:delete_device
 *
 * @param deviceId - Device UUID to delete
 */
export async function deleteDevice(deviceId: string): Promise<void> {
  await api.delete(`/devices/${deviceId}`);
}

/**
 * getDeviceLatestSession - Get most recent session for a device
 *
 * GET /devices/{device_id}/latest-session
 * Backend: backend/app/routers/devices.py:get_device_latest_session
 *
 * @param deviceId - Device UUID
 * @returns Session object or null if no sessions exist
 */
export async function getDeviceLatestSession(
  deviceId: string
): Promise<Session | null> {
  const response = await api.get<Session | null>(
    `/devices/${deviceId}/latest-session`
  );
  return response.data;
}

/**
 * getSessionDetails - Get session metadata
 *
 * GET /session/{session_id}/details
 * Backend: backend/app/routers/session.py:get_session_details
 *
 * @param sessionId - Session UUID
 * @returns Session object with metadata
 */
export async function getSessionDetails(sessionId: string): Promise<Session> {
  const response = await api.get<Session>(`/session/${sessionId}/details`);
  return response.data;
}

/**
 * getSessionObjects - Get session objects with group members
 *
 * GET /session/{session_id}/objects
 * Backend: backend/app/routers/session.py:get_session_objects
 *
 * Returns all objects and groups with nested member arrays.
 *
 * @param sessionId - Session UUID
 * @returns ConvertedObjects with members arrays
 */
export async function getSessionObjects(
  sessionId: string
): Promise<ConvertedObjects> {
  const response = await api.get<ConvertedObjects>(
    `/session/${sessionId}/objects`
  );
  return response.data;
}

/**
 * getConvertedObjects - Get post-processed converted objects
 *
 * GET /session/{session_id}/converted-objects
 * Backend: backend/app/routers/session.py:get_converted_objects
 *
 * Returns objects after vendor-specific transformations.
 *
 * @param sessionId - Session UUID
 * @returns ConvertedObjects with flattened structures
 */
export async function getConvertedObjects(
  sessionId: string
): Promise<ConvertedObjects> {
  const response = await api.get<ConvertedObjects>(
    `/session/${sessionId}/converted-objects`
  );
  return response.data;
}

/**
 * getPreview - Get policy preview for UI display
 *
 * GET /generate/{target_vendor}/{session_id}/preview
 * Backend: backend/app/routers/generate.py:get_preview
 *
 * Returns structured policy rules for UI rendering (not CLI output).
 *
 * @param sessionId - Session UUID
 * @param targetVendor - Destination vendor
 * @param applyProfiles - Security profile settings
 * @returns Array of PolicyRule objects
 */
export async function getPreview(
  sessionId: string,
  targetVendor: string,
  applyProfiles: SecurityProfileSettings | boolean = false
): Promise<PolicyRule[]> {
  const params: Record<string, any> = {};

  if (typeof applyProfiles === 'object') {
    params.security_profiles = applyProfiles.security_profiles;
    if (applyProfiles.security_profiles) {
      params.enable_av = applyProfiles.enable_av;
      params.enable_ips = applyProfiles.enable_ips;
      params.enable_url = applyProfiles.enable_url;
      params.enable_ssl = applyProfiles.enable_ssl;
    }
  } else {
    params.security_profiles = applyProfiles;
  }

  const response = await api.get<PolicyRule[]>(
    `/generate/${targetVendor}/${sessionId}/preview`,
    { params }
  );
  return response.data;
}

/**
 * getHistory - List all sessions
 *
 * GET /history
 * Backend: backend/app/routers/history.py:get_history
 *
 * @returns Array of all Session records
 */
export async function getHistory(): Promise<Session[]> {
  const response = await api.get<Session[]>('/history');
  return response.data;
}

/**
 * deleteSessions - Delete sessions with cascade
 *
 * DELETE /history
 * Backend: backend/app/routers/history.py:delete_sessions
 *
 * Cascades to: policies, group members, groups, objects, sessions.
 *
 * @param sessionIds - Array of session UUIDs to delete
 */
export async function deleteSessions(sessionIds: string[]): Promise<void> {
  await api.delete('/history', { data: { ids: sessionIds } });
}
```

**3.2 Create `src/lib/hooks.ts`**

Context7: Typed TanStack Query hooks for data fetching and mutations.
Provides caching, loading states, and automatic refetching.

```typescript
// Context7: TanStack Query Hooks
// Purpose: Type-safe data fetching with caching and loading states
// Source: https://tanstack.com/query/latest/docs/react/overview

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  uploadConfig, generateConfig, getDevices, createDevice, deleteDevice,
  getDeviceLatestSession, getSessionDetails, getSessionObjects,
  getConvertedObjects, getPreview, getHistory, deleteSessions
} from './api';
import type {
  Device, Session, UploadResponse, PolicyRule,
  ConvertedObjects, SecurityProfileSettings
} from '@/types/api';

// Context7: Query Keys Factory
// Purpose: Centralized query key management for cache invalidation

export const queryKeys = {
  devices: ['devices'] as const,
  device: (id: string) => ['devices', id] as const,
  deviceLatestSession: (id: string) => ['devices', id, 'latest-session'] as const,
  session: (id: string) => ['sessions', id] as const,
  sessionObjects: (id: string) => ['sessions', id, 'objects'] as const,
  convertedObjects: (id: string) => ['sessions', id, 'converted-objects'] as const,
  preview: (id: string, vendor: string) => ['sessions', id, 'preview', vendor] as const,
  history: ['history'] as const,
};

/**
 * useDevices - Fetch all devices
 *
 * Query hook for device inventory.
 * Auto-refetches on window focus.
 *
 * @returns UseQueryResult<Device[]>
 */
export function useDevices() {
  return useQuery({
    queryKey: queryKeys.devices,
    queryFn: getDevices,
    staleTime: 5000, // 5 seconds
  });
}

/**
 * useCreateDevice - Create new device mutation
 *
 * Invalidates devices cache on success.
 *
 * @returns UseMutationResult<Device, Error, {name, vendor, ip_address?, description?}>
 */
export function useCreateDevice() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createDevice,
    onSuccess: () => {
      // Refetch devices list
      queryClient.invalidateQueries({ queryKey: queryKeys.devices });
    },
  });
}

/**
 * useDeleteDevice - Delete device mutation
 *
 * Invalidates devices cache on success.
 *
 * @returns UseMutationResult<void, Error, string>
 */
export function useDeleteDevice() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteDevice,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.devices });
    },
  });
}

/**
 * useDeviceLatestSession - Fetch device's most recent session
 *
 * @param deviceId - Device UUID
 * @returns UseQueryResult<Session | null>
 */
export function useDeviceLatestSession(deviceId: string) {
  return useQuery({
    queryKey: queryKeys.deviceLatestSession(deviceId),
    queryFn: () => getDeviceLatestSession(deviceId),
    enabled: !!deviceId,
    staleTime: 10000, // 10 seconds
  });
}

/**
 * useSessionDetails - Fetch session metadata
 *
 * @param sessionId - Session UUID
 * @returns UseQueryResult<Session>
 */
export function useSessionDetails(sessionId: string) {
  return useQuery({
    queryKey: queryKeys.session(sessionId),
    queryFn: () => getSessionDetails(sessionId),
    enabled: !!sessionId,
    staleTime: 30000, // 30 seconds
  });
}

/**
 * useSessionObjects - Fetch session objects with members
 *
 * @param sessionId - Session UUID
 * @returns UseQueryResult<ConvertedObjects>
 */
export function useSessionObjects(sessionId: string) {
  return useQuery({
    queryKey: queryKeys.sessionObjects(sessionId),
    queryFn: () => getSessionObjects(sessionId),
    enabled: !!sessionId,
    staleTime: 60000, // 1 minute
  });
}

/**
 * useConvertedObjects - Fetch post-processed converted objects
 *
 * @param sessionId - Session UUID
 * @returns UseQueryResult<ConvertedObjects>
 */
export function useConvertedObjects(sessionId: string) {
  return useQuery({
    queryKey: queryKeys.convertedObjects(sessionId),
    queryFn: () => getConvertedObjects(sessionId),
    enabled: !!sessionId,
    staleTime: 60000, // 1 minute
  });
}

/**
 * usePreview - Fetch policy preview
 *
 * @param sessionId - Session UUID
 * @param targetVendor - Destination vendor
 * @param applyProfiles - Security profile settings
 * @returns UseQueryResult<PolicyRule[]>
 */
export function usePreview(
  sessionId: string,
  targetVendor: string,
  applyProfiles: SecurityProfileSettings | boolean = false
) {
  return useQuery({
    queryKey: queryKeys.preview(sessionId, targetVendor),
    queryFn: () => getPreview(sessionId, targetVendor, applyProfiles),
    enabled: !!sessionId && !!targetVendor,
    staleTime: 30000, // 30 seconds
  });
}

/**
 * useHistory - Fetch all sessions
 *
 * @returns UseQueryResult<Session[]>
 */
export function useHistory() {
  return useQuery({
    queryKey: queryKeys.history,
    queryFn: getHistory,
    staleTime: 10000, // 10 seconds
  });
}

/**
 * useDeleteSessions - Delete sessions mutation
 *
 * Invalidates history cache on success.
 *
 * @returns UseMutationResult<void, Error, string[]>
 */
export function useDeleteSessions() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteSessions,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.history });
    },
  });
}

/**
 * useUpload - Upload config mutation
 *
 * Invalidates history cache on success.
 *
 * @returns UseMutationResult<UploadResponse, Error, {file: File, vendor: string, deviceId?}>
 */
export function useUpload() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ file, vendor, deviceId }: {
      file: File;
      vendor: string;
      deviceId?: string;
    }) => uploadConfig(file, vendor, deviceId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.history });
    },
  });
}

/**
 * useGenerate - Generate config mutation
 *
 * @returns UseMutationResult<string, Error, {sessionId: string, targetVendor: string, applyProfiles?}>
 */
export function useGenerate() {
  return useMutation({
    mutationFn: ({
      sessionId,
      targetVendor,
      applyProfiles,
    }: {
      sessionId: string;
      targetVendor: string;
      applyProfiles?: SecurityProfileSettings | boolean;
    }) => generateConfig(sessionId, targetVendor, applyProfiles),
  });
}
```

---

### Phase 4: Component Migration (8-12 hours)

**Migration Order (Lowest Complexity First):**

| Priority | Component | Complexity |
|----------|-----------|------------|
| 1 | StatusBar | Low - stateless display |
| 2 | CodeViewer | Low - wrapper around Monaco |
| 3 | UploadPanel | Medium - file upload |
| 4 | ControlBar | Medium - multiple props |
| 5 | HistoryTable | Medium - list operations |
| 6 | DeviceListTable | Medium - list operations |
| 7 | Layout | Low - shell component |
| 8 | OverviewTab | Medium - data display |
| 9 | ConfigurationTab | Low - code viewer |
| 10 | ConversionTab | Low - code viewer |
| 11 | ObjectsTab | Medium - complex data |
| 12 | PoliciesTab | Medium - complex data |
| 13 | Devices | Medium - page component |
| 14 | DeviceWorkspace | High - complex page |
| 15 | History | Low - page component |
| 16 | App | Low - routing shell |

---

### Phase 5: Entry Points & Routing (1-2 hours)

**5.1 Migrate `main.jsx` → `main.tsx`**
**5.2 Migrate `App.jsx` → `App.tsx`**

---

### Phase 6: Utility Types & Helpers (1-2 hours)

**6.1 Create `src/utils/vendors.ts`**

Context7: Vendor type definitions and lookup table.
Matches backend parser implementations.

```typescript
// Context7: Vendor Type Definitions
// Purpose: Type-safe vendor identifiers matching backend parsers
// Source: backend/app/parsers/ directory (cisco_asa.py, fortigate.py, etc.)

/**
 * VendorType - Supported firewall vendor identifiers
 *
 * Matches parser class names in backend/app/parsers/.
 * Used for type-safe vendor selection throughout app.
 */
export type VendorType = 'cisco_asa' | 'fortigate' | 'palo_alto' | 'checkpoint';

/**
 * Vendor - Vendor display metadata
 *
 * Used for dropdown/select UI components.
 *
 * @property value - Internal vendor identifier (matches VendorType)
 * @property label - Human-readable vendor name
 * @property icon - Emoji icon for UI display
 */
export interface Vendor {
  value: VendorType;
  label: string;
  icon: string;
}

/**
 * VENDORS - Vendor lookup table
 *
 * Context7: Iterate this for vendor selection dropdowns.
 * Order matches typical workflow popularity.
 */
export const VENDORS: Vendor[] = [
  { value: 'cisco_asa', label: 'Cisco ASA', icon: '🔐' },
  { value: 'fortigate', label: 'FortiGate', icon: '🛡️' },
  { value: 'palo_alto', label: 'Palo Alto', icon: '🔥' },
  { value: 'checkpoint', label: 'Check Point', icon: '✅' },
];

/**
 * getVendorLabel - Get display label for vendor type
 *
 * @param vendor - Vendor type identifier
 * @returns Human-readable label or "Unknown" if not found
 */
export function getVendorLabel(vendor: string): string {
  return VENDORS.find(v => v.value === vendor)?.label || 'Unknown';
}

/**
 * getVendorIcon - Get icon for vendor type
 *
 * @param vendor - Vendor type identifier
 * @returns Icon emoji or "❓" if not found
 */
export function getVendorIcon(vendor: string): string {
  return VENDORS.find(v => v.value === vendor)?.icon || '❓';
}
```

**6.2 Create `src/utils/formatters.ts`**

Context7: Display formatting utilities for dates, file sizes, and strings.

```typescript
// Context7: Display Formatting Utilities
// Purpose: Consistent data display formatting across components

/**
 * formatDate - Format ISO timestamp for display
 *
 * Converts ISO 8601 timestamps to locale-specific display format.
 *
 * @param isoString - ISO 8601 timestamp (e.g., "2024-01-15T10:30:00")
 * @param locale - Locale for formatting (default: browser locale)
 * @returns Formatted date string (e.g., "1/15/2024, 10:30:00 AM")
 *
 * @example
 * formatDate("2024-01-15T10:30:00") // "1/15/2024, 10:30:00 AM"
 */
export function formatDate(isoString: string, locale?: string): string {
  if (!isoString) return '';
  return new Date(isoString).toLocaleString(locale || undefined, {
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * formatRelativeTime - Format timestamp as relative time
 *
 * Returns human-readable relative time (e.g., "5 minutes ago").
 *
 * @param isoString - ISO 8601 timestamp
 * @returns Relative time string
 *
 * @example
 * formatRelativeTime("2024-01-15T10:30:00") // "5 minutes ago"
 */
export function formatRelativeTime(isoString: string): string {
  if (!isoString) return '';
  const date = new Date(isoString);
  const now = new Date();
  const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);

  const intervals = [
    { label: 'year', seconds: 31536000 },
    { label: 'month', seconds: 2592000 },
    { label: 'day', seconds: 86400 },
    { label: 'hour', seconds: 3600 },
    { label: 'minute', seconds: 60 },
  ];

  for (const { label, seconds: intervalSeconds } of intervals) {
    const count = Math.floor(seconds / intervalSeconds);
    if (count >= 1) {
      return `${count} ${label}${count > 1 ? 's' : ''} ago`;
    }
  }
  return 'just now';
}

/**
 * truncate - Truncate string with ellipsis
 *
 * @param str - String to truncate
 * @param maxLength - Maximum length before truncation
 * @returns Truncated string with "..." if needed
 *
 * @example
 * truncate("Very long filename.conf", 15) // "Very long fil..."
 */
export function truncate(str: string, maxLength: number): string {
  if (!str || str.length <= maxLength) return str;
  return str.slice(0, maxLength - 3) + '...';
}

/**
 * formatBytes - Format byte count as human-readable size
 *
 * @param bytes - Number of bytes
 * @param decimals - Number of decimal places (default: 2)
 * @returns Formatted size string
 *
 * @example
 * formatBytes(1536) // "1.5 KB"
 */
export function formatBytes(bytes: number, decimals: number = 2): string {
  if (bytes === 0) return '0 Bytes';

  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];

  const i = Math.floor(Math.log(bytes) / Math.log(k));

  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}
```

---

### Phase 7: Docker Verification & Testing (2-3 hours)

**All commands run inside the Docker container:**

**7.1 Type Checking**:
```bash
docker-compose exec frontend npm run lint:types
```

**7.2 Build Verification** (Production build test):
```bash
docker-compose exec frontend npm run build
```

**7.3 Development Mode** (Already running via docker-compose):
```bash
# Check container is running
docker ps | grep nspm_frontend

# View live logs
docker-compose logs -f frontend

# Access logs for type errors
docker-compose logs frontend | grep -i "error"
```

**7.4 ESLint Verification**:
```bash
docker-compose exec frontend npm run lint
```

**7.5 Verify Hot Module Replacement (HMR)**:
- Make a small change to any `.tsx` file
- Browser should auto-refresh without container restart
- Changes reflect immediately due to volume mount

---

## Verification Checklist

After migration, verify (using Docker commands):

- [ ] All files renamed from `.jsx` to `.tsx`
- [ ] `tsconfig.json` configured correctly
- [ ] `docker-compose exec frontend npm run lint:types` passes with no errors
- [ ] `docker-compose exec frontend npm run build` completes successfully
- [ ] Frontend container starts without errors: `docker-compose up -d frontend`
- [ ] All API endpoints work correctly (via backend container)
- [ ] TanStack Query hooks are typed properly
- [ ] Components have proper prop interfaces
- [ ] No `any` types used (except where absolutely necessary)
- [ ] Hot Module Replacement (HMR) works (edit file → browser auto-refreshes)
- [ ] `docker-compose logs frontend` shows no TypeScript errors

---

## Estimated Timeline

| Phase | Duration | Dependencies |
|-------|----------|--------------|
| Phase 1: Foundation | 2-3 hours | None |
| Phase 2: Type Definitions | 3-4 hours | Phase 1 |
| Phase 3: API Layer | 2-3 hours | Phase 2 |
| Phase 4: Components | 8-12 hours | Phase 2, 3 |
| Phase 5: Entry Points | 1-2 hours | Phase 4 |
| Phase 6: Utilities | 1-2 hours | Phase 2 |
| Phase 7: Verification | 2-3 hours | All phases |
| **Total** | **19-29 hours** | |

---

## Key Files to Modify

| File Path | Action |
|-----------|--------|
| `frontend/tsconfig.json` | NEW - TypeScript config |
| `frontend/vite.config.js` | Update - Add path aliases |
| `frontend/package.json` | Update - Add dependencies and scripts |
| `frontend/eslint.config.js` | Update - Add TypeScript rules |
| `frontend/src/main.jsx` | Rename to `.tsx` |
| `frontend/src/App.jsx` | Rename to `.tsx`, add types |
| `frontend/src/lib/api.js` | Rename to `.ts`, add types |
| `frontend/src/components/*.jsx` | Rename to `.tsx`, add props interfaces |
| `frontend/src/pages/*.jsx` | Rename to `.tsx`, add types |
| `frontend/src/types/api.ts` | NEW - API type definitions |
| `frontend/src/types/components.ts` | NEW - Component prop types |
| `frontend/src/lib/hooks.ts` | NEW - Typed hooks |
| `frontend/src/utils/*.ts` | NEW - Utility functions with types |

---

## Benefits Achieved

After migration:

1. **Compile-Time Error Detection**: TypeScript catches type mismatches before runtime
2. **Enhanced IDE Support**: Autocomplete for props, state, and API responses
3. **Better Refactoring**: Safe rename operations across components
4. **Self-Documenting Code**: Types serve as living documentation
5. **Improved AI Tool Performance**: Better code comprehension for AI assistants
6. **Easier Onboarding**: New developers understand data structures quickly
