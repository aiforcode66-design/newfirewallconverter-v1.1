import React, { useState, useRef, useCallback, useEffect } from 'react';
import { Upload, FileText, CheckCircle, ShieldCheck, Zap, X, ArrowRight, Check, ArrowRightLeft } from 'lucide-react';
import Editor from '@monaco-editor/react';
import type { ConfigurationTabProps, SecurityProfilesPanelProps } from '@/types/components';
import type { SecurityProfilesState } from '@/types/components';
import { VENDORS, VENDOR_LANG } from '@/utils/vendors';

interface VendorMapType {
    [key: string]: string;
}

const DEVICE_VENDOR_MAP: VendorMapType = {
    'palo alto': 'palo_alto', 'palo alto networks': 'palo_alto',
    'fortigate': 'fortigate', 'fortinet': 'fortigate', 'fortinet fortigate': 'fortigate',
    'cisco asa': 'cisco_asa', 'cisco': 'cisco_asa',
    'checkpoint': 'checkpoint', 'check point': 'checkpoint',
};

function resolveVendorCode(deviceVendor: string | undefined): string {
    if (!deviceVendor) return 'cisco_asa';
    const key = deviceVendor.toLowerCase().trim();
    return DEVICE_VENDOR_MAP[key] || VENDORS.find(v => v.value === key)?.value || 'cisco_asa';
}

interface ProfileOption {
    id: string;
    label: string;
    desc: string;
}

const PROFILE_OPTIONS: ProfileOption[] = [
    { id: 'av', label: 'Antivirus', desc: 'Malware scanning' },
    { id: 'ips', label: 'IPS Sensor', desc: 'Intrusion prevention' },
    { id: 'url', label: 'Web Filter', desc: 'URL filtering' },
    { id: 'ssl', label: 'SSL Inspect', desc: 'Deep packet inspect' },
];

interface UploadStage {
    label: string;
    target: number;
    speed: number;
}

const UPLOAD_STAGES: UploadStage[] = [
    { label: 'Uploading file...', target: 30, speed: 80 },
    { label: 'Parsing configuration...', target: 70, speed: 120 },
    { label: 'Building objects...', target: 90, speed: 200 },
];

/* ── Upload Progress Bar ── */
interface UploadProgressBarProps {
    uploading: boolean;
    completed: boolean;
}

const UploadProgressBar: React.FC<UploadProgressBarProps> = ({ uploading, completed }) => {
    const [progress, setProgress] = useState(0);
    const [stageIdx, setStageIdx] = useState(0);

    useEffect(() => {
        if (!uploading && !completed) { setProgress(0); setStageIdx(0); return; }
        if (completed) { setProgress(100); return; }

        const stage = UPLOAD_STAGES[stageIdx];
        if (!stage) return;

        const timer = setInterval(() => {
            setProgress(prev => {
                if (prev >= stage.target) {
                    clearInterval(timer);
                    if (stageIdx < UPLOAD_STAGES.length - 1) {
                        setTimeout(() => setStageIdx(s => s + 1), 300);
                    }
                    return stage.target;
                }
                return prev + 1;
            });
        }, stage.speed);

        return () => clearInterval(timer);
    }, [uploading, completed, stageIdx]);

    const stage = completed
        ? { label: 'Complete!' }
        : (UPLOAD_STAGES[stageIdx] || UPLOAD_STAGES[UPLOAD_STAGES.length - 1]);

    const barColor = completed
        ? '#10b981'
        : 'linear-gradient(90deg, #3b82f6, #8b5cf6)';

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '12px', fontWeight: 600, color: completed ? '#10b981' : '#94a3b8' }}>
                    {completed && <CheckCircle size={12} style={{ marginRight: 4, verticalAlign: 'middle' }} />}
                    {stage.label}
                </span>
                <span style={{ fontSize: '11px', fontWeight: 700, color: completed ? '#10b981' : '#64748b' }}>
                    {Math.round(progress)}%
                </span>
            </div>
            <div style={{
                height: '6px', borderRadius: '3px',
                background: 'rgba(148,163,184,0.08)',
                overflow: 'hidden', position: 'relative'
            }}>
                <div style={{
                    height: '100%', borderRadius: '3px',
                    background: barColor,
                    width: `${progress}%`,
                    transition: 'width 0.3s ease',
                    boxShadow: completed ? '0 0 12px rgba(16,185,129,0.4)' : '0 0 8px rgba(59,130,246,0.3)'
                }} />
            </div>
        </div>
    );
};

