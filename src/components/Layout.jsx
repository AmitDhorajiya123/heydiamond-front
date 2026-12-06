import React, { useState, useEffect } from 'react';
import {
    LayoutDashboard,
    LogOut,
    Menu,
    ChevronLeft,
    ChevronRight,
    Gem,
    Globe,
    Percent,
    FileSpreadsheet
    ,History, ShieldCheck
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getRolePermissions } from '../config/permissions';
import '../css/Dashboard.css';

const Layout = ({ children, headerAction = null }) => {
    const location = useLocation();
    const navigate = useNavigate();
    const { user, isAdmin, logout } = useAuth();
    const permissions = getRolePermissions(isAdmin, user);
    const isSuperAdmin = String(user?.role || '').toLowerCase() === 'super_admin';
    const [isSidebarMinimized, setIsSidebarMinimized] = useState(() => {
        const saved = localStorage.getItem('sidebarMinimized');
        return saved === 'true';
    });
    const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

    useEffect(() => {
        localStorage.setItem('sidebarMinimized', isSidebarMinimized);
    }, [isSidebarMinimized]);

    const handleLogout = async () => {
        await logout();
        navigate('/login');
    };

    const isActive = (path) => location.pathname === path ? 'active' : '';

    const displayName = user?.name || 'User';
    const initials = displayName
        .split(' ')
        .map((part) => part.charAt(0))
        .join('')
        .substring(0, 2)
        .toUpperCase();

    return (
        <div className={`dashboard-layout ${isSidebarMinimized ? 'sidebar-minimized' : ''} ${isMobileSidebarOpen ? 'mobile-sidebar-open' : ''}`}>
            {/* Overlay for mobile sidebar */}
            {isMobileSidebarOpen && (
                <div
                    className="mobile-sidebar-overlay"
                    onClick={() => setIsMobileSidebarOpen(false)}
                ></div>
            )}

            {/* Sidebar */}
            <aside className="sidebar">
                <div className="sidebar-header">
                    <img src="/favicon.png" alt="Hey Diamond" className="sidebar-logo-minimized" style={{ maxHeight: '32px', width: 'auto' }} />
                    <img src="/logo.png" alt="Hey Diamond" className="sidebar-logo" />
                </div>
                <nav className="sidebar-nav">
                    {permissions.dashboard && (
                        <Link to="/dashboard" className={`nav-item ${isActive('/dashboard')}`} title="Dashboard">
                            <LayoutDashboard size={20} />
                            <span>Dashboard</span>
                        </Link>
                    )}
                    {permissions.inventory && <Link to="/inventory/filter" className={`nav-item ${isActive('/inventory') || isActive('/inventory/filter') || location.pathname.startsWith('/inventory/dna') ? 'active' : ''}`} title="Inventory">
                        <Gem size={20} />
                        <span>Inventory</span>
                    </Link>}
                    {permissions.transactions && <Link to="/transactions" className={`nav-item ${isActive('/transactions')}`} title="Transactions">
                        <History size={20} />
                        <span>Transactions</span>
                    </Link>}
                    {permissions.api_client && (
                        <Link to="/api-client" className={`nav-item ${isActive('/api-client') && !location.search.includes('tab=import') ? 'active' : ''}`} title="API / FTP Client">
                            <Globe size={20} />
                            <span>API / FTP Client</span>
                        </Link>
                    )}
                    {permissions.imports && (
                        <Link to="/api-client?tab=import" className={`nav-item ${isActive('/api-client') && location.search.includes('tab=import') ? 'active' : ''}`} title="CSV & Excel Import">
                            <FileSpreadsheet size={20} />
                            <span>CSV & Excel Import</span>
                        </Link>
                    )}
                    {permissions.markup && (
                        <Link to="/markup" className={`nav-item ${isActive('/markup') ? 'active' : ''}`} title="Customer Markup">
                            <Percent size={20} />
                            <span>Markup</span>
                        </Link>
                    )}
                    {isSuperAdmin && permissions.users && <Link to="/super-admin" className={`nav-item ${isActive('/super-admin') ? 'active' : ''}`} title="Super Admin Panel">
                        <ShieldCheck size={20} />
                        <span>Super Admin</span>
                    </Link>}
                </nav>
                <div className="sidebar-nav" style={{ flex: 'none', borderTop: '1px solid var(--color-input-border)' }}>
                    <button onClick={handleLogout} className="nav-item" style={{ background: 'none', border: 'none', width: '100%', cursor: 'pointer' }} title="Log Out">
                        <LogOut size={20} />
                        <span>Log Out</span>
                    </button>
                </div>
                <button
                    className="sidebar-edge-toggle"
                    onClick={() => setIsSidebarMinimized(!isSidebarMinimized)}
                >
                    {isSidebarMinimized ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
                </button>
            </aside>

            {/* Main Content */}
            <main className="main-content">
                {/* Header */}
                <header className="header">
                    <div className="header-left">
                        <button className="mobile-menu-toggle" onClick={() => setIsMobileSidebarOpen(!isMobileSidebarOpen)}>
                            <Menu size={24} />
                        </button>
                        {/* <div className="header-search">
                            <Search size={18} className="search-icon" />
                            <input type="text" placeholder="Search..." />
                        </div> */}
                    </div>

                    <div className="header-right">
                        {headerAction && <div className="header-page-action">{headerAction}</div>}
                        {/* <div className="seller-detail">
                            <strong>Your Seller Detail:</strong>
                            <div className="seller-info">
                                <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><User size={12} /> {displayName}</span>
                                <span>/</span>
                                <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><Mail size={12} /> {displayEmail}</span>
                            </div>
                        </div> */}

                        {/* <div className="header-icons">
                            <button className="icon-btn">
                                <Bell size={18} />
                                <span className="badge">0</span>
                            </button>
                            <button className="icon-btn">
                                <Phone size={18} />
                            </button>
                            <button className="icon-btn">
                                <ShoppingCart size={18} />
                                <span className="badge">0</span>
                            </button>
                        </div> */}

                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', borderLeft: '1px solid var(--color-input-border)', paddingLeft: '16px' }}>
                            <div style={{ width: '36px', height: '36px', borderRadius: '50%', backgroundColor: 'var(--color-primary)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                <span>{initials}</span>
                            </div>
                            <div style={{ display: 'flex', flexDirection: 'column', fontSize: '12px' }} className="user-profile-text">
                                <span style={{ color: 'var(--color-text-light)' }}>Welcome,</span>
                                <span style={{ color: 'var(--color-primary)', fontWeight: '600' }}>{displayName}</span>
                            </div>
                        </div>
                    </div>
                </header>

                {/* Page Content */}
                <div className={`page-content ${location.pathname === '/inventory' ? 'inventory-page-content' : ''}`}>
                    {children}
                </div>
            </main>
        </div>
    );
};

export default Layout;
