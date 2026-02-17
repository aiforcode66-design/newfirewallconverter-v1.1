import React, { useState, useCallback, useEffect } from 'react';
import { useParams, Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, LayoutDashboard, FileCode2, ArrowRightLeft, Layers, Shield } from 'lucide-react';

import OverviewTab from '../components/workspace/OverviewTab';
import ConfigurationTab from '../components/workspace/ConfigurationTab';
import ConversionTab from '../components/workspace/ConversionTab';
import ObjectsTab from '../components/workspace/ObjectsTab';
import PoliciesTab from '../components/workspace/PoliciesTab';
import StatusBar from '../components/StatusBar';
import type { Device, ConvertedObjects } from '@/types/api';
import type { SecurityProfilesState, Status } from '@/types/components';

const API = import.meta.env.VITE_API_URL || 'http://localhost:8000';

interface TabDef {
    id: string;
    label: string;
    icon: React.FC<{ size?: number }>;
}

const TABS: TabDef[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'configuration', label: 'Configuration', icon: FileCode2 },
    { id: 'conversion', label: 'Conversion', icon: ArrowRightLeft },
    { id: 'objects', label: 'Objects', icon: Layers },
    { id: 'policies', label: 'Policies', icon: Shield },
];

interface SessionDetails {
    id: string;
    source_vendor?: string;
    source_config?: string;
    generated_config?: string;
    filename?: string;
    target_vendor?: string;
    security_profile_settings?: {
        security_profiles?: boolean;
        enable_av?: boolean;
        enable_ips?: boolean;
        enable_url?: boolean;
        enable_ssl?: boolean;
    };
}

interface UploadData {
    session_id: string;
    error?: string;
}

