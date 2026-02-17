import React, { useState } from 'react';
import { Plus, Search, Server, ShieldCheck, AlertCircle, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { DeviceListTableProps, DeleteDialogProps } from '@/types/components';
import type { Device } from '@/types/api';

const API = import.meta.env.VITE_API_URL || 'http://localhost:8000';

const SkeletonRow: React.FC = () => (
    <tr>
        {[40, 140, 90, 120, 100, 70, 40].map((w, i) => (
            <td key={i} style={{ padding: '14px 16px' }}>
                <div className="skeleton" style={{ width: w, height: 16, borderRadius: 6 }} />
            </td>
        ))}
    </tr>
);

const DeleteDialog: React.FC<DeleteDialogProps> = ({ device, onConfirm, onCancel, deleting }) => (
    <div style={{
        position: 'fixed', inset: 0, zIndex: 100,
        background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center'
    }}
        onClick={onCancel}
    >
        <div className="animate-fade-in-up glass-card"
            style={{ maxWidth: '400px', width: '100%', padding: '28px' }}
            onClick={(e) => e.stopPropagation()}
        >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
                <div style={{
                    width: '40px', height: '40px', borderRadius: '10px',
                    background: 'rgba(239,68,68,0.1)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
                }}>
                    <Trash2 size={18} color="#ef4444" />
                </div>
                <div>
                    <h3 style={{ fontSize: '16px', fontWeight: 700, color: '#e2e8f0' }}>Delete Device</h3>
                    <p style={{ fontSize: '13px', color: '#64748b', marginTop: '2px' }}>This action cannot be undone</p>
                </div>
            </div>

            <p style={{ fontSize: '14px', color: '#94a3b8', marginBottom: '24px', lineHeight: 1.5 }}>
                Are you sure you want to delete <strong style={{ color: '#e2e8f0' }}>{device.name}</strong> and all its data?
            </p>

            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                <button className="btn-secondary" style={{ padding: '8px 16px', fontSize: '13px' }} onClick={onCancel} disabled={deleting}>
                    Cancel
                </button>
                <button
                    onClick={onConfirm}
                    disabled={deleting}
                    style={{
                        padding: '8px 20px', borderRadius: '8px', border: 'none',
                        background: '#ef4444', color: '#fff', fontWeight: 600,
                        fontSize: '13px', cursor: 'pointer',
                        display: 'flex', alignItems: 'center', gap: '6px',
                        opacity: deleting ? 0.7 : 1, transition: 'all 0.2s'
                    }}
                >
                    {deleting
                        ? <><div className="spinner" style={{ width: 14, height: 14, borderColor: 'rgba(255,255,255,0.3)', borderTopColor: '#fff' }} /> Deleting...</>
                        : <><Trash2 size={14} /> Delete</>
                    }
                </button>
            </div>
        </div>
    </div>
);

const DeviceListTable: React.FC<DeviceListTableProps> = ({ onAddDevice }) => {
    const queryClient = useQueryClient();
    const [deleteTarget, setDeleteTarget] = useState<Device | null>(null);

    const { data: devices = [], isLoading: loading, error } = useQuery<Device[]>({
        queryKey: ['devices'],
        queryFn: async () => {
            const res = await fetch(`${API}/devices`);
            if (!res.ok) throw new Error('Failed to fetch devices');
            return res.json();
        }
    });

    const deleteMutation = useMutation({
        mutationFn: async (deviceId: string) => {
            const res = await fetch(`${API}/devices/${deviceId}`, { method: 'DELETE' });
            if (!res.ok) {
                const err = await res.json().catch(() => ({ detail: 'Delete failed' }));
                throw new Error(err.detail || 'Delete failed');
            }
            return res.json();
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['devices'] });
            setDeleteTarget(null);
        },
        onError: (err: Error) => {
            console.error('Delete error:', err);
            alert(`Failed to delete device: ${err.message}`);
        }
    });

    if (error) console.error("Error fetching devices:", error);

    return (
        <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Delete confirmation dialog */}
            {deleteTarget && (
                <DeleteDialog
                    device={deleteTarget}
                    onConfirm={() => deleteMutation.mutate(deleteTarget.id)}
                    onCancel={() => setDeleteTarget(null)}
                    deleting={deleteMutation.isPending}
                />
            )}

            {/* Toolbar */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ position: 'relative', width: '280px' }}>
                    <Search style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#64748b', width: 16, height: 16 }} />
                    <input
                        type="text"
                        placeholder="Search devices..."
                        className="form-input"
                        style={{ paddingLeft: '36px', paddingRight: '14px', height: '42px' }}
                    />
                </div>
                <button className="btn-primary" onClick={onAddDevice}>
                    <Plus size={16} />
                    Add Device
                </button>
            </div>

            {/* Table Card */}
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
                            <th style={{ width: '48px', textAlign: 'center' }}>#</th>
                            <th>Device Name</th>
                            <th>Vendor</th>
                            <th>IP Address</th>
                            <th>Last Activity</th>
                            <th>Status</th>
                            <th style={{ textAlign: 'right' }}>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <><SkeletonRow /><SkeletonRow /><SkeletonRow /></>
                        ) : devices.length === 0 ? (
                            <tr>
                                <td colSpan={7} style={{ padding: '60px 16px', textAlign: 'center' }}>
                                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
                                        <div style={{
                                            width: '56px', height: '56px', borderRadius: '16px',
                                            background: 'rgba(148,163,184,0.06)',
                                            display: 'flex', alignItems: 'center', justifyContent: 'center'
                                        }}>
                                            <Server size={24} color="#334155" />
                                        </div>
                                        <div>
                                            <p style={{ fontSize: '14px', fontWeight: 500, color: '#94a3b8' }}>No devices yet</p>
                                            <p style={{ fontSize: '12px', color: '#475569', marginTop: '4px' }}>Add your first device to get started</p>
                                        </div>
                                    </div>
                                </td>
                            </tr>
                        ) : (
                            devices.map((device, index) => (
                                <tr key={device.id} className="group" style={{ cursor: 'pointer' }}>
                                    <td style={{ textAlign: 'center', color: '#64748b', fontSize: '12px' }}>{index + 1}</td>
                                    <td style={{ fontWeight: 500 }}>
                                        <Link to={`/devices/${device.id}`} style={{
                                            display: 'flex', alignItems: 'center', gap: '10px',
                                            color: '#e2e8f0', textDecoration: 'none', transition: 'color 0.2s'
                                        }}
                                            onMouseEnter={e => e.currentTarget.style.color = '#3b82f6'}
                                            onMouseLeave={e => e.currentTarget.style.color = '#e2e8f0'}
                                        >
                                            <div style={{
                                                width: '28px', height: '28px', borderRadius: '8px',
                                                background: 'rgba(59,130,246,0.1)',
                                                display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
                                            }}>
                                                <Server size={13} color="#3b82f6" />
                                            </div>
                                            {device.name}
                                        </Link>
                                    </td>
                                    <td style={{ color: '#94a3b8' }}>{device.vendor}</td>
                                    <td style={{ fontFamily: 'var(--font-mono)', fontSize: '12px', color: '#94a3b8' }}>{device.ip_address}</td>
                                    <td style={{ color: '#94a3b8', fontSize: '12px' }}>{device.last_activity ? new Date(device.last_activity).toLocaleDateString() : '—'}</td>
                                    <td>
                                        <span className={`badge ${device.status === 'Active' ? 'badge-success' : device.status === 'Warning' ? 'badge-warning' : 'badge-info'}`}>
                                            {device.status === 'Active' && <ShieldCheck size={11} />}
                                            {device.status === 'Warning' && <AlertCircle size={11} />}
                                            {device.status}
                                        </span>
                                    </td>
                                    <td style={{ textAlign: 'right' }}>
                                        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                                            <button
                                                onClick={(e) => { e.stopPropagation(); setDeleteTarget(device); }}
                                                title="Delete device"
                                                style={{
                                                    background: 'transparent', border: 'none',
                                                    color: '#475569', cursor: 'pointer',
                                                    padding: '6px', borderRadius: '6px',
                                                    display: 'flex', alignItems: 'center',
                                                    transition: 'all 0.2s'
                                                }}
                                                onMouseEnter={e => { e.currentTarget.style.background = 'rgba(239,68,68,0.08)'; e.currentTarget.style.color = '#ef4444'; }}
                                                onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = '#475569'; }}
                                            >
                                                <Trash2 size={15} />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            {!loading && devices.length > 0 && (
                <p style={{ fontSize: '11px', color: '#475569', textAlign: 'center', paddingTop: '4px' }}>
                    Showing {devices.length} device{devices.length !== 1 ? 's' : ''}
                </p>
            )}
        </div>
    );
};

export default DeviceListTable;
