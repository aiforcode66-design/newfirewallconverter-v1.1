import React from 'react';
import { Server, Globe, Calendar, FileText, Hash, ArrowRightLeft, Shield } from 'lucide-react';
import type { OverviewTabProps, StatCardProps } from '@/types/components';
import type { ConvertedObjects } from '@/types/api';

const StatCard: React.FC<StatCardProps> = ({ icon: Icon, label, value, color }) => (
    <div style={{
        padding: '20px', borderRadius: '12px',
        background: 'rgba(15,23,42,0.5)',
        border: '1px solid rgba(148,163,184,0.08)',
        display: 'flex', alignItems: 'center', gap: '14px',
        transition: 'all 0.2s'
    }}>
        <div style={{
            width: '42px', height: '42px', borderRadius: '10px',
            background: `${color}15`,
            display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
        }}>
            <Icon size={20} color={color} />
        </div>
        <div>
            <div style={{ fontSize: '11px', fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                {label}
            </div>
            <div style={{ fontSize: '1.3rem', fontWeight: 700, color: '#e2e8f0', marginTop: '2px' }}>
                {value}
            </div>
        </div>
    </div>
);

const OverviewTab: React.FC<OverviewTabProps> = ({ device, sessionId, sourceCode, generatedCode, parsedObjects }) => {
    const objects = parsedObjects as ConvertedObjects | null;
    const ruleCount = objects?.policies?.length || 0;
    const objectCount = objects
        ? ((objects.network_objects as unknown[])?.length || 0) + ((objects.service_objects as unknown[])?.length || 0) + ((objects.network_groups as unknown[])?.length || 0)
        : 0;

    return (
        <div className="animate-fade-in" style={{ padding: '28px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
            {/* Device Info Card */}
            <div className="glass-card" style={{ padding: '28px' }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '20px' }}>
                    <div style={{
                        width: '56px', height: '56px', borderRadius: '14px',
                        background: 'linear-gradient(135deg, rgba(59,130,246,0.15), rgba(139,92,246,0.15))',
                        display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
                    }}>
                        <Server size={26} color="#3b82f6" />
                    </div>
                    <div style={{ flex: 1 }}>
                        <h2 style={{ fontSize: '1.4rem', fontWeight: 700, color: '#e2e8f0', letterSpacing: '-0.02em' }}>
                            {device?.name || 'Untitled Device'}
                        </h2>
                        <p style={{ fontSize: '0.85rem', color: '#64748b', marginTop: '4px' }}>
                            {device?.description || 'No description provided'}
                        </p>
                        <div style={{ display: 'flex', gap: '20px', marginTop: '16px', flexWrap: 'wrap' }}>
                            {[
                                { icon: Shield, label: 'Vendor', value: device?.vendor || '—' },
                                { icon: Globe, label: 'IP Address', value: device?.ip_address || '—' },
                                { icon: Calendar, label: 'Created', value: device?.created_at ? new Date(device.created_at).toLocaleDateString() : '—' },
                            ].map(({ icon: Icon, label, value }) => (
                                <div key={label} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <Icon size={14} color="#475569" />
                                    <span style={{ fontSize: '12px', color: '#475569' }}>{label}:</span>
                                    <span style={{ fontSize: '12px', fontWeight: 600, color: '#94a3b8' }}>{value}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>

            {/* Quick Stats */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px' }}>
                <StatCard icon={FileText} label="Source Lines" value={sourceCode ? sourceCode.split('\n').length : '—'} color="#3b82f6" />
                <StatCard icon={Hash} label="Objects Parsed" value={objectCount || '—'} color="#8b5cf6" />
                <StatCard icon={Shield} label="Rules Found" value={ruleCount || '—'} color="#f59e0b" />
                <StatCard icon={ArrowRightLeft} label="Output Lines" value={generatedCode ? generatedCode.split('\n').length : '—'} color="#10b981" />
            </div>

            {/* Getting Started */}
            {!sessionId && (
                <div className="glass-card" style={{ padding: '24px', textAlign: 'center' }}>
                    <p style={{ fontSize: '14px', color: '#94a3b8' }}>
                        Go to the <strong style={{ color: '#3b82f6' }}>Configuration</strong> tab to upload a firewall config file and begin.
                    </p>
                </div>
            )}
        </div>
    );
};

export default OverviewTab;
