import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { LayoutDashboard, History, Settings, Bell, User, Shield } from 'lucide-react';
import type { LayoutProps } from '@/types/components';

const Layout: React.FC<LayoutProps> = ({ children }) => {
    const location = useLocation();

    const isActive = (path: string): boolean => {
        if (path === '/') return location.pathname === path;
        return location.pathname.startsWith(path);
    };

    const navItems = [
        { path: '/devices', label: 'Devices', icon: LayoutDashboard },
        { path: '/history', label: 'History', icon: History },
    ];

    return (
        <div style={{
            minHeight: '100vh', display: 'flex', flexDirection: 'column',
            fontFamily: 'var(--font-sans)', color: '#e2e8f0',
            background: '#0b1120'
        }}>
            {/* Top gradient accent line */}
            <div style={{
                position: 'fixed', top: 0, left: 0, right: 0, height: '2px', zIndex: 60,
                background: 'linear-gradient(90deg, #3b82f6, #8b5cf6, #3b82f6)'
            }} />

            {/* Fixed Top Header */}
            <header style={{
                position: 'fixed', top: '2px', left: 0, right: 0, height: '60px',
                borderBottom: '1px solid rgba(148,163,184,0.1)',
                background: 'rgba(15,23,42,0.85)',
                backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)',
                zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                padding: '0 24px'
            }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '40px' }}>
                    {/* Brand */}
                    <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: '12px', textDecoration: 'none' }}>
                        <div style={{
                            width: '36px', height: '36px', borderRadius: '10px',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            background: 'linear-gradient(135deg, #3b82f6, #8b5cf6)',
                            boxShadow: '0 0 15px rgba(59,130,246,0.25)'
                        }}>
                            <Shield size={18} color="white" />
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                            <span style={{ fontSize: '15px', fontWeight: 700, letterSpacing: '-0.02em', color: '#f1f5f9' }}>
                                FirewallConverter
                            </span>
                            <span style={{ fontSize: '10px', fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                                NSPM Platform
                            </span>
                        </div>
                    </Link>

                    {/* Navigation */}
                    <nav style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        {navItems.map(({ path, label, icon: Icon }) => (
                            <Link
                                key={path}
                                to={path}
                                style={{
                                    display: 'flex', alignItems: 'center', gap: '8px',
                                    fontSize: '14px', fontWeight: 500, textDecoration: 'none',
                                    padding: '8px 16px', borderRadius: '8px',
                                    color: isActive(path) ? '#3b82f6' : '#94a3b8',
                                    background: isActive(path) ? 'rgba(59,130,246,0.1)' : 'transparent',
                                    transition: 'all 0.2s',
                                    position: 'relative'
                                }}
                                onMouseEnter={e => { if (!isActive(path)) { e.currentTarget.style.color = '#e2e8f0'; e.currentTarget.style.background = 'rgba(148,163,184,0.08)'; } }}
                                onMouseLeave={e => { if (!isActive(path)) { e.currentTarget.style.color = '#94a3b8'; e.currentTarget.style.background = 'transparent'; } }}
                            >
                                <Icon size={16} />
                                {label}
                            </Link>
                        ))}
                    </nav>
                </div>

                {/* Right Actions */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    {[Bell, Settings].map((Icon, i) => (
                        <button key={i} style={{
                            padding: '8px', background: 'transparent', border: 'none', cursor: 'pointer',
                            borderRadius: '8px', color: '#64748b', display: 'flex', alignItems: 'center', justifyContent: 'center',
                            transition: 'all 0.2s'
                        }}
                            onMouseEnter={e => { e.currentTarget.style.color = '#e2e8f0'; e.currentTarget.style.background = 'rgba(148,163,184,0.08)'; }}
                            onMouseLeave={e => { e.currentTarget.style.color = '#64748b'; e.currentTarget.style.background = 'transparent'; }}
                        >
                            <Icon size={18} />
                        </button>
                    ))}
                    <div style={{
                        marginLeft: '8px', width: '32px', height: '32px', borderRadius: '50%',
                        background: 'linear-gradient(135deg, rgba(59,130,246,0.2), rgba(139,92,246,0.2))',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        border: '1px solid rgba(148,163,184,0.1)'
                    }}>
                        <User size={14} color="#94a3b8" />
                    </div>
                </div>
            </header>

            {/* Main Content Area */}
            <main style={{ flex: 1, marginTop: '62px', padding: '24px', overflow: 'auto' }}>
                <div className="animate-fade-in" style={{ maxWidth: '100%', margin: '0 auto', height: '100%' }}>
                    {children}
                </div>
            </main>
        </div>
    );
};

export default Layout;
