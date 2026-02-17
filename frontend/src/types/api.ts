// Context7: API Response Types
// Purpose: Type-safe contracts for firewall device and session data
// Source: Matches backend Pydantic models (Device, Session, SecurityProfileSettings)

/**
 * Device - Firewall device inventory record
 *
 * Represents a managed firewall device in the system.
 * Matches backend model: backend/app/models.py:Device
 */
export interface Device {
    id: string;
    name: string;
    vendor: string;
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
    status?: string;
    security_profile_settings?: SecurityProfileSettings;
    converted_objects?: ConvertedObjects;
}

/**
 * SecurityProfileSettings - UTM/Security profile configuration
 *
 * Controls which security profiles are enabled in generated policies.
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
 */
export interface ConvertedObjects {
    network_objects?: NetworkObject[];
    service_objects?: ServiceObject[];
    network_groups?: NetworkGroup[];
    service_groups?: ServiceGroup[];
    addresses?: NetworkObject[];
    services?: ServiceObject[];
    address_groups?: NetworkGroup[];
    service_groups_list?: ServiceGroup[];
    policies?: PolicyRule[];
    rules?: PolicyRule[];
}

/**
 * NetworkObject - Network address object
 */
export interface NetworkObject {
    name: string;
    type?: string;
    value?: string;
    [key: string]: unknown;
}

/**
 * ServiceObject - Network service object
 */
export interface ServiceObject {
    name: string;
    protocol?: string;
    port?: string;
    [key: string]: unknown;
}

/**
 * NetworkGroup - Group of network objects
 */
export interface NetworkGroup {
    name: string;
    members?: string[];
    [key: string]: unknown;
}

/**
 * ServiceGroup - Group of service objects
 */
export interface ServiceGroup {
    name: string;
    members?: string[];
    [key: string]: unknown;
}

/**
 * PolicyRule - Security policy/firewall rule
 */
export interface PolicyRule {
    id?: string | number;
    rule_order?: number;
    name?: string;
    action?: string;
    src_zones?: string[];
    dst_zones?: string[];
    src_addresses?: Reference[];
    dst_addresses?: Reference[];
    services?: Reference[];
    av_enabled?: boolean;
    ips_enabled?: boolean;
    ssl_inspection?: boolean;
    [key: string]: unknown;
}

/**
 * Reference - Object reference in policy rules
 */
export interface Reference {
    name: string;
    type?: string;
    id?: string;
    value?: string;
}

/**
 * UploadResponse - Response from POST /upload endpoint
 */
export interface UploadResponse {
    session_id: string;
    message?: string;
    error?: string;
    filename?: string;
}

/**
 * GenerateParams - Parameters for policy generation
 */
export interface GenerateParams {
    sessionId: string;
    targetVendor: string;
    applyProfiles?: SecurityProfileSettings | boolean;
}
