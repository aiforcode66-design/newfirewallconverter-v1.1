import React, { useState, useMemo, useEffect } from 'react';
import { Search, Shield, ArrowRightLeft } from 'lucide-react';
import type { PoliciesTabProps } from '@/types/components';
import type { PolicyRule, ConvertedObjects } from '@/types/api';

const API = import.meta.env.VITE_API_URL || 'http://localhost:8000';

interface VerticalListProps {
    items: Array<string | { name: string;[key: string]: unknown }> | undefined;
}

const VerticalList: React.FC<VerticalListProps> = ({ items }) => {
    const [expanded, setExpanded] = useState(false);

    if (!items || items.length === 0) return <span style={{ color: '#64748b' }}>any</span>;

    const names = items.map(i => (typeof i === 'string' ? i : i.name));
    const visibleItems = expanded ? names : names.slice(0, 4);
    const hasMore = names.length > 4;

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', alignItems: 'flex-start' }}>
            {visibleItems.map((name, idx) => (
                <div key={idx} style={{
                    whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%'
                }}>
                    {name}
                </div>
            ))}
            {hasMore && (
                <button
                    onClick={(e) => { e.stopPropagation(); setExpanded(!expanded); }}
                    style={{
                        background: 'none', border: 'none', padding: 0,
                        color: '#3b82f6', fontSize: '10px', cursor: 'pointer',
                        marginTop: '2px', fontWeight: 500
                    }}
                >
                    {expanded ? 'Show less' : `+ ${names.length - 4} more`}
                </button>
            )}
        </div>
    );
};