/* ── Security Profiles Panel ── */
const SecurityProfilesPanel: React.FC<SecurityProfilesPanelProps> = ({ securityProfiles, onSecurityProfileChange, compact = false }) => (
    <div style={{
        padding: compact ? '14px 16px' : '20px',
        borderRadius: '10px',
        background: 'rgba(15,23,42,0.5)',
        border: '1px solid rgba(148,163,184,0.08)',
        display: 'flex', flexDirection: 'column', gap: compact ? '10px' : '14px',
        height: '100%'
    }}>
        {/* Header + Toggle */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Zap size={14} color={securityProfiles.enabled ? '#f59e0b' : '#475569'} />
                <span style={{
                    fontSize: '12px', fontWeight: 700, textTransform: 'uppercase',
                    letterSpacing: '0.05em',
                    color: securityProfiles.enabled ? '#f59e0b' : '#475569'
                }}>
                    Security Profiles
                </span>
            </div>
            <div
                className={`toggle-track ${securityProfiles.enabled ? 'active' : ''}`}
                style={{ transform: 'scale(0.75)', cursor: 'pointer' }}
                onClick={() => onSecurityProfileChange({ ...securityProfiles, enabled: !securityProfiles.enabled })}
            >
                <div className="toggle-thumb" />
            </div>
        </div>

        {/* Options */}
        {securityProfiles.enabled && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                {PROFILE_OPTIONS.map(opt => (
                    <label key={opt.id} style={{
                        display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer',
                        padding: '6px 8px', borderRadius: '6px', transition: 'all 0.15s',
                        background: (securityProfiles as unknown as Record<string, boolean>)[opt.id] ? 'rgba(59,130,246,0.05)' : 'transparent'
                    }}>
                        <input
                            type="checkbox"
                            checked={(securityProfiles as unknown as Record<string, boolean>)[opt.id] || false}
                            onChange={(e) => onSecurityProfileChange({ ...securityProfiles, [opt.id]: e.target.checked })}
                            style={{ accentColor: '#3b82f6', width: '14px', height: '14px' }}
                        />
                        <div style={{ flex: 1, minWidth: 0 }}>
                            <span style={{ fontSize: '13px', fontWeight: 500, color: '#e2e8f0' }}>{opt.label}</span>
                            <span style={{ fontSize: '11px', color: '#475569', marginLeft: '6px' }}>{opt.desc}</span>
                        </div>
                    </label>
                ))}
            </div>
        )}

        {!securityProfiles.enabled && (
            <p style={{ fontSize: '11px', color: '#334155', lineHeight: 1.4 }}>
                Enable to include antivirus, IPS, web filter, and SSL inspection profiles in generated configs.
            </p>
        )}
    </div>
);

