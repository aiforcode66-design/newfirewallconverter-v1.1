// Context7: API Client
// Purpose: Type-safe HTTP client for FastAPI backend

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
 * POST /upload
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
 * GET /generate/{target_vendor}/{session_id}
 */
export async function generateConfig(
    sessionId: string,
    targetVendor: string,
    applyProfiles: SecurityProfileSettings | boolean | { enabled: boolean; av: boolean; ips: boolean; url: boolean; ssl: boolean } = false
): Promise<string> {
    const params: Record<string, unknown> = {};

    if (typeof applyProfiles === 'object') {
        // Handle both SecurityProfileSettings and UI-side profiles
        if ('security_profiles' in applyProfiles) {
            params.security_profiles = applyProfiles.security_profiles;
            if (applyProfiles.security_profiles) {
                params.enable_av = applyProfiles.enable_av;
                params.enable_ips = applyProfiles.enable_ips;
                params.enable_url = applyProfiles.enable_url;
                params.enable_ssl = applyProfiles.enable_ssl;
            }
        } else if ('enabled' in applyProfiles) {
            params.security_profiles = applyProfiles.enabled;
            if (applyProfiles.enabled) {
                params.enable_av = applyProfiles.av;
                params.enable_ips = applyProfiles.ips;
                params.enable_url = applyProfiles.url;
                params.enable_ssl = applyProfiles.ssl;
            }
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
 * GET /devices
 */
export async function getDevices(): Promise<Device[]> {
    const response = await api.get<Device[]>('/devices');
    return response.data;
}

/**
 * createDevice - Create new device record
 * POST /devices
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
 * DELETE /devices/{device_id}
 */
export async function deleteDevice(deviceId: string): Promise<void> {
    await api.delete(`/devices/${deviceId}`);
}

/**
 * getDeviceLatestSession - Get most recent session for a device
 * GET /devices/{device_id}/latest-session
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
 * GET /session/{session_id}/details
 */
export async function getSessionDetails(sessionId: string): Promise<Session> {
    const response = await api.get<Session>(`/session/${sessionId}/details`);
    return response.data;
}

/**
 * getSessionObjects - Get session objects with group members
 * GET /session/{session_id}/objects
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
 * GET /session/{session_id}/converted-objects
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
 * GET /generate/{target_vendor}/{session_id}/preview
 */
export async function getPreview(
    sessionId: string,
    targetVendor: string,
    applyProfiles: SecurityProfileSettings | boolean = false
): Promise<PolicyRule[]> {
    const params: Record<string, unknown> = {};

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
 * GET /history
 */
export async function getHistory(): Promise<Session[]> {
    const response = await api.get<Session[]>('/history');
    return response.data;
}

/**
 * deleteSessions - Delete sessions with cascade
 * DELETE /history (via POST /history/delete)
 */
export async function deleteSessions(sessionIds: string[]): Promise<void> {
    await api.post('/history/delete', { ids: sessionIds });
}
