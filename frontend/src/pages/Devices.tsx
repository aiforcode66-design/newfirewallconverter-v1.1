import React, { useState } from 'react';
import DeviceListTable from '../components/DeviceListTable';
import { Server } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';

const API = import.meta.env.VITE_API_URL || 'http://localhost:8000';

interface FormData {
    name: string;
    vendor: string;
    ip_address: string;
    description: string;
}

const Devices: React.FC = () => {
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [formData, setFormData] = useState<FormData>({ name: '', vendor: 'Palo Alto', ip_address: '', description: '' });
    const [saving, setSaving] = useState(false);
    const queryClient = useQueryClient();

    const handleSave = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setSaving(true);
        try {
            const res = await fetch(`${API}/devices`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData)
            });
            if (res.ok) {
                setIsAddModalOpen(false);
                setFormData({ name: '', vendor: 'Palo Alto', ip_address: '', description: '' });
                queryClient.invalidateQueries({ queryKey: ['devices'] });
            } else {
                alert('Failed to save device');
            }
        } catch (err) {
            console.error(err);
            alert('Error saving device');
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            {/* Page Header */}
            <div className="page-header-gradient" style={{ paddingBottom: '20px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                        <div style={{
                            width: '44px', height: '44px', borderRadius: '12px',
                            background: 'linear-gradient(135deg, rgba(59,130,246,0.15), rgba(139,92,246,0.15))',
                            display: 'flex', alignItems: 'center', justifyContent: 'center'
                        }}>
                            <Server size={22} color="#3b82f6" />
                        </div>
                        <div>
                            <h1 style={{ fontSize: '1.6rem', fontWeight: 700, letterSpacing: '-0.02em', color: '#e2e8f0' }}>
                                Devices
                            </h1>
                            <p style={{ fontSize: '0.85rem', color: '#64748b', marginTop: '2px' }}>
                                Manage and monitor your network security devices
                            </p>
                        </div>
                    </div>
                </div>
            </div>

            <DeviceListTable onAddDevice={() => setIsAddModalOpen(true)} />

            {/* Add Device Modal */}
            {isAddModalOpen && (
                <div className="modal-overlay">
                    <div style={{ position: 'fixed', inset: 0 }} onClick={() => setIsAddModalOpen(false)} />
                    <div className="modal-content" style={{ width: '100%', maxWidth: '480px', padding: '32px', position: 'relative', zIndex: 10 }}>
                        <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#e2e8f0', marginBottom: '24px' }}>
                            Add New Device
                        </h2>
                        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
                            <div>
                                <label className="form-label">Device Name</label>
                                <input
                                    type="text" required
                                    value={formData.name}
                                    onChange={e => setFormData({ ...formData, name: e.target.value })}
                                    placeholder="e.g. Core-FW-01"
                                    className="form-input"
                                />
                            </div>
                            <div>
                                <label className="form-label">Vendor</label>
                                <select
                                    value={formData.vendor}
                                    onChange={e => setFormData({ ...formData, vendor: e.target.value })}
                                    className="select-styled" style={{ width: '100%' }}
                                >
                                    <option value="Palo Alto">Palo Alto Networks</option>
                                    <option value="FortiGate">Fortinet FortiGate</option>
                                    <option value="Cisco ASA">Cisco ASA</option>
                                    <option value="Checkpoint">Checkpoint</option>
                                </select>
                            </div>
                            <div>
                                <label className="form-label">IP Address</label>
                                <input
                                    type="text"
                                    value={formData.ip_address}
                                    onChange={e => setFormData({ ...formData, ip_address: e.target.value })}
                                    placeholder="e.g. 192.168.1.1"
                                    className="form-input"
                                />
                            </div>
                            <div>
                                <label className="form-label">Description</label>
                                <textarea
                                    value={formData.description}
                                    onChange={e => setFormData({ ...formData, description: e.target.value })}
                                    placeholder="Optional description..."
                                    className="form-input" style={{ height: '80px', resize: 'none' }}
                                />
                            </div>
                            <div style={{
                                display: 'flex', justifyContent: 'flex-end', gap: '12px',
                                paddingTop: '16px', borderTop: '1px solid var(--color-border)'
                            }}>
                                <button type="button" onClick={() => setIsAddModalOpen(false)} className="btn-secondary">Cancel</button>
                                <button type="submit" className="btn-primary" disabled={saving}>
                                    {saving ? 'Saving...' : 'Save Device'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Devices;