const PoliciesTab: React.FC<PoliciesTabProps> = ({ parsedObjects, sessionId, conversionFinished, targetVendor, onNavigate }) => {
    const [search, setSearch] = useState('');
    const [previewPolicies, setPreviewPolicies] = useState<PolicyRule[] | null>(null);
    const [loadingPreview, setLoadingPreview] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (conversionFinished && sessionId && targetVendor) {
            const fetchPreview = async () => {
                setLoadingPreview(true);
                setError(null);
                try {
                    const res = await fetch(`${API}/generate/preview/${targetVendor}/${sessionId}`);
                    if (res.ok) {
                        const data = await res.json();
                        setPreviewPolicies(data.rules);
                    } else {
                        const errText = await res.text();
                        throw new Error(errText || 'Failed to fetch preview');
                    }
                } catch (e) {
                    console.error("Failed to fetch policy preview", e);
                    setError((e as Error).message);
                } finally {
                    setLoadingPreview(false);
                }
            };
            fetchPreview();
        }
    }, [conversionFinished, sessionId, targetVendor]);

    const policies: PolicyRule[] = conversionFinished
        ? (previewPolicies || [])
        : ((parsedObjects as ConvertedObjects | null)?.policies || []);

    const filteredPolicies = useMemo(() => {
        if (!search) return policies;
        const lower = search.toLowerCase();
        return policies.filter(p =>
            (p.name && p.name.toLowerCase().includes(lower)) ||
            (p.action && p.action.toLowerCase().includes(lower)) ||
            (p.src_zones && p.src_zones.some(z => z.toLowerCase().includes(lower))) ||
            (p.dst_zones && p.dst_zones.some(z => z.toLowerCase().includes(lower))) ||
            (p.src_addresses && p.src_addresses.some(a => (typeof a === 'string' ? a : a.name).toLowerCase().includes(lower))) ||
            (p.dst_addresses && p.dst_addresses.some(a => (typeof a === 'string' ? a : a.name).toLowerCase().includes(lower))) ||
            (p.services && p.services.some(s => (typeof s === 'string' ? s : s.name).toLowerCase().includes(lower)))
        );
    }, [policies, search]);

    const getActionColor = (action: string | undefined): { bg: string; text: string } => {
        const lower = (action || '').toLowerCase();
        if (['permit', 'accept', 'allow'].includes(lower)) return { bg: 'rgba(34,197,94,0.15)', text: '#4ade80' };
        if (['deny', 'block', 'drop', 'reject'].includes(lower)) return { bg: 'rgba(239,68,68,0.15)', text: '#f87171' };
        return { bg: 'rgba(148,163,184,0.15)', text: '#94a3b8' };
    };

    if (!conversionFinished) {
        return (
            <div className="animate-fade-in" style={{
                display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                height: '100%', gap: '16px'
            }}>
                <div style={{
                    width: '64px', height: '64px', borderRadius: '16px',
                    background: 'rgba(59,130,246,0.04)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center'
                }}>
                    <ArrowRightLeft size={28} style={{ opacity: 0.5, color: '#3b82f6' }} />
                </div>
                <div style={{ textAlign: 'center' }}>
                    <span style={{ fontSize: '15px', fontWeight: 600, display: 'block', color: '#e2e8f0' }}>Conversion Required</span>
                    <span style={{ fontSize: '13px', color: '#64748b', marginTop: '6px', display: 'block' }}>
                        Please run the conversion in the <strong>Conversion</strong> tab to view policies.
                    </span>
                    <button
                        onClick={() => onNavigate && onNavigate('conversion')}
                        style={{
                            marginTop: '16px',
                            padding: '8px 16px',
                            borderRadius: '6px',
                            background: '#3b82f6',
                            color: '#ffffff',
                            border: 'none',
                            fontSize: '13px',
                            fontWeight: 500,
                            cursor: 'pointer',
                            transition: 'background 0.15s'
                        }}
                        onMouseEnter={e => e.currentTarget.style.background = '#2563eb'}
                        onMouseLeave={e => e.currentTarget.style.background = '#3b82f6'}
                    >
                        Go to Conversion
                    </button>
                </div>
            </div>
        );
    }

    if (loadingPreview) {
        return (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: '#94a3b8', gap: '8px' }}>
                <div className="spinner" style={{ width: '16px', height: '16px', border: '2px solid rgba(59,130,246,0.3)', borderTopColor: '#3b82f6', borderRadius: '50%', animation: 'spin 1s linear infinite' }}></div>
                <span style={{ fontSize: '13px' }}>Loading converted policies...</span>
                <style>{`@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }`}</style>
            </div>
        );
    }

    if (error) {
        return (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', flexDirection: 'column', gap: '8px' }}>
                <span style={{ color: '#f87171', fontSize: '13px', fontWeight: 500 }}>Failed to load policies</span>
                <span style={{ color: '#64748b', fontSize: '12px' }}>{error}</span>
                <button onClick={() => window.location.reload()} style={{ marginTop: '8px', background: 'none', border: 'none', color: '#3b82f6', cursor: 'pointer', fontSize: '12px' }}>Retry</button>
            </div>
        );
    }

    return (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', padding: '16px' }}>
            {/* Header / Stats */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <div style={{
                        width: '36px', height: '36px', borderRadius: '8px',
                        background: 'rgba(59,130,246,0.1)', color: '#3b82f6',
                        display: 'flex', alignItems: 'center', justifyContent: 'center'
                    }}>
                        <Shield size={18} />
                    </div>
                    <div>
                        <div style={{ fontSize: '16px', fontWeight: 600, color: '#e2e8f0' }}>Security Policies</div>
                        <div style={{ fontSize: '12px', color: '#64748b' }}>
                            {policies.length} {policies.length === 1 ? 'rule' : 'rules'} found
                            {previewPolicies && <span style={{ marginLeft: '8px', color: '#3b82f6', background: 'rgba(59,130,246,0.1)', padding: '2px 6px', borderRadius: '4px' }}>Preview Mode</span>}
                        </div>
                    </div>
                </div>

                {/* Search */}
                <div style={{ position: 'relative', width: '280px' }}>
                    <Search size={14} style={{ position: 'absolute', left: '10px', top: '10px', color: '#64748b' }} />
                    <input
                        type="text"
                        placeholder="Search rules..."
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                        style={{
                            width: '100%', padding: '8px 10px 8px 32px',
                            background: 'rgba(15,23,42,0.3)', border: '1px solid rgba(148,163,184,0.1)',
                            borderRadius: '6px', fontSize: '13px', color: '#e2e8f0', outline: 'none'
                        }}
                    />
                </div>
            </div>

            {/* Table Header */}
            <div style={{
                display: 'grid',
                gridTemplateColumns: '50px 1.5fr 1fr 1.5fr 1fr 1.5fr 1fr 80px',
                gap: '12px',
                padding: '8px 14px', marginBottom: '4px',
                fontSize: '11px', fontWeight: 600, color: '#94a3b8', textTransform: 'uppercase',
                borderBottom: '1px solid rgba(148,163,184,0.1)'
            }}>
                <div>ID</div>
                <div>Name</div>
                <div>Source Zone</div>
                <div>Source</div>
                <div>Dest Zone</div>
                <div>Destination</div>
                <div>Service</div>
                <div>Action</div>
            </div>

            {/* Policy List */}
            <div style={{ flex: 1, overflow: 'auto', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                {filteredPolicies.map((policy, idx) => {
                    const actionStyle = getActionColor(policy.action);
                    return (
                        <div key={policy.id || idx} style={{
                            display: 'grid',
                            gridTemplateColumns: '50px 1.5fr 1fr 1.5fr 1fr 1.5fr 1fr 80px',
                            gap: '12px',
                            padding: '10px 14px', borderRadius: '8px',
                            border: '1px solid rgba(148,163,184,0.06)',
                            background: 'rgba(15,23,42,0.4)',
                            alignItems: 'start',
                            fontSize: '12px', color: '#cbd5e1',
                            transition: 'all 0.15s'
                        }}
                            onMouseEnter={e => e.currentTarget.style.background = 'rgba(59,130,246,0.04)'}
                            onMouseLeave={e => e.currentTarget.style.background = 'rgba(15,23,42,0.4)'}
                        >
                            <div style={{ fontFamily: 'var(--font-mono)', color: '#64748b', marginTop: '2px' }}>
                                {policy.id || idx + 1}
                            </div>
                            <div style={{ fontWeight: 600, color: '#e2e8f0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginTop: '2px' }}>
                                {policy.name || '-'}
                            </div>
                            <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginTop: '2px' }}>
                                <VerticalList items={policy.src_zones} />
                            </div>
                            <div style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', marginTop: '2px' }}>
                                <VerticalList items={policy.src_addresses as VerticalListProps['items']} />
                            </div>
                            <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginTop: '2px' }}>
                                <VerticalList items={policy.dst_zones} />
                            </div>
                            <div style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', marginTop: '2px' }}>
                                <VerticalList items={policy.dst_addresses as VerticalListProps['items']} />
                            </div>
                            <div style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', marginTop: '2px' }}>
                                <VerticalList items={policy.services as VerticalListProps['items']} />
                            </div>
                            <div>
                                <span style={{
                                    padding: '2px 8px', borderRadius: '4px', fontSize: '10px', fontWeight: 600,
                                    background: actionStyle.bg,
                                    color: actionStyle.text,
                                    textTransform: 'uppercase',
                                    display: 'inline-block', marginTop: '2px'
                                }}>
                                    {policy.action || 'Unknown'}
                                </span>
                            </div>
                        </div>
                    );
                })}

                {filteredPolicies.length === 0 && (
                    <div style={{ padding: '32px', textAlign: 'center', color: '#64748b' }}>
                        No policies found matching your search.
                    </div>
                )}
            </div>
        </div>
    );
};

export default PoliciesTab;