const DeviceWorkspace: React.FC = () => {
    const queryClient = useQueryClient();
    const { deviceId } = useParams<{ deviceId: string }>();
    const [searchParams, setSearchParams] = useSearchParams();
    const urlSessionId = searchParams.get('sessionId');
    const [activeTab, setActiveTab] = useState('overview');
    const [sessionId, setSessionId] = useState<string | null>(urlSessionId);
    const [sourceVendor, setSourceVendor] = useState('');
    const [targetVendor, setTargetVendor] = useState('fortigate');
    const [sourceCode, setSourceCode] = useState('');
    const [generatedCode, setGeneratedCode] = useState('');
    const [fileName, setFileName] = useState('');
    const [securityProfiles, setSecurityProfiles] = useState<SecurityProfilesState>({
        enabled: false, av: true, ips: true, url: true, ssl: true
    });
    const [status, setStatus] = useState<Status>({ type: 'idle', message: 'Ready — Select a tab to begin' });

    // Fetch device info
    const { data: device } = useQuery<Device | null>({
        queryKey: ['device', deviceId],
        queryFn: async () => {
            if (!deviceId) return null;
            const res = await fetch(`${API}/devices/${deviceId}`);
            if (!res.ok) return { id: deviceId, name: `Device ${deviceId.slice(0, 8)}`, vendor: 'Unknown' } as Device;
            return res.json();
        },
        enabled: !!deviceId,
        retry: false
    });

    // Fetch Latest Session if no URL param
    const { data: latestSession } = useQuery<{ id: string } | null>({
        queryKey: ['device', deviceId, 'latest-session'],
        queryFn: async () => {
            if (!deviceId || urlSessionId) return null;
            const res = await fetch(`${API}/devices/${deviceId}/latest-session`);
            if (!res.ok) return null;
            return res.json();
        },
        enabled: !!deviceId && !urlSessionId,
    });

    // Apply latest session to URL when found
    useEffect(() => {
        if (latestSession?.id) {
            setSearchParams({ sessionId: latestSession.id });
        }
    }, [latestSession, setSearchParams]);

    // Fetch Session Details (Restore State)
    const { data: sessionDetails } = useQuery<SessionDetails | null>({
        queryKey: ['session', urlSessionId, 'details'],
        queryFn: async () => {
            if (!urlSessionId) return null;
            const res = await fetch(`${API}/session/${urlSessionId}/details`);
            if (!res.ok) return null;
            return res.json();
        },
        enabled: !!urlSessionId,
        retry: false
    });

    // Restore session state from fetched details
    useEffect(() => {
        if (sessionDetails) {
            setSessionId(sessionDetails.id);
            setSourceVendor(sessionDetails.source_vendor || '');
            setSourceCode(sessionDetails.source_config || '');
            setGeneratedCode(sessionDetails.generated_config || '');
            setFileName(sessionDetails.filename || '');
            if (sessionDetails.target_vendor) {
                setTargetVendor(sessionDetails.target_vendor);
            }
            if (sessionDetails.security_profile_settings) {
                setSecurityProfiles(prev => ({
                    ...prev,
                    enabled: sessionDetails.security_profile_settings!.security_profiles || false,
                    av: sessionDetails.security_profile_settings!.enable_av ?? true,
                    ips: sessionDetails.security_profile_settings!.enable_ips ?? true,
                    url: sessionDetails.security_profile_settings!.enable_url ?? true,
                    ssl: sessionDetails.security_profile_settings!.enable_ssl ?? true,
                }));
            }
            setStatus({ type: 'success', message: `Session ${sessionDetails.id.slice(0, 8)} restored` });
        }
    }, [sessionDetails]);

    // Fetch parsed objects
    const { data: sessionObjects } = useQuery<ConvertedObjects | null>({
        queryKey: ['session', sessionId, 'objects'],
        queryFn: async () => {
            if (!sessionId) return null;
            const res = await fetch(`${API}/session/${sessionId}/objects`);
            if (!res.ok) throw new Error('Failed to fetch objects');
            return res.json();
        },
        enabled: !!sessionId,
        retry: false
    });

    // Upload mutation
    const uploadMutation = useMutation<UploadData, Error, { file: File; vendor: string }>({
        mutationFn: async ({ file, vendor }) => {
            const form = new FormData();
            form.append('file', file);
            form.append('vendor', vendor);
            if (deviceId) form.append('device_id', deviceId);
            const res = await fetch(`${API}/upload`, { method: 'POST', body: form });
            const data = await res.json() as UploadData;
            if (data.error) throw new Error(data.error);
            return data;
        },
        onMutate: () => setStatus({ type: 'loading', message: 'Uploading and parsing configuration...' }),
        onSuccess: (data) => {
            setSessionId(data.session_id);
            setSearchParams({ sessionId: data.session_id });
            setStatus({ type: 'success', message: `Parsed successfully — Session ${data.session_id.slice(0, 8)}...` });

            if (deviceId) {
                queryClient.invalidateQueries({ queryKey: ['device', deviceId, 'latest-session'] });
            }
        },
        onError: (err) => setStatus({ type: 'error', message: `Upload failed: ${err.message}` })
    });

    // Generate mutation
    const generateMutation = useMutation<string, Error>({
        mutationFn: async () => {
            const params = new URLSearchParams();
            if (securityProfiles.enabled) {
                params.append('security_profiles', 'true');
                if (securityProfiles.av) params.append('enable_av', 'true');
                if (securityProfiles.ips) params.append('enable_ips', 'true');
                if (securityProfiles.url) params.append('enable_url', 'true');
                if (securityProfiles.ssl) params.append('enable_ssl', 'true');
            }
            const res = await fetch(`${API}/generate/${targetVendor}/${sessionId}?${params.toString()}`);
            if (!res.ok) {
                const err = await res.json();
                throw new Error(err.detail || 'Generation failed');
            }
            return res.text();
        },
        onMutate: () => setStatus({ type: 'loading', message: `Generating ${targetVendor} configuration...` }),
        onSuccess: (text) => {
            setGeneratedCode(text);
            setStatus({ type: 'success', message: `Generated ${targetVendor} config — ${text.split('\n').length} lines` });
        },
        onError: (err) => setStatus({ type: 'error', message: `Generate failed: ${err.message}` })
    });

    const handleUpload = useCallback(async (file: File, vendor: string) => {
        setSourceVendor(vendor);
        setFileName(file.name);
        const text = await file.text();
        setSourceCode(text);
        uploadMutation.mutate({ file, vendor });
    }, [uploadMutation]);

    const handleGenerate = useCallback(() => {
        generateMutation.mutate();
    }, [generateMutation]);

    const handleDownload = useCallback(() => {
        if (!generatedCode) return;
        const blob = new Blob([generatedCode], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `converted_${targetVendor}.cfg`;
        a.click();
        URL.revokeObjectURL(url);
    }, [generatedCode, targetVendor]);

    return (
        <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 86px)' }}>
            {/* Device Context Bar */}
            <div style={{
                padding: '12px 24px',
                borderBottom: '1px solid rgba(148,163,184,0.1)',
                background: 'rgba(15,23,42,0.5)',
                display: 'flex', alignItems: 'center', gap: '16px'
            }}>
                <Link to="/devices" style={{
                    display: 'flex', alignItems: 'center', gap: '6px',
                    fontSize: '13px', color: '#64748b', textDecoration: 'none',
                    padding: '6px 10px', borderRadius: '6px', transition: 'all 0.15s'
                }}
                    onMouseEnter={e => { e.currentTarget.style.color = '#e2e8f0'; e.currentTarget.style.background = 'rgba(148,163,184,0.08)'; }}
                    onMouseLeave={e => { e.currentTarget.style.color = '#64748b'; e.currentTarget.style.background = 'transparent'; }}
                >
                    <ArrowLeft size={14} /> Devices
                </Link>

                <div style={{ width: '1px', height: '24px', background: 'rgba(148,163,184,0.1)' }} />

                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1 }}>
                    <span style={{ fontSize: '15px', fontWeight: 700, color: '#e2e8f0' }}>
                        {device?.name || 'Loading...'}
                    </span>
                    {device?.vendor && (
                        <span className="badge badge-info">{device.vendor}</span>
                    )}
                    {device?.ip_address && (
                        <span style={{ fontSize: '12px', color: '#475569', fontFamily: 'var(--font-mono)' }}>
                            {device.ip_address}
                        </span>
                    )}
                </div>

                {sessionId && (
                    <span style={{
                        fontSize: '11px', color: '#475569', fontFamily: 'var(--font-mono)',
                        background: 'rgba(148,163,184,0.06)', padding: '3px 8px', borderRadius: '4px'
                    }}>
                        Session: {sessionId.slice(0, 8)}
                    </span>
                )}
            </div>

            {/* Tab Bar */}
            <div style={{
                padding: '0 24px',
                borderBottom: '1px solid rgba(148,163,184,0.1)',
                background: 'rgba(15,23,42,0.3)',
                display: 'flex', alignItems: 'stretch', gap: '2px'
            }}>
                {TABS.map(({ id, label, icon: Icon }) => (
                    <button
                        key={id}
                        onClick={() => setActiveTab(id)}
                        style={{
                            padding: '12px 18px',
                            display: 'flex', alignItems: 'center', gap: '8px',
                            fontSize: '13px', fontWeight: activeTab === id ? 600 : 500,
                            color: activeTab === id ? '#3b82f6' : '#64748b',
                            background: 'transparent',
                            border: 'none',
                            borderBottom: activeTab === id ? '2px solid #3b82f6' : '2px solid transparent',
                            cursor: 'pointer',
                            transition: 'all 0.15s',
                            marginBottom: '-1px'
                        }}
                        onMouseEnter={e => { if (activeTab !== id) { e.currentTarget.style.color = '#94a3b8'; e.currentTarget.style.background = 'rgba(148,163,184,0.04)'; } }}
                        onMouseLeave={e => { if (activeTab !== id) { e.currentTarget.style.color = '#64748b'; e.currentTarget.style.background = 'transparent'; } }}
                    >
                        <Icon size={15} />
                        {label}
                    </button>
                ))}
            </div>

            {/* Tab Content */}
            <div style={{ flex: 1, minHeight: 0, overflow: 'auto', display: 'flex', flexDirection: 'column' }}>
                {activeTab === 'overview' && (
                    <OverviewTab
                        device={device ?? undefined}
                        sessionId={sessionId}
                        sourceCode={sourceCode}
                        generatedCode={generatedCode}
                        parsedObjects={sessionObjects}
                    />
                )}
                {activeTab === 'configuration' && (
                    <ConfigurationTab
                        sourceCode={sourceCode}
                        sourceVendor={sourceVendor}
                        fileName={fileName}
                        onUpload={handleUpload}
                        uploading={uploadMutation.isPending}
                        sessionId={sessionId}
                        deviceVendor={device?.vendor}
                        securityProfiles={securityProfiles}
                        onSecurityProfileChange={setSecurityProfiles}
                        targetVendor={targetVendor}
                        onTargetChange={setTargetVendor}
                        onNavigate={setActiveTab}
                    />
                )}
                {activeTab === 'conversion' && (
                    <ConversionTab
                        sourceCode={sourceCode}
                        sourceVendor={sourceVendor}
                        generatedCode={generatedCode}
                        targetVendor={targetVendor}
                        onGenerate={handleGenerate}
                        onDownload={handleDownload}
                        generating={generateMutation.isPending}
                        sessionId={sessionId}
                    />
                )}
                {activeTab === 'objects' && (
                    <ObjectsTab
                        parsedObjects={sessionObjects}
                        sessionId={sessionId}
                        conversionFinished={!!generatedCode}
                        onNavigate={setActiveTab}
                    />
                )}
                {activeTab === 'policies' && (
                    <PoliciesTab
                        parsedObjects={sessionObjects}
                        sessionId={sessionId}
                        conversionFinished={!!generatedCode}
                        targetVendor={targetVendor}
                        onNavigate={setActiveTab}
                    />
                )}
            </div>

            {/* Status Bar */}
            <StatusBar status={status} />
        </div>
    );
};

export default DeviceWorkspace;
