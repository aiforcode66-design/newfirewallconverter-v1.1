import { useState } from 'react'
import { ArrowRight, Download, RotateCcw, Zap, Settings, ChevronDown } from 'lucide-react'
import type { ControlBarProps } from '@/types/components'
import { VENDORS, VENDOR_LABEL } from '@/utils/vendors'

export default function ControlBar({
    sourceVendor, targetVendor, onTargetChange,
    onGenerate, onDownload, generating, hasOutput,
    securityProfiles, onSecurityProfileChange, fileName, onReset
}: ControlBarProps) {
    const src = VENDOR_LABEL[sourceVendor] || { icon: '📄', label: sourceVendor }
    const [showPopover, setShowPopover] = useState(false)

    return (
        <div className="glass-card animate-fade-in" style={{
            padding: '12px 20px', display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap'
        }}>
            {/* Source info */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span style={{ fontSize: '20px', lineHeight: 1 }}>{src.icon}</span>
                <div>
                    <div style={{ fontSize: '10px', color: '#64748b', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Source</div>
                    <div style={{ fontSize: '14px', fontWeight: 600, color: '#e2e8f0' }}>{src.label}</div>
                </div>
            </div>

            <ArrowRight size={16} color="#475569" />

            {/* Target selector */}
            <div>
                <div style={{ fontSize: '10px', color: '#64748b', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '2px' }}>Target</div>
                <select
                    className="select-styled"
                    style={{ padding: '6px 10px', paddingRight: '32px', fontSize: '14px' }}
                    value={targetVendor}
                    onChange={(e) => onTargetChange(e.target.value)}
                >
                    {VENDORS.map(v => (
                        <option key={v.value} value={v.value}>{v.icon}  {v.label}</option>
                    ))}
                </select>
            </div>

            {/* Separator */}
            <div style={{ width: '1px', height: '36px', background: 'rgba(148,163,184,0.1)' }} />

            {/* Security Profiles Toggle */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', position: 'relative' }}>
                <div
                    onClick={() => onSecurityProfileChange({ ...securityProfiles, enabled: !securityProfiles.enabled })}
                    style={{
                        display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer',
                        padding: '6px 12px', borderRadius: '8px', userSelect: 'none',
                        border: securityProfiles.enabled ? '1px solid rgba(245,158,11,0.2)' : '1px solid transparent',
                        background: securityProfiles.enabled ? 'rgba(245,158,11,0.1)' : 'transparent',
                        transition: 'all 0.2s'
                    }}
                >
                    <Zap size={14} color={securityProfiles.enabled ? '#f59e0b' : '#64748b'} />
                    <span style={{ fontSize: '14px', fontWeight: 600, color: securityProfiles.enabled ? '#f59e0b' : '#64748b' }}>
                        Security Profiles
                    </span>
                    <div className={`toggle-track ${securityProfiles.enabled ? 'active' : ''}`} style={{ transform: 'scale(0.75)' }}>
                        <div className="toggle-thumb" />
                    </div>
                </div>

                {/* Settings Button */}
                {securityProfiles.enabled && (
                    <div style={{ position: 'relative' }}>
                        <button
                            onClick={(e) => { e.stopPropagation(); setShowPopover(!showPopover) }}
                            style={{
                                padding: '6px', background: showPopover ? 'rgba(148,163,184,0.1)' : 'transparent',
                                border: 'none', cursor: 'pointer', borderRadius: '6px',
                                color: showPopover ? '#e2e8f0' : '#64748b',
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                transition: 'all 0.2s'
                            }}
                        >
                            {showPopover ? <ChevronDown size={14} /> : <Settings size={14} />}
                        </button>

                        {showPopover && (
                            <>
                                <div style={{ position: 'fixed', inset: 0, zIndex: 40 }} onClick={() => setShowPopover(false)} />
                                <div className="animate-fade-in-up" style={{
                                    position: 'absolute', top: 'calc(100% + 8px)', left: '50%', transform: 'translateX(-50%)',
                                    zIndex: 50, minWidth: '240px'
                                }}>
                                    <div className="glass-card" style={{
                                        padding: '16px', borderColor: 'rgba(59,130,246,0.2)',
                                        boxShadow: '0 10px 40px -10px rgba(0,0,0,0.5)'
                                    }}>
                                        <div style={{
                                            fontSize: '10px', fontWeight: 700, color: '#64748b',
                                            textTransform: 'uppercase', letterSpacing: '0.06em',
                                            paddingBottom: '10px', marginBottom: '12px',
                                            borderBottom: '1px solid rgba(148,163,184,0.1)'
                                        }}>Active Components</div>
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                            {[
                                                { id: 'av' as const, label: 'Antivirus', desc: 'Scan files for malware' },
                                                { id: 'ips' as const, label: 'IPS Sensor', desc: 'Intrusion prevention' },
                                                { id: 'url' as const, label: 'Web Filter', desc: 'Block malicious URLs' },
                                                { id: 'ssl' as const, label: 'SSL Inspection', desc: 'Deep packet inspection' }
                                            ].map(opt => (
                                                <label key={opt.id} style={{
                                                    display: 'flex', alignItems: 'flex-start', gap: '10px', cursor: 'pointer',
                                                    padding: '8px', borderRadius: '8px', transition: 'all 0.2s',
                                                    background: securityProfiles[opt.id] ? 'rgba(59,130,246,0.06)' : 'transparent'
                                                }}>
                                                    <input
                                                        type="checkbox"
                                                        checked={securityProfiles[opt.id]}
                                                        onChange={(e) => onSecurityProfileChange({ ...securityProfiles, [opt.id]: e.target.checked })}
                                                        style={{ marginTop: '2px', accentColor: '#3b82f6' }}
                                                    />
                                                    <div>
                                                        <div style={{ fontSize: '14px', fontWeight: 500, color: '#e2e8f0' }}>{opt.label}</div>
                                                        <div style={{ fontSize: '11px', color: '#94a3b8' }}>{opt.desc}</div>
                                                    </div>
                                                </label>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            </>
                        )}
                    </div>
                )}
            </div>

            {/* Spacer */}
            <div style={{ flex: 1 }} />

            {/* File name */}
            <span style={{ fontSize: '12px', color: '#475569', fontFamily: 'var(--font-mono)' }}>{fileName}</span>

            {/* Actions */}
            <button className="btn-secondary" style={{ padding: '8px 14px', fontSize: '12px' }} onClick={onReset}>
                <RotateCcw size={13} /> New
            </button>
            <button className="btn-primary" style={{ padding: '8px 20px' }} onClick={onGenerate} disabled={generating}>
                {generating ? <><div className="spinner" style={{ width: 14, height: 14 }} /> Generating...</> : <>Convert</>}
            </button>
            {hasOutput && (
                <button className="btn-secondary" style={{ padding: '8px 14px', fontSize: '12px' }} onClick={onDownload}>
                    <Download size={13} /> Download
                </button>
            )}
        </div>
    )
}