const ConfigurationTab: React.FC<ConfigurationTabProps> = ({
    sourceCode, sourceVendor, fileName, onUpload, uploading, sessionId, deviceVendor,
    securityProfiles, onSecurityProfileChange,
    targetVendor, onTargetChange, onNavigate
}) => {
    const [uploadCompleted, setUploadCompleted] = useState(false);
    const prevUploading = useRef(false);

    useEffect(() => {
        if (prevUploading.current && !uploading && sourceCode) {
            setUploadCompleted(true);
            const t = setTimeout(() => setUploadCompleted(false), 2000);
            return () => clearTimeout(t);
        }
        prevUploading.current = uploading;
    }, [uploading, sourceCode]);

    const resolvedVendor = resolveVendorCode(deviceVendor);
    const [dragOver, setDragOver] = useState(false);
    const [vendor, setVendor] = useState(sourceVendor || resolvedVendor);
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const hasDeviceVendor = !!deviceVendor;

    useEffect(() => {
        if (deviceVendor && !sourceVendor) {
            setVendor(resolveVendorCode(deviceVendor));
        }
    }, [deviceVendor, sourceVendor]);

    const handleDrop = useCallback((e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        setDragOver(false);
        const file = e.dataTransfer.files[0];
        if (file) setSelectedFile(file);
    }, []);

    const handleFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) setSelectedFile(file);
    }, []);

    const handleSubmit = () => {
        if (selectedFile && vendor) onUpload(selectedFile, vendor);
    };

    const vendorLabel = VENDORS.find(v => v.value === vendor)?.label || vendor;
    const activeProfileCount = securityProfiles.enabled
        ? PROFILE_OPTIONS.filter(o => (securityProfiles as unknown as Record<string, boolean>)[o.id]).length
        : 0;

    const showProgress = uploading || uploadCompleted;

    if (sourceCode && !showProgress) {
        return (
            <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
                {/* Compact settings bar */}
                <div style={{
                    padding: '10px 20px',
                    borderBottom: '1px solid rgba(148,163,184,0.1)',
                    background: 'rgba(148,163,184,0.03)',
                    display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap'
                }}>
                    {/* File info */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <div style={{
                            width: '24px', height: '24px', borderRadius: '6px',
                            background: 'rgba(16,185,129,0.1)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center'
                        }}>
                            <CheckCircle size={12} color="#10b981" />
                        </div>
                        <span style={{ fontSize: '13px', fontWeight: 600, color: '#e2e8f0' }}>{fileName}</span>
                        <span style={{ fontSize: '11px', color: '#475569' }}>{sourceCode.split('\n').length} lines</span>
                    </div>

                    <div style={{ width: '1px', height: '20px', background: 'rgba(148,163,184,0.1)' }} />

                    {/* Source → Target */}
                    <span className="badge badge-info">{sourceVendor?.replace('_', ' ')}</span>
                    <ArrowRight size={14} color="#475569" />
                    <select
                        className="select-styled"
                        style={{ padding: '5px 10px', paddingRight: '30px', fontSize: '12px' }}
                        value={targetVendor}
                        onChange={(e) => onTargetChange(e.target.value)}
                    >
                        {VENDORS.map(v => <option key={v.value} value={v.value}>{v.icon}  {v.label}</option>)}
                    </select>

                    {/* Security profiles summary */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Zap size={12} color={securityProfiles.enabled ? '#f59e0b' : '#475569'} />
                        <span style={{ fontSize: '12px', fontWeight: 600, color: securityProfiles.enabled ? '#f59e0b' : '#475569' }}>
                            {securityProfiles.enabled ? `${activeProfileCount} profiles active` : 'Profiles off'}
                        </span>
                        <div
                            className={`toggle-track ${securityProfiles.enabled ? 'active' : ''}`}
                            style={{ transform: 'scale(0.6)', cursor: 'pointer' }}
                            onClick={() => onSecurityProfileChange({ ...securityProfiles, enabled: !securityProfiles.enabled })}
                        >
                            <div className="toggle-thumb" />
                        </div>
                    </div>

                    <div style={{ flex: 1 }} />

                    {/* Replace file */}
                    <button className="btn-secondary" style={{ padding: '5px 12px', fontSize: '11px' }} onClick={() => inputRef.current?.click()}>
                        <Upload size={12} /> Replace
                    </button>
                    <input ref={inputRef} type="file" accept=".cfg,.conf,.txt,.log,.zip"
                        onChange={(e) => { const f = e.target.files?.[0]; if (f) onUpload(f, vendor); }}
                        style={{ display: 'none' }}
                    />
                </div>

                {/* Editor or Placeholder */}
                <div style={{ flex: 1, minHeight: 0 }}>
                    {fileName?.toLowerCase().endsWith('.zip') ? (
                        <div style={{
                            height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center'
                        }}>
                            <div className="animate-fade-in-up glass-card" style={{
                                maxWidth: '380px', width: '100%',
                                padding: '32px 24px', textAlign: 'center',
                                display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '20px',
                                background: 'rgba(30, 41, 59, 0.7)',
                                border: '1px solid rgba(148,163,184,0.1)'
                            }}>
                                <div className="animate-pulse-glow" style={{
                                    width: '64px', height: '64px', borderRadius: '50%',
                                    background: 'linear-gradient(135deg, #10b981, #059669)',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    marginTop: '-8px',
                                    boxShadow: '0 10px 30px -10px rgba(16,185,129,0.5)'
                                }}>
                                    <Check size={32} color="white" strokeWidth={3} />
                                </div>

                                <div>
                                    <h3 style={{ fontSize: '18px', fontWeight: 700, color: '#e2e8f0', marginBottom: '8px' }}>
                                        Parsing Complete!
                                    </h3>
                                    <p style={{ fontSize: '13px', color: '#94a3b8', lineHeight: 1.5 }}>
                                        <span style={{ fontWeight: 600, color: '#cbd5e1' }}>{fileName}</span> has been processed successfully.
                                    </p>
                                </div>

                                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', width: '100%', marginTop: '4px' }}>
                                    <button className="btn-primary" style={{ justifyContent: 'center' }} onClick={() => onNavigate('conversion')}>
                                        <ArrowRightLeft size={16} />
                                        <span style={{ position: 'relative', zIndex: 1 }}>Go to Conversion</span>
                                    </button>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <Editor
                            height="100%"
                            language={VENDOR_LANG[sourceVendor as keyof typeof VENDOR_LANG] || 'plaintext'}
                            value={sourceCode}
                            theme="vs-dark"
                            options={{
                                readOnly: true, minimap: { enabled: false }, fontSize: 13,
                                lineNumbers: 'on', scrollBeyondLastLine: false, wordWrap: 'on',
                                padding: { top: 12 }, renderLineHighlight: 'none',
                                fontFamily: "'Fira Code', monospace", fontLigatures: true,
                            }}
                        />
                    )}
                </div>
            </div>
        );
    }

    /* ── Upload form ── */
    return (
        <div className="animate-fade-in" style={{ padding: '28px', display: 'flex', flexDirection: 'column', gap: '20px', overflow: 'auto' }}>
            <div style={{
                display: 'grid',
                gridTemplateColumns: '1fr 300px',
                gap: '24px',
                alignItems: 'start',
                maxWidth: '1000px',
                width: '100%',
                margin: '0 auto'
            }}>
                {/* LEFT — Upload + Vendor */}
                <div style={{
                    padding: '24px', borderRadius: '12px',
                    background: 'rgba(15,23,42,0.5)',
                    border: '1px solid rgba(148,163,184,0.08)',
                    display: 'flex', flexDirection: 'column', gap: '20px'
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <Upload size={14} color="#3b82f6" />
                        <span style={{ fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#64748b' }}>
                            Configuration File
                        </span>
                    </div>

                    {/* Drop zone */}
                    <div
                        className={`drop-zone ${dragOver ? 'dragover' : ''}`}
                        style={{ padding: '20px', textAlign: 'center' }}
                        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                        onDragLeave={() => setDragOver(false)}
                        onDrop={handleDrop}
                        onClick={() => inputRef.current?.click()}
                    >
                        <input ref={inputRef} type="file" accept=".cfg,.conf,.txt,.log,.zip"
                            onChange={handleFileChange} style={{ display: 'none' }}
                        />
                        {selectedFile ? (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', justifyContent: 'center' }}>
                                <div style={{
                                    width: '36px', height: '36px', borderRadius: '8px',
                                    background: 'rgba(16,185,129,0.1)',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center'
                                }}>
                                    <FileText size={16} color="#10b981" />
                                </div>
                                <div style={{ textAlign: 'left' }}>
                                    <div style={{ fontWeight: 600, fontSize: '13px', color: '#e2e8f0' }}>{selectedFile.name}</div>
                                    <div style={{ color: '#64748b', fontSize: '11px' }}>{(selectedFile.size / 1024).toFixed(1)} KB</div>
                                </div>
                                <button
                                    onClick={(e) => { e.stopPropagation(); setSelectedFile(null); }}
                                    style={{ marginLeft: 'auto', background: 'transparent', border: 'none', cursor: 'pointer', color: '#475569', padding: '4px' }}
                                >
                                    <X size={14} />
                                </button>
                            </div>
                        ) : (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', justifyContent: 'center' }}>
                                <Upload size={18} color="#475569" />
                                <div style={{ textAlign: 'left' }}>
                                    <span style={{ fontSize: '13px', color: '#94a3b8' }}>
                                        Drop file or <span style={{ color: '#3b82f6', fontWeight: 600 }}>browse</span>
                                    </span>
                                    <span style={{ display: 'block', fontSize: '11px', color: '#334155', marginTop: '2px' }}>.cfg .conf .txt .log .zip</span>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Vendor */}
                    {hasDeviceVendor ? (
                        <div style={{
                            padding: '10px 14px', borderRadius: '8px',
                            background: 'rgba(59,130,246,0.05)', border: '1px solid rgba(59,130,246,0.08)',
                            display: 'flex', alignItems: 'center', gap: '8px'
                        }}>
                            <ShieldCheck size={14} color="#3b82f6" />
                            <span style={{ fontSize: '11px', fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Source:</span>
                            <span style={{ fontSize: '13px', fontWeight: 600, color: '#e2e8f0' }}>{vendorLabel}</span>
                            <span style={{ fontSize: '10px', color: '#334155' }}>from device</span>
                        </div>
                    ) : (
                        <div>
                            <label className="form-label">Source Vendor</label>
                            <select className="select-styled" style={{ width: '100%' }} value={vendor} onChange={(e) => setVendor(e.target.value)}>
                                {VENDORS.map(v => <option key={v.value} value={v.value}>{v.icon}  {v.label}</option>)}
                            </select>
                        </div>
                    )}

                    {/* Target Vendor */}
                    <div>
                        <label className="form-label">Target Vendor</label>
                        <select className="select-styled" style={{ width: '100%' }} value={targetVendor} onChange={(e) => onTargetChange(e.target.value)}>
                            {VENDORS.map(v => <option key={v.value} value={v.value}>{v.icon}  {v.label}</option>)}
                        </select>
                    </div>

                    {/* Upload button / Progress bar */}
                    {showProgress ? (
                        <UploadProgressBar uploading={uploading} completed={uploadCompleted} />
                    ) : (
                        <button className="btn-primary" style={{ width: '100%', justifyContent: 'center', padding: '12px' }}
                            onClick={handleSubmit} disabled={!selectedFile || uploading}>
                            <Upload size={16} style={{ position: 'relative', zIndex: 1 }} />
                            <span style={{ position: 'relative', zIndex: 1 }}>Upload & Parse</span>
                        </button>
                    )}
                </div>

                {/* RIGHT — Security Profiles */}
                <SecurityProfilesPanel
                    securityProfiles={securityProfiles}
                    onSecurityProfileChange={onSecurityProfileChange}
                />
            </div>
        </div>
    );
};

export default ConfigurationTab;
