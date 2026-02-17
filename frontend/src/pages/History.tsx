import React from 'react';
import HistoryTable from '../components/HistoryTable';
import { History as HistoryIcon } from 'lucide-react';

const History: React.FC = () => {
    return (
        <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            {/* Page Header */}
            <div className="page-header-gradient" style={{ paddingBottom: '20px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                    <div style={{
                        width: '44px', height: '44px', borderRadius: '12px',
                        background: 'linear-gradient(135deg, rgba(59,130,246,0.15), rgba(139,92,246,0.15))',
                        display: 'flex', alignItems: 'center', justifyContent: 'center'
                    }}>
                        <HistoryIcon size={22} color="#3b82f6" />
                    </div>
                    <div>
                        <h1 style={{ fontSize: '1.6rem', fontWeight: 700, letterSpacing: '-0.02em', color: '#e2e8f0' }}>
                            Audit Logs
                        </h1>
                        <p style={{ fontSize: '0.85rem', color: '#64748b', marginTop: '2px' }}>
                            View past conversions and activities
                        </p>
                    </div>
                </div>
            </div>
            <HistoryTable />
        </div>
    );
};

export default History;
