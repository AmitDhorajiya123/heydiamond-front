import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Activity, ChevronDown, FileSpreadsheet, Gem, Globe, History, LayoutDashboard, Loader2, Lock, Percent, Save, Search, Shield, ShieldCheck, Star, Users } from 'lucide-react';
import Layout from '../components/Layout';
import usersApi from '../apis/users';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const SuperAdmin = () => {
    const { showToast } = useToast();
    const { user: currentUser } = useAuth();
    const [users, setUsers] = useState([]);
    const [catalog, setCatalog] = useState({});
    const [selected, setSelected] = useState(null);
    const [allowed, setAllowed] = useState([]);
    const [saving, setSaving] = useState(false);
    const [loadingUsers, setLoadingUsers] = useState(true);
    const [loadingPermissions, setLoadingPermissions] = useState(false);
    const [userPickerOpen, setUserPickerOpen] = useState(false);
    const [userSearch, setUserSearch] = useState('');
    const pickerRef = useRef(null);

    useEffect(() => {
        Promise.all([usersApi.list(), usersApi.catalog()]).then(([userResponse, catalogResponse]) => {
            const list = (userResponse.data || []).filter((user) => String(user.role || '').toLowerCase() !== 'super_admin');
            setUsers(list);
            setCatalog(catalogResponse.data || {});
        }).catch((error) => showToast(error.response?.data?.message || 'Unable to load users and permissions.', 'error'))
            .finally(() => setLoadingUsers(false));
    }, [showToast]);

    useEffect(() => {
        if (!selected) return;
        setLoadingPermissions(true);
        usersApi.permissions(selected.encrypted_id).then((response) => setAllowed(response.data || []))
            .catch((error) => showToast(error.response?.data?.message || 'Unable to load permissions.', 'error'))
            .finally(() => setLoadingPermissions(false));
    }, [selected, showToast]);

    useEffect(() => {
        const closePicker = (event) => {
            if (pickerRef.current && !pickerRef.current.contains(event.target)) setUserPickerOpen(false);
        };
        document.addEventListener('mousedown', closePicker);
        return () => document.removeEventListener('mousedown', closePicker);
    }, []);

    const permissionRows = useMemo(() => Object.entries(catalog).flatMap(([group, items]) => items.map((item) => ({ ...item, group }))), [catalog]);
    const filteredUsers = useMemo(() => {
        const query = userSearch.trim().toLowerCase();
        if (!query) return users;
        return users.filter((user) => `${user.name} ${user.email}`.toLowerCase().includes(query));
    }, [users, userSearch]);
    const toggle = (key) => setAllowed((current) => current.includes(key) ? current.filter((item) => item !== key) : [...current, key]);
    const save = async () => {
        if (!selected) return;
        setSaving(true);
        try {
            await usersApi.updatePermissions(selected.encrypted_id, allowed);
            setUsers((current) => current.map((user) => user.encrypted_id === selected.encrypted_id
                ? { ...user, permissions: allowed.map((key) => `${key}.view`) }
                : user));
            showToast('Permissions saved successfully.', 'success');
        } catch (error) { showToast(error.response?.data?.message || 'Unable to save permissions.', 'error'); }
        finally { setSaving(false); }
    };

    const initials = selected?.name?.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase() || 'U';
    const administrator = String(selected?.role).toLowerCase() === 'super_admin';
    const privilegedRole = ['admin', 'super_admin'].includes(String(selected?.role).toLowerCase());
    const actorIsSuperAdmin = String(currentUser?.role || '').toLowerCase() === 'super_admin';
    const permissionsLocked = administrator || (privilegedRole && !actorIsSuperAdmin);
    const permissionIcons = { dashboard: LayoutDashboard, inventory: Gem, transactions: History, api_client: Globe, imports: FileSpreadsheet, markup: Percent, users: Users };
    const enabledCount = administrator ? permissionRows.length : permissionRows.filter((item) => allowed.includes(item.key)).length;

    return <Layout>
        <div className="permissions-page">
            <header className="permissions-heading">
                <div className="permissions-title-block">
                    <span className="permissions-eyebrow"><ShieldCheck size={14} /> ACCESS CONTROL</span>
                    <h1 className="table-title">Role access</h1>
                    <p>Choose which workspace areas each role can view.</p>
                </div>
                <div className="permissions-heading-mark"><Shield size={22} /><span>Hey Diamond<br />Workspace</span></div>
            </header>

            <section className="permission-context-bar" aria-label="Selected account and role">
                <div className="permission-select-block">
                    <label htmlFor="permission-user-search">User context</label>
                    <div className={`permission-select-wrap permission-combobox ${userPickerOpen ? 'open' : ''}`} ref={pickerRef}>
                        <Search size={17} />
                        <input id="permission-user-search" value={selected?.email || ''} placeholder={loadingUsers ? 'Loading users…' : 'Choose a user'} readOnly onFocus={() => { setUserPickerOpen(true); setUserSearch(''); }} autoComplete="off" role="combobox" aria-expanded={userPickerOpen} aria-controls="permission-user-options" />
                        <ChevronDown size={16} className="permission-chevron" />
                        {userPickerOpen && <div id="permission-user-options" className="permission-options" role="listbox">
                            <div className="permission-dropdown-search"><input value={userSearch} placeholder="Search by name or email" onChange={(event) => setUserSearch(event.target.value)} autoFocus autoComplete="off" /></div>
                            {filteredUsers.length ? filteredUsers.map((user) => <button type="button" key={user.encrypted_id} className={`permission-option ${selected?.encrypted_id === user.encrypted_id ? 'selected' : ''}`} onClick={() => { setSelected(user); setUserSearch(''); setUserPickerOpen(false); }}><span>{user.name}</span><small>{user.email}</small></button>) : <div className="permission-no-results">No matching users</div>}
                        </div>}
                    </div>
                </div>
                {selected ? <div className="permission-identity">
                    <div className="permission-avatar">{initials}</div>
                    <div className="permission-user-main"><strong>{selected.name}</strong><span>{selected.email}</span></div>
                    <div className="permission-role-chip"><Star size={14} /><span>Role</span><strong>{selected.role}</strong></div>
                    <span className={`permission-status ${String(selected.status).toLowerCase() === 'active' ? 'is-active' : ''}`}><i />{selected.status || 'active'}</span>
                </div> : <div className="permission-context-empty">{loadingUsers ? <><Loader2 size={17} className="spin" /> Loading accounts</> : 'Select a user to view role access'}</div>}
            </section>

            {selected && <section className="permissions-card permission-management">
                <div className="permission-board-heading">
                    <div><span className="permissions-eyebrow">ROLE PERMISSIONS</span><h2>{selected ? `${selected.role} access` : 'Tab visibility'}</h2></div>
                    <div className="permission-enabled-count"><strong>{selected ? enabledCount : '—'}</strong><span>of {permissionRows.length} tabs enabled</span></div>
                </div>
                {selected && <div className="permission-notice"><Lock size={15} /> Changes apply to every user assigned to <strong>{selected.role}</strong>.</div>}
                {administrator && <div className="permission-notice permission-admin-note"><ShieldCheck size={15} /> Super Admin has permanent access to all tabs.</div>}
                {privilegedRole && !administrator && !actorIsSuperAdmin && <div className="permission-notice"><Lock size={15} /> Only a Super Admin can change administrator permissions.</div>}
                {loadingPermissions ? <div className="permission-board-state"><Loader2 size={20} className="spin" /> Loading this role’s permissions…</div> : !selected ? <div className="permission-board-state">Choose a user above to manage their role’s tab access.</div> : permissionRows.length === 0 ? <div className="permission-board-state">No tab permissions are configured.</div> : ['main_menu', 'administration'].map((group) => {
                    const items = permissionRows.filter((item) => item.group === group);
                    if (!items.length) return null;
                    return <div className="permission-section" key={group}>
                        <div className="permission-section-label"><span>{group === 'main_menu' ? 'Workspace' : 'Administration'}</span><span>{String(items.length).padStart(2, '0')} AREAS</span></div>
                        <div className="permission-list">{items.map((item) => {
                            const Icon = permissionIcons[item.key] || Activity;
                            const checked = administrator || allowed.includes(item.key);
                            return <div className={`permission-row ${checked ? 'enabled' : ''}`} key={item.key}>
                                <span className="permission-row-icon"><Icon size={16} /></span>
                                <h3>{item.label}</h3>
                                <label className="permission-toggle" aria-label={`Allow ${item.label} view`}>
                                    <input type="checkbox" checked={checked} onChange={() => toggle(item.key)} disabled={permissionsLocked || !selected} />
                                    <span className="permission-toggle-track"><span /></span>
                                    <span className="permission-toggle-label">View</span>
                                </label>
                            </div>;
                        })}</div>
                    </div>;
                })}
                <footer className="permission-save-row">
                    <span className="permission-save-hint">{permissionsLocked ? 'This role is protected.' : 'Changes take effect for every account with this role.'}</span>
                    <button className="submit-button permission-save" disabled={!selected || permissionsLocked || saving || loadingPermissions} onClick={save}>{saving ? <Loader2 size={16} className="spin" /> : <Save size={16} />} {saving ? 'Saving…' : 'Save role access'}</button>
                </footer>
            </section>}
        </div>
    </Layout>;
};

export default SuperAdmin;
