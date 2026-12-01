import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, ExternalLink, History, ImageIcon, Loader2, Play, Video } from 'lucide-react';
import Layout from '../components/Layout';
import Pagination from '../components/Pagination';
import diamondApi from '../apis/diamond';
import { allColumns, MediaPreviewModal } from './Inventory';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getIndianDateTimeParts } from '../utils/dateTime';

const formatParts = (value) => {
    const parts = getIndianDateTimeParts(value, { seconds: true });
    if (!parts || typeof parts === 'string') return '-';
    return <span className="transaction-date"><span>{parts.date}</span><span>{parts.time}</span></span>;
};

const actionLabel = (action) => ({ memo: 'Memo', hold: 'Hold', confirm: 'Confirm', expired: 'Automatic Available' }[action] || action || '-');
const formatWeight = (value) => {
    if (value === null || value === undefined || value === '') return '-';
    const number = Number(value);
    return Number.isFinite(number) ? `${number.toFixed(2)} ct` : String(value);
};
const formatCurrency = (value) => {
    const number = Number(value);
    return Number.isFinite(number) ? new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(number) : String(value);
};

const transactionColumns = [
    { key: 'transaction_action', label: 'Transaction', width: '130px' },
    { key: 'transaction_status', label: 'Transaction Status', width: '115px' },
    { key: 'transaction_user', label: 'Action User', width: '120px' },
    { key: 'locked_at', label: 'Locked At', width: '130px' },
    { key: 'expires_at', label: 'Expires At', width: '130px' },
    { key: 'unlocked_at', label: 'Unlocked At', width: '130px' },
    { key: 'transaction_created_at', label: 'Action Time', width: '130px' },
    { key: 'unlock_reason', label: 'Unlock Reason', width: '140px' },
    // Database identifiers stay internal and are never shown in listings.
    ...allColumns.filter((column) => !['id', 'created_at', 'updated_at'].includes(column.key)),
];

