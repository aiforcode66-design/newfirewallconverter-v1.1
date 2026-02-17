import { CheckCircle, AlertCircle, Loader, Info } from 'lucide-react'
import type { StatusBarProps, Status } from '@/types/components'

const ICONS: Record<Status['type'], typeof Info> = {
    idle: Info,
    loading: Loader,
    success: CheckCircle,
    error: AlertCircle,
}

const COLORS: Record<Status['type'], string> = {
    idle: '#94a3b8',
    loading: '#3b82f6',
    success: '#10b981',
    error: '#ef4444',
}

export default function StatusBar({ status }: StatusBarProps) {
    const Icon = ICONS[status.type] || Info
    const color = COLORS[status.type] || '#94a3b8'

    return (
        <footer style={{
            padding: '8px 24px',
            borderTop: '1px solid rgba(148,163,184,0.1)',
            background: 'rgba(15,23,42,0.6)',
            backdropFilter: 'blur(8px)',
            display: 'flex', alignItems: 'center', gap: '8px',
            fontSize: '12px', color
        }}>
            <Icon size={14} className={status.type === 'loading' ? 'animate-spin' : ''} />
            <span style={{ fontWeight: 500 }}>{status.message}</span>
            <span style={{ marginLeft: 'auto', color: '#475569' }}>
                Firewall Policy Converter v1.0
            </span>
        </footer>
    )
}
