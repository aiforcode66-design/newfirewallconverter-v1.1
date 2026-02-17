import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search, Globe, Server, AlertCircle, Layers, ArrowRightLeft, ChevronLeft, ChevronRight } from 'lucide-react';
import type { ObjectsTabProps } from '@/types/components';
import type { ConvertedObjects } from '@/types/api';

const API = import.meta.env.VITE_API_URL || 'http://localhost:8000';

interface VerticalListProps {
    items: Array<string | { name: string;[key: string]: unknown }> | undefined;
}

const VerticalList: React.FC<VerticalListProps> = ({ items }) => {
    const [expanded, setExpanded] = useState(false);

    if (!items || items.length === 0) return <span style={{ color: '#94a3b8' }}>-</span>;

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

interface DropdownOption {
    value: number | string;
    label: string;
}

interface CustomDropdownProps {
    value: number | string;
    options: DropdownOption[];
    onChange: (value: number | string) => void;
}

const CustomDropdown: React.FC<CustomDropdownProps> = ({ value, options, onChange }) => {
    const [isOpen, setIsOpen] = useState(false);

    return (
        <div style={{ position: 'relative' }}>
            <div
                onClick={() => setIsOpen(!isOpen)}
                style={{
                    background: 'rgba(15,23,42,0.3)',
                    border: '1px solid rgba(148,163,184,0.2)',
                    borderRadius: '4px',
                    color: '#e2e8f0',
                    padding: '2px 8px 2px 8px',
                    fontSize: '12px',
                    cursor: 'pointer',
                    minWidth: '40px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '4px'
                }}
            >
                {value === 'all' ? 'All' : value}
                <ChevronLeft size={10} style={{ transform: 'rotate(-90deg)', transition: 'transform 0.2s', opacity: 0.7 }} />
            </div>

            {isOpen && (
                <>
                    <div
                        style={{ position: 'fixed', inset: 0, zIndex: 40 }}
                        onClick={() => setIsOpen(false)}
                    />
                    <div style={{
                        position: 'absolute', bottom: '100%', left: 0, marginBottom: '4px',
                        background: '#1e293b', border: '1px solid rgba(148,163,184,0.1)',
                        borderRadius: '6px', overflow: 'hidden', zIndex: 50,
                        boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
                        minWidth: '100%'
                    }}>
                        {options.map(opt => (
                            <div
                                key={String(opt.value)}
                                onClick={() => {
                                    onChange(opt.value);
                                    setIsOpen(false);
                                }}
                                style={{
                                    padding: '6px 12px', fontSize: '12px', color: '#e2e8f0',
                                    cursor: 'pointer',
                                    background: value === opt.value ? 'rgba(59,130,246,0.2)' : 'transparent',
                                    whiteSpace: 'nowrap',
                                    transition: 'background 0.1s'
                                }}
                                onMouseEnter={e => { if (value !== opt.value) e.currentTarget.style.background = 'rgba(148,163,184,0.1)' }}
                                onMouseLeave={e => { if (value !== opt.value) e.currentTarget.style.background = 'transparent' }}
                            >
                                {opt.label}
                            </div>
                        ))}
                    </div>
                </>
            )}
        </div>
    );
};

interface ObjectType {
    key: string;
    label: string;
    icon: React.FC<{ size?: number; color?: string; style?: React.CSSProperties }>;
    color: string;
    count: number;
}

interface ObjectItem {
    name?: string;
    id?: string;
    value?: string;
    ip?: string;
    range?: string;
    protocol?: string;
    port?: string;
    members?: Array<string | { name: string }>;
    src?: string;
    action?: string;
    _type: string;
    _key: string;
    _idx: number;
    [key: string]: unknown;
}

const ObjectsTab: React.FC<ObjectsTabProps> = ({ parsedObjects, sessionId, conversionFinished, onNavigate }) => {
    const [search, setSearch] = useState('');
    const [activeType, setActiveType] = useState('network_objects');
    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState<number | string>(50);

    const { data: convertedObjects } = useQuery<ConvertedObjects | null>({
        queryKey: ['session', sessionId, 'converted-objects'],
        queryFn: async () => {
            const res = await fetch(`${API}/session/${sessionId}/converted-objects`);
            if (!res.ok) return null;
            return res.json();
        },
        enabled: !!sessionId && conversionFinished,
        retry: false,
    });

    const displayObjects = (conversionFinished && convertedObjects) ? convertedObjects : parsedObjects;

    useMemo(() => {
        setCurrentPage(1);
    }, [activeType, search]);

    if (!sessionId) {
        return (
            <div className="animate-fade-in" style={{
                display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                height: '100%', gap: '16px'
            }}>
                <div style={{
                    width: '64px', height: '64px', borderRadius: '16px',
                    background: 'rgba(148,163,184,0.04)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center'
                }}>
                    <AlertCircle size={28} style={{ opacity: 0.3, color: '#64748b' }} />
                </div>
                <div style={{ textAlign: 'center' }}>
                    <span style={{ fontSize: '15px', fontWeight: 600, display: 'block', color: '#e2e8f0' }}>No Configuration Loaded</span>
                    <span style={{ fontSize: '13px', color: '#64748b', marginTop: '6px', display: 'block' }}>
                        Upload a config in the <strong>Configuration</strong> tab first
                    </span>
                </div>
            </div>
        );
    }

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
                        Please run the conversion in the <strong>Conversion</strong> tab to view objects.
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

    const objectTypes: ObjectType[] = (() => {
        if (!displayObjects) return [];
        const types: ObjectType[] = [];
        const required: Array<{ key: string; label: string; icon: React.FC<{ size?: number; color?: string; style?: React.CSSProperties }>; color: string }> = [
            { key: 'network_objects', label: 'Address', icon: Globe, color: '#3b82f6' },
            { key: 'network_groups', label: 'Group Address', icon: Layers, color: '#8b5cf6' },
            { key: 'service_objects', label: 'Service', icon: Server, color: '#f59e0b' },
            { key: 'service_groups', label: 'Service Group', icon: Layers, color: '#10b981' },
        ];

        required.forEach(t => {
            const items = (displayObjects as Record<string, unknown>)[t.key];
            const count = items ? (Array.isArray(items) ? items.length : Object.keys(items as object).length) : 0;
            types.push({ ...t, count });
        });

        return types;
    })();

    const allItems: ObjectItem[] = (() => {
        if (!displayObjects) return [];
        const items: ObjectItem[] = [];
        objectTypes.forEach(({ key, label }) => {
            const data = (displayObjects as Record<string, unknown>)[key];
            if (!data) return;
            const arr = Array.isArray(data) ? data : Object.entries(data as object).map(([k, v]) => ({ name: k, ...(v as object) }));
            arr.forEach((item: Record<string, unknown>, idx: number) => {
                items.push({ ...item, _type: label, _key: key, _idx: idx } as ObjectItem);
            });
        });
        return items;
    })();

    const filtered = (() => {
        let list = allItems;
        if (activeType !== 'all') list = list.filter(i => i._key === activeType);
        if (search) {
            const s = search.toLowerCase();
            list = list.filter(i => JSON.stringify(i).toLowerCase().includes(s));
        }
        return list;
    })();

    const totalObjects = objectTypes.reduce((sum, t) => sum + t.count, 0);

    const totalPages = itemsPerPage === 'all' ? 1 : Math.ceil(filtered.length / (itemsPerPage as number));
    const paginatedItems = (() => {
        if (itemsPerPage === 'all') return filtered;
        const start = (currentPage - 1) * (itemsPerPage as number);
        return filtered.slice(start, start + (itemsPerPage as number));
    })();

    const handlePageChange = (newPage: number) => {
        if (newPage >= 1 && newPage <= totalPages) {
            setCurrentPage(newPage);
        }
    };

    return (
        <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
            {/* Toolbar */}
            <div style={{
                padding: '12px 20px',
                borderBottom: '1px solid rgba(148,163,184,0.1)',
                background: 'rgba(148,163,184,0.03)',
                display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap'
            }}>
                {objectTypes.map(t => (
                    <button
                        key={t.key}
                        onClick={() => setActiveType(t.key)}
                        style={{
                            padding: '5px 12px', borderRadius: '6px', fontSize: '12px', fontWeight: 600,
                            border: 'none', cursor: 'pointer', transition: 'all 0.15s',
                            background: activeType === t.key ? `${t.color}20` : 'transparent',
                            color: activeType === t.key ? t.color : '#64748b',
                            opacity: t.count === 0 && activeType !== t.key ? 0.6 : 1
                        }}
                    >
                        {t.label} ({t.count})
                    </button>
                ))}

                <div style={{ flex: 1 }} />

                <div style={{ position: 'relative', width: '220px' }}>
                    <Search style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#64748b', width: 14, height: 14 }} />
                    <input
                        type="text"
                        placeholder="Search objects..."
                        className="form-input"
                        style={{ paddingLeft: '32px', height: '34px', fontSize: '12px' }}
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                </div>
            </div>

            {/* Object List */}
            <div style={{ flex: 1, overflow: 'auto', padding: '8px' }}>
                {!displayObjects || totalObjects === 0 ? (
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: '12px' }}>
                        <Layers size={32} color="#334155" />
                        <span style={{ fontSize: '14px', color: '#94a3b8' }}>No objects parsed yet</span>
                    </div>
                ) : filtered.length === 0 ? (
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: '8px' }}>
                        <Search size={24} color="#334155" />
                        <span style={{ fontSize: '14px', color: '#94a3b8' }}>No matching objects</span>
                    </div>
                ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>

                        {/* Table Headers */}
                        {activeType === 'network_objects' && (
                            <div style={{
                                display: 'grid', gridTemplateColumns: '2fr 3fr', gap: '12px',
                                padding: '8px 14px', marginBottom: '4px',
                                fontSize: '11px', fontWeight: 600, color: '#94a3b8', textTransform: 'uppercase'
                            }}>
                                <div>Name</div>
                                <div>IP Address</div>
                            </div>
                        )}

                        {activeType === 'network_groups' && (
                            <div style={{
                                display: 'grid', gridTemplateColumns: '2fr 3fr', gap: '12px',
                                padding: '8px 14px', marginBottom: '4px',
                                fontSize: '11px', fontWeight: 600, color: '#94a3b8', textTransform: 'uppercase'
                            }}>
                                <div>Name</div>
                                <div>Member</div>
                            </div>
                        )}

                        {activeType === 'service_groups' && (
                            <div style={{
                                display: 'grid', gridTemplateColumns: '2fr 3fr', gap: '12px',
                                padding: '8px 14px', marginBottom: '4px',
                                fontSize: '11px', fontWeight: 600, color: '#94a3b8', textTransform: 'uppercase'
                            }}>
                                <div>Name</div>
                                <div>Member</div>
                            </div>
                        )}

                        {activeType === 'service_objects' && (
                            <div style={{
                                display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: '12px',
                                padding: '8px 14px', marginBottom: '4px',
                                fontSize: '11px', fontWeight: 600, color: '#94a3b8', textTransform: 'uppercase'
                            }}>
                                <div>Name</div>
                                <div>Protocol</div>
                                <div>Port</div>
                            </div>
                        )}

                        {paginatedItems.map((item, idx) => (
                            <div key={`${item._key}-${item._idx}-${idx}`} style={{
                                padding: '10px 14px', borderRadius: '8px',
                                border: '1px solid rgba(148,163,184,0.06)',
                                background: 'rgba(15,23,42,0.4)',
                                display: (activeType === 'network_objects' || activeType === 'network_groups' || activeType === 'service_objects' || activeType === 'service_groups') ? 'grid' : 'flex',
                                gridTemplateColumns: activeType === 'service_objects' ? '2fr 1fr 1fr' : (activeType === 'network_objects' || activeType === 'network_groups' || activeType === 'service_groups') ? '2fr 3fr' : undefined,
                                alignItems: (activeType === 'network_objects' || activeType === 'network_groups' || activeType === 'service_objects' || activeType === 'service_groups') ? 'center' : 'flex-start',
                                gap: '12px',
                                transition: 'all 0.15s', cursor: 'default'
                            }}
                                onMouseEnter={e => e.currentTarget.style.background = 'rgba(59,130,246,0.04)'}
                                onMouseLeave={e => e.currentTarget.style.background = 'rgba(15,23,42,0.4)'}
                            >
                                {activeType !== 'network_objects' && activeType !== 'network_groups' && activeType !== 'service_objects' && activeType !== 'service_groups' && (
                                    <span className="badge badge-info" style={{ fontSize: '10px', padding: '2px 8px', flexShrink: 0, marginTop: '2px' }}>
                                        {item._type}
                                    </span>
                                )}

                                {activeType === 'network_objects' ? (
                                    <>
                                        <div style={{ fontSize: '13px', fontWeight: 600, color: '#e2e8f0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                            {item.name || item.id || `#${item._idx + 1}`}
                                        </div>
                                        <div style={{ fontSize: '13px', color: '#94a3b8', fontFamily: 'var(--font-mono)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                            {item.value || item.ip || item.range || '-'}
                                        </div>
                                    </>
                                ) : activeType === 'network_groups' ? (
                                    <>
                                        <div style={{ fontSize: '13px', fontWeight: 600, color: '#e2e8f0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                            {item.name || item.id || `#${item._idx + 1}`}
                                        </div>
                                        <div style={{ fontSize: '13px', color: '#94a3b8', fontFamily: 'var(--font-mono)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                            <VerticalList items={item.members as VerticalListProps['items']} />
                                        </div>
                                    </>
                                ) : activeType === 'service_objects' ? (
                                    <>
                                        <div style={{ fontSize: '13px', fontWeight: 600, color: '#e2e8f0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                            {item.name || item.id || `#${item._idx + 1}`}
                                        </div>
                                        <div style={{ fontSize: '13px', color: '#94a3b8', fontFamily: 'var(--font-mono)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                            {item.protocol || '-'}
                                        </div>
                                        <div style={{ fontSize: '13px', color: '#94a3b8', fontFamily: 'var(--font-mono)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                            {item.port || '-'}
                                        </div>
                                    </>
                                ) : activeType === 'service_groups' ? (
                                    <>
                                        <div style={{ fontSize: '13px', fontWeight: 600, color: '#e2e8f0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                            {item.name || item.id || `#${item._idx + 1}`}
                                        </div>
                                        <div style={{ fontSize: '13px', color: '#94a3b8', fontFamily: 'var(--font-mono)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                            <VerticalList items={item.members as VerticalListProps['items']} />
                                        </div>
                                    </>
                                ) : (
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                        <div style={{ fontSize: '13px', fontWeight: 600, color: '#e2e8f0' }}>
                                            {item.name || item.src || item.id || `#${item._idx + 1}`}
                                        </div>
                                        <div style={{ fontSize: '11px', color: '#64748b', fontFamily: 'var(--font-mono)', marginTop: '3px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                            {item.value || item.ip || (item.members as string[] | undefined)?.join(', ') || item.action || (item.id ? `ID: ${item.id}` : '')}
                                        </div>
                                    </div>
                                )}
                            </div>
                        ))}

                        {/* Pagination Footer */}
                        {filtered.length > 0 && (
                            <div style={{
                                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                                padding: '12px 14px', borderTop: '1px solid rgba(148,163,184,0.1)',
                                marginTop: '4px', color: '#64748b', fontSize: '12px'
                            }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                        <span>Rows per page:</span>
                                        <CustomDropdown
                                            value={itemsPerPage}
                                            options={[
                                                { value: 50, label: '50' },
                                                { value: 100, label: '100' },
                                                { value: 200, label: '200' },
                                                { value: 'all', label: 'All' }
                                            ]}
                                            onChange={(val) => {
                                                setItemsPerPage(val);
                                                setCurrentPage(1);
                                            }}
                                        />
                                    </div>
                                    <div>
                                        Showing {itemsPerPage === 'all' ? 1 : (currentPage - 1) * (itemsPerPage as number) + 1} - {itemsPerPage === 'all' ? filtered.length : Math.min(currentPage * (itemsPerPage as number), filtered.length)} of {filtered.length} objects
                                    </div>
                                </div>

                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <button
                                        onClick={() => handlePageChange(currentPage - 1)}
                                        disabled={currentPage === 1}
                                        style={{
                                            background: 'none', border: 'none', padding: '4px', cursor: currentPage === 1 ? 'default' : 'pointer',
                                            color: currentPage === 1 ? '#475569' : '#94a3b8', display: 'flex', alignItems: 'center'
                                        }}
                                    >
                                        <ChevronLeft size={16} />
                                    </button>
                                    <span style={{ color: '#e2e8f0' }}>
                                        Page {currentPage} of {totalPages}
                                    </span>
                                    <button
                                        onClick={() => handlePageChange(currentPage + 1)}
                                        disabled={currentPage === totalPages}
                                        style={{
                                            background: 'none', border: 'none', padding: '4px', cursor: currentPage === totalPages ? 'default' : 'pointer',
                                            color: currentPage === totalPages ? '#475569' : '#94a3b8', display: 'flex', alignItems: 'center'
                                        }}
                                    >
                                        <ChevronRight size={16} />
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};

export default ObjectsTab;