const Transactions = () => {
    const { showToast } = useToast();
    const { isAdmin } = useAuth();
    const [logs, setLogs] = useState([]);
    const [page, setPage] = useState(1);
    const [meta, setMeta] = useState({ current_page: 1, last_page: 1, total: 0 });
    const [loading, setLoading] = useState(false);
    const [mediaPreview, setMediaPreview] = useState({ isOpen: false, type: 'image', url: '', title: '' });
    const perPage = 25;

    const loadTransactions = useCallback(async () => {
        setLoading(true);
        try {
            const response = await diamondApi.transactions({ page, per_page: perPage });
            setLogs(response.data || []);
            setMeta(response.meta || { current_page: page, last_page: 1, total: 0 });
        } catch (error) {
            showToast(error.response?.data?.message || 'Unable to load transactions.', 'error');
        } finally {
            setLoading(false);
        }
    }, [page, showToast]);

    useEffect(() => { loadTransactions(); }, [loadTransactions]);

    const rows = useMemo(() => logs.map((log) => ({
        ...log,
        ...(log.diamond || {}),
        transaction_action: log.action,
        transaction_status: log.status,
        transaction_user: log.user_name || 'System',
    })), [logs]);

    const renderValue = (row, column) => {
        if (column.key === 'transaction_action') return <span className={`transaction-pill transaction-${row.action}`}>{actionLabel(row.action)}</span>;
        if (column.key === 'transaction_status') return <span className={`status-badge status-${String(row.status || '').toLowerCase()}`}>{row.status || '-'}</span>;
        if (column.key === 'locked_at' || column.key === 'expires_at' || column.key === 'unlocked_at') return formatParts(row[column.key]);
        if (column.key === 'transaction_created_at') return formatParts(row.created_at);
        if (column.key === 'transaction_user') return row.transaction_user;
        if (column.key === 'created_at' || column.key === 'updated_at' || column.key === 'reportDate') return formatParts(row[column.key]);
        if (column.key === 'sourceName') return row.source_name || row.api_client_name || '-';
        if (column.key === 'weight') return <span className="numeric-cell">{formatWeight(row[column.key])}</span>;
        if (['pricePerCt', 'totalPrice', 'rapPricePerCt'].includes(column.key)) {
            const base = row[column.key];
            if (base === null || base === undefined || base === '') return '-';
            const marked = !isAdmin && ['pricePerCt', 'totalPrice'].includes(column.key)
                ? Number(base) * (1 + Number(row.markup_percent || 0) / 100) : base;
            return <span className="numeric-cell">{formatCurrency(marked)}</span>;
        }
        if (['pricePerCtMarkup', 'totalPriceMarkup'].includes(column.key)) {
            const baseKey = column.key === 'pricePerCtMarkup' ? 'pricePerCt' : 'totalPrice';
            const base = row[baseKey];
            if (base === null || base === undefined || base === '') return '-';
            return <span className="numeric-cell">{formatCurrency(Number(base) * (1 + Number(row.markup_percent || 0) / 100))}</span>;
        }
        if (column.media && row[column.key]) {
            const type = column.media === 'file' ? 'file' : column.media;
            if (type === 'file') return <a href={row[column.key]} target="_blank" rel="noopener noreferrer" className="media-preview-btn" title="View certificate"><Download size={16} /></a>;
            return <button className="media-preview-btn" onClick={() => setMediaPreview({ isOpen: true, type, url: row[column.key], title: `${row.stockNo || 'Diamond'} - ${column.label}` })} title={`View ${column.label}`}>
                {type === 'image' ? <ImageIcon size={16} /> : type === 'video' ? <Video size={16} /> : <Play size={16} />}
            </button>;
        }
        if (column.key === 'DNA') {
            return row.encrypted_id ? <a href={`/inventory/dna/${encodeURIComponent(row.encrypted_id)}`} target="_blank" rel="noopener noreferrer" className="dna-view-link" title="View Full DNA"><ExternalLink size={12} /><span>View DNA</span></a> : '-';
        }
        if (column.key === 'status') {
            const status = String(row[column.key] || '-');
            return <span className={`status-badge status-${status.toLowerCase()}`}>{status}</span>;
        }
        const value = row[column.key];
        return value === null || value === undefined || value === '' ? '-' : String(value);
    };

    return (
        <Layout>
            <div className="transactions-page">
                <div className="transactions-heading">
                    <div>
                        <h1 className="table-title">Transactions</h1>
                        <p>Complete diamond details with Memo, Hold, Confirm, and automatic availability history</p>
                    </div>
                    <History size={24} aria-hidden="true" />
                </div>
                <div className="table-container transactions-table-container">
                    <div className="transactions-table-scroll">
                        <table className="data-table transactions-table">
                            <thead><tr>{transactionColumns.map((column) => <th key={column.key} style={{ width: column.width }}>{column.label}</th>)}</tr></thead>
                            <tbody>
                                {loading ? <tr><td colSpan={transactionColumns.length} className="transactions-loading"><Loader2 size={20} className="spin" /> Loading transactions…</td></tr> : rows.length === 0 ? <tr><td colSpan={transactionColumns.length} className="transactions-loading">No transactions found.</td></tr> : rows.map((row) => (
                                    <tr key={row.id}>{transactionColumns.map((column) => <td key={column.key} title={typeof row[column.key] === 'string' && row[column.key].length > 20 ? row[column.key] : undefined}>{renderValue(row, column)}</td>)}</tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <MediaPreviewModal isOpen={mediaPreview.isOpen} onClose={() => setMediaPreview((current) => ({ ...current, isOpen: false }))} media={mediaPreview} />
                    <Pagination currentPage={meta.current_page || page} totalPages={meta.last_page || 1} totalItems={meta.total || 0} perPage={perPage} onPageChange={setPage} onPerPageChange={() => {}} loading={loading} showPerPage={false} showInfo showQuickJump />
                </div>
            </div>
        </Layout>
    );
};

export default Transactions;
