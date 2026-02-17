import React, { useState, useEffect } from 'react';
import { FileText, Download, Edit2, CheckCircle, AlertTriangle, Clock, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { DeleteConfirmationModalProps } from '@/types/components';
import type { Session } from '@/types/api';

const API = import.meta.env.VITE_API_URL || 'http://localhost:8000';

const DeleteConfirmationModal: React.FC<DeleteConfirmationModalProps> = ({ isOpen, onClose, onConfirm, count, loading }) => {
    if (!isOpen) return null;

    return (
        <div style={{
            position: 'fixed', inset: 0, zIndex: 50,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: 'rgba(0, 0, 0, 0.5)', backdropFilter: 'blur(4px)'
        }}>
            <div className="animate-scale-in" style={{
                background: '#1e293b', border: '1px solid rgba(148,163,184,0.1)',
                borderRadius: '16px', padding: '24px', width: '400px',
                boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)'
            }}>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: '16px' }}>
                    <div style={{
                        width: '48px', height: '48px', borderRadius: '12px',
                        background: 'rgba(239,68,68,0.1)', color: '#ef4444',
                        display: 'flex', alignItems: 'center', justifyContent: 'center'
                    }}>
                        <Trash2 size={24} />
                    </div>

                    <div>
                        <h3 style={{ fontSize: '18px', fontWeight: 600, color: '#e2e8f0', marginBottom: '8px' }}>
                            Delete {count} {count === 1 ? 'Item' : 'Items'}?
                        </h3>
                        <p style={{ fontSize: '14px', color: '#94a3b8', lineHeight: '1.5' }}>
                            Are you sure you want to remove these items from your history?
                            This action cannot be undone and associated configuration data will be lost.
                        </p>
                    </div>

                    <div style={{ display: 'flex', gap: '12px', width: '100%', marginTop: '8px' }}>
                        <button
                            onClick={onClose}
                            disabled={loading}
                            style={{
                                flex: 1, padding: '10px', borderRadius: '8px',
                                border: '1px solid rgba(148,163,184,0.2)',
                                background: 'transparent', color: '#e2e8f0',
                                fontSize: '14px', fontWeight: 500, cursor: 'pointer',
                                transition: 'all 0.2s'
                            }}
                            onMouseEnter={e => e.currentTarget.style.background = 'rgba(148,163,184,0.05)'}
                            onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                        >
                            Cancel
                        </button>
                        <button
                            onClick={onConfirm}
                            disabled={loading}
                            style={{
                                flex: 1, padding: '10px', borderRadius: '8px',
                                border: 'none',
                                background: '#ef4444', color: 'white',
                                fontSize: '14px', fontWeight: 500, cursor: loading ? 'not-allowed' : 'pointer',
                                opacity: loading ? 0.7 : 1,
                                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
                                transition: 'all 0.2s',
                                boxShadow: '0 4px 12px rgba(239, 68, 68, 0.2)'
                            }}
                        >
                            {loading ? 'Deleting...' : 'Delete'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

const SkeletonRow: React.FC = () => (
    <tr>
        {[120, 160, 90, 70, 70].map((w, i) => (
            <td key={i} style={{ padding: '14px 16px' }}>
                <div className="skeleton" style={{ width: w, height: 16, borderRadius: 6 }} />
            </td>
        ))}
    </tr>
);

const HistoryTable: React.FC = () => {
    const [history, setHistory] = useState<Session[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const navigate = useNavigate();

    useEffect(() => {
        fetchHistory();
    }, []);

    const fetchHistory = async () => {
        try {
            setLoading(true);
            const res = await fetch(`${API}/history`);
            if (res.ok) {
                const data = await res.json();
                setHistory(data);
            } else {
                setHistory([]);
            }
        } catch {
            setHistory([]);
        } finally {
            setLoading(false);
        }
    };

    const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.checked) {
            setSelectedIds(new Set(history.map(h => h.id)));
        } else {
            setSelectedIds(new Set());
        }
    };

    const handleSelectOne = (id: string) => {
        const newSelected = new Set(selectedIds);
        if (newSelected.has(id)) {
            newSelected.delete(id);
        } else {
            newSelected.add(id);
        }
        setSelectedIds(newSelected);
    };

    const handleDeleteConfirm = async () => {
        setIsDeleting(true);
        try {
            const res = await fetch(`${API}/history/delete`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ids: Array.from(selectedIds) })
            });

            if (res.ok) {
                await fetchHistory();
                setSelectedIds(new Set());
                setIsDeleteModalOpen(false);
            }
        } catch (error) {
            console.error('Failed to delete:', error);
        } finally {
            setIsDeleting(false);
        }
    };

    const formatDate = (dateString: string): string => new Date(dateString).toLocaleString();

    return (
        <div className="animate-fade-in">
            <div style={{
                border: '1px solid rgba(148,163,184,0.1)',
                borderRadius: '12px',
                overflow: 'hidden',
                background: 'rgba(15,23,42,0.5)',
                backdropFilter: 'blur(8px)',
                boxShadow: '0 4px 24px rgba(0,0,0,0.15)'
            }}>
                <table className="data-table">
                    <thead>
                        <tr>
                            <th style={{ width: '40px', paddingLeft: '16px' }}>
                                <input
                                    type="checkbox"
                                    checked={history.length > 0 && selectedIds.size === history.length}
                                    onChange={handleSelectAll}
                                    style={{
                                        cursor: 'pointer', width: '14px', height: '14px',
                                        accentColor: '#3b82f6', borderRadius: '3px'
                                    }}
                                />
                            </th>
                            <th>Timestamp</th>
                            <th>Original Filename</th>
                            <th>Vendor</th>
                            <th>Status</th>
                            <th style={{ textAlign: 'right', paddingRight: '16px' }}>
                                {selectedIds.size > 0 ? (
                                    <button
                                        onClick={() => setIsDeleteModalOpen(true)}
                                        className="animate-fade-in"
                                        style={{
                                            padding: '6px 10px', background: 'rgba(239, 68, 68, 0.1)', border: 'none',
                                            color: '#ef4444', cursor: 'pointer', borderRadius: '6px',
                                            display: 'inline-flex', alignItems: 'center', gap: '6px',
                                            fontSize: '12px', fontWeight: 600, transition: 'all 0.2s'
                                        }}
                                        onMouseEnter={e => e.currentTarget.style.background = 'rgba(239, 68, 68, 0.2)'}
                                        onMouseLeave={e => e.currentTarget.style.background = 'rgba(239, 68, 68, 0.1)'}
                                    >
                                        <Trash2 size={13} />
                                        <span>Delete ({selectedIds.size})</span>
                                    </button>
                                ) : 'Actions'}
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <><SkeletonRow /><SkeletonRow /><SkeletonRow /></>
                        ) : history.length === 0 ? (
                            <tr>
                                <td colSpan={6} style={{ padding: '60px 16px', textAlign: 'center' }}>
                                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
                                        <div style={{
                                            width: '56px', height: '56px', borderRadius: '16px',
                                            background: 'rgba(148,163,184,0.06)',
                                            display: 'flex', alignItems: 'center', justifyContent: 'center'
                                        }}>
                                            <Clock size={24} color="#334155" />
                                        </div>
                                        <div>
                                            <p style={{ fontSize: '14px', fontWeight: 500, color: '#94a3b8' }}>No history found</p>
                                            <p style={{ fontSize: '12px', color: '#475569', marginTop: '4px' }}>Conversion history will appear here</p>
                                        </div>
                                    </div>
                                </td>
                            </tr>
                        ) : (
                            history.map((item) => (
                                <tr key={item.id} style={{
                                    background: selectedIds.has(item.id) ? 'rgba(59,130,246,0.04)' : 'transparent',
                                    transition: 'background 0.2s'
                                }}>
                                    <td style={{ paddingLeft: '16px' }}>
                                        <input
                                            type="checkbox"
                                            checked={selectedIds.has(item.id)}
                                            onChange={() => handleSelectOne(item.id)}
                                            style={{
                                                cursor: 'pointer', width: '14px', height: '14px',
                                                accentColor: '#3b82f6', borderRadius: '3px'
                                            }}
                                        />
                                    </td>
                                    <td style={{ color: '#94a3b8', fontFamily: 'var(--font-mono)', fontSize: '12px' }}>
                                        {formatDate(item.created_at)}
                                    </td>
                                    <td style={{ fontWeight: 500 }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                            <div style={{
                                                width: '28px', height: '28px', borderRadius: '8px',
                                                background: 'rgba(59,130,246,0.1)',
                                                display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
                                            }}>
                                                <FileText size={13} color="#3b82f6" />
                                            </div>
                                            <span style={{ color: '#e2e8f0' }}>{item.filename || `Session ${item.id.slice(0, 8)}`}</span>
                                        </div>
                                    </td>
                                    <td style={{ color: '#94a3b8', textTransform: 'capitalize' }}>
                                        {item.source_vendor?.replace('_', ' ')}
                                    </td>
                                    <td>
                                        <span className={`badge ${(item.status || 'Success') === 'Success' ? 'badge-success' : 'badge-warning'}`}>
                                            {(item.status || 'Success') === 'Success' ? <CheckCircle size={11} /> : <AlertTriangle size={11} />}
                                            {item.status || 'Success'}
                                        </span>
                                    </td>
                                    <td style={{ textAlign: 'right', paddingRight: '16px' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '4px' }}>
                                            {[Edit2, Download].map((Icon, i) => (
                                                <button key={i}
                                                    onClick={() => {
                                                        if (Icon === Edit2) {
                                                            const deviceId = (item as Session & { device_id?: string }).device_id || 'restored_session';
                                                            navigate(`/devices/${deviceId}?sessionId=${item.id}`);
                                                        }
                                                    }}
                                                    style={{
                                                        padding: '6px', background: 'transparent', border: 'none',
                                                        color: '#64748b', cursor: 'pointer', borderRadius: '6px',
                                                        display: 'flex', alignItems: 'center', transition: 'all 0.2s'
                                                    }}
                                                    onMouseEnter={e => { e.currentTarget.style.color = '#3b82f6'; e.currentTarget.style.background = 'rgba(59,130,246,0.06)'; }}
                                                    onMouseLeave={e => { e.currentTarget.style.color = '#64748b'; e.currentTarget.style.background = 'transparent'; }}
                                                >
                                                    <Icon size={14} />
                                                </button>
                                            ))}
                                        </div>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>
            <DeleteConfirmationModal
                isOpen={isDeleteModalOpen}
                onClose={() => setIsDeleteModalOpen(false)}
                onConfirm={handleDeleteConfirm}
                count={selectedIds.size}
                loading={isDeleting}
            />
        </div>
    );
};

export default HistoryTable;
