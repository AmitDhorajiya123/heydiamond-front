import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, FileSpreadsheet, History, ImageIcon, Loader2, Play, RefreshCw, Search, Video } from 'lucide-react';
import Layout from '../components/Layout';
import Pagination from '../components/Pagination';
import ConfirmModal from '../components/ConfirmModal';
import diamondApi from '../apis/diamond';
import { allColumns, MediaPreviewModal } from './Inventory';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getIndianDateTimeParts } from '../utils/dateTime';
import { createExportFileName, downloadFileResponse, getDownloadErrorMessage } from '../utils/fileDownload';

const RESERVATION_TABS = [
    { key: 'memo', label: 'Memo' },
    { key: 'hold', label: 'Hold' },
    { key: 'confirm', label: 'Confirm' },
];

const STATUS_LABELS = {
    available: 'Available',
    memo: 'Memo',
    hold: 'Hold',
    confirm: 'Confirm',
};

const displayLabel = (value) => {
    const key = String(value ?? '').trim().toLowerCase();
    if (!key) return '-';
    return STATUS_LABELS[key] || key.replace(/\b\w/g, (letter) => letter.toUpperCase());
};

const eventStatusLabel = (log) => {
    const action = String(log.action || '').trim().toLowerCase();
    if (['memo', 'hold', 'confirm'].includes(action)) return displayLabel(action);
    if (action === 'expired') return displayLabel('available');
    return displayLabel(log.status);
};

const formatParts = (value) => {
    const parts = getIndianDateTimeParts(value, { seconds: true });
    if (!parts || typeof parts === 'string') return '-';
    return <span className="transaction-date"><span>{parts.date}</span><span>{parts.time}</span></span>;
};

const formatWeight = (value) => {
    if (value === null || value === undefined || value === '') return '-';
    const number = Number(value);
    return Number.isFinite(number) ? `${number.toFixed(2)} ct` : String(value);
};

const formatCurrency = (value) => {
    const number = Number(value);
    return Number.isFinite(number)
        ? new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(number)
        : String(value);
};

const mapHistoryLog = (log) => ({
    ...log.diamond,
    ...log,
    previous_status: log.previous_status || 'available',
    status_after_action: eventStatusLabel(log),
    transaction_user: log.user_name || 'System',
});

const detailColumns = allColumns.filter((column) => (
    !['id', 'status', 'created_at', 'updated_at'].includes(column.key)
));

const reservationColumns = [
    { key: 'status', label: 'Status', width: '100px' },
    { key: 'locked_by_user_name', label: 'Reserved By', width: '140px' },
    { key: 'locked_at', label: 'Reserved At', width: '135px' },
    { key: 'lock_expires_at', label: 'Expires At', width: '135px' },
    ...detailColumns,
];

const reservationSelectionColumn = { key: 'selection', label: '', width: '44px' };

const historyColumns = [
    { key: 'previous_status', label: 'Previous Status', width: '145px' },
    { key: 'status_after_action', label: 'New Status', width: '145px' },
    { key: 'transaction_user', label: 'Action By', width: '130px' },
    { key: 'locked_at', label: 'Reserved At', width: '135px' },
    { key: 'expires_at', label: 'Expires At', width: '135px' },
    { key: 'unlocked_at', label: 'Ended At', width: '135px' },
    { key: 'transaction_created_at', label: 'Action Time', width: '135px' },
    { key: 'unlock_reason', label: 'End Reason', width: '130px' },
    ...detailColumns,
];

const Transactions = () => {
    const { showToast } = useToast();
    const { isAdmin } = useAuth();
    const [activeStatus, setActiveStatus] = useState('memo');
    const [reservations, setReservations] = useState([]);
    const [counts, setCounts] = useState({ memo: 0, hold: 0, confirm: 0 });
    const [page, setPage] = useState(1);
    const [meta, setMeta] = useState({ current_page: 1, last_page: 1, total: 0 });
    const [searchInput, setSearchInput] = useState('');
    const [search, setSearch] = useState('');
    const [loading, setLoading] = useState(false);
    const [pendingDiamonds, setPendingDiamonds] = useState([]);
    const [selectedReservationIds, setSelectedReservationIds] = useState([]);
    const [confirming, setConfirming] = useState(false);
    const [exporting, setExporting] = useState('');
    const [historyOpen, setHistoryOpen] = useState(false);
    const [historyLogs, setHistoryLogs] = useState([]);
    const [historyPage, setHistoryPage] = useState(1);
    const [historySearchInput, setHistorySearchInput] = useState('');
    const [historySearch, setHistorySearch] = useState('');
    const [historyMeta, setHistoryMeta] = useState({ current_page: 1, last_page: 1, total: 0 });
    const [historyLoading, setHistoryLoading] = useState(false);
    const [mediaPreview, setMediaPreview] = useState({ isOpen: false, type: 'image', url: '', title: '' });
    const reservationRequestId = useRef(0);
    const historyRequestId = useRef(0);
    const perPage = 25;

    const loadReservations = useCallback(async () => {
        const requestId = ++reservationRequestId.current;
        setLoading(true);
        try {
            const response = await diamondApi.reservations({
                status: activeStatus,
                search: search || undefined,
                page,
                per_page: perPage,
            });

            if (requestId === reservationRequestId.current) {
                const nextReservations = response.data || [];
                setReservations(nextReservations);
                const visibleIds = new Set(nextReservations.map((reservation) => reservation.encrypted_id));
                setSelectedReservationIds((selectedIds) => selectedIds.filter((id) => visibleIds.has(id)));
                setCounts(response.counts || { memo: 0, hold: 0, confirm: 0 });
                setMeta(response.meta || { current_page: page, last_page: 1, total: 0 });
            }
        } catch (error) {
            if (requestId === reservationRequestId.current) {
                showToast(error.response?.data?.message || 'Unable to load reservations.', 'error');
            }
        } finally {
            if (requestId === reservationRequestId.current) setLoading(false);
        }
    }, [activeStatus, page, perPage, search, showToast]);

    useEffect(() => { void loadReservations(); }, [loadReservations]);

    useEffect(() => {
        setSelectedReservationIds([]);
    }, [activeStatus, page, search]);

    useEffect(() => {
        const timeoutId = window.setTimeout(() => {
            const nextSearch = searchInput.trim();
            if (nextSearch !== search) {
                setPage(1);
                setSearch(nextSearch);
            }
        }, 250);

        return () => window.clearTimeout(timeoutId);
    }, [searchInput, search]);

    const loadHistory = useCallback(async () => {
        const requestId = ++historyRequestId.current;
        setHistoryLoading(true);
        try {
            const response = await diamondApi.transactions({
                page: historyPage,
                per_page: perPage,
                search: historySearch || undefined,
            });
            if (requestId !== historyRequestId.current) return;

            setHistoryLogs(response.data || []);
            const pagination = response.meta || response;
            setHistoryMeta({
                current_page: Number(pagination.current_page) || historyPage,
                last_page: Number(pagination.last_page) || 1,
                total: Number(pagination.total) || 0,
            });
        } catch (error) {
            if (requestId === historyRequestId.current) {
                showToast(error.response?.data?.message || 'Unable to load reservation history.', 'error');
            }
        } finally {
            if (requestId === historyRequestId.current) setHistoryLoading(false);
        }
    }, [historyPage, historySearch, perPage, showToast]);

    useEffect(() => {
        if (historyOpen) void loadHistory();
    }, [historyOpen, loadHistory]);

    useEffect(() => {
        const timeoutId = window.setTimeout(() => {
            const nextSearch = historySearchInput.trim();
            if (nextSearch !== historySearch) {
                setHistoryPage(1);
                setHistorySearch(nextSearch);
            }
        }, 250);

        return () => window.clearTimeout(timeoutId);
    }, [historySearchInput, historySearch]);

    const historyRows = useMemo(() => historyLogs.map(mapHistoryLog), [historyLogs]);

    const selectableReservations = activeStatus === 'confirm' ? [] : reservations;
    const allVisibleSelected = selectableReservations.length > 0
        && selectableReservations.every((reservation) => selectedReservationIds.includes(reservation.encrypted_id));

    const toggleReservationSelection = (encryptedId) => {
        setSelectedReservationIds((previous) => (
            previous.includes(encryptedId)
                ? previous.filter((id) => id !== encryptedId)
                : [...previous, encryptedId]
        ));
    };

    const toggleAllVisibleReservations = () => {
        const visibleIds = selectableReservations.map((reservation) => reservation.encrypted_id);
        setSelectedReservationIds((previous) => (
            allVisibleSelected
                ? previous.filter((id) => !visibleIds.includes(id))
                : [...new Set([...previous, ...visibleIds])]
        ));
    };

    const handleConfirmReservation = async () => {
        const diamondIds = pendingDiamonds.map((diamond) => diamond.encrypted_id).filter(Boolean);
        if (diamondIds.length === 0) return;

        setConfirming(true);
        try {
            const response = await diamondApi.confirmReservations(diamondIds);
            showToast(response.message || `Confirmed ${diamondIds.length} diamond(s).`, 'success');
            setPendingDiamonds([]);
            setSelectedReservationIds([]);
            setPage(1);
            setActiveStatus('confirm');
            if (historyOpen) void loadHistory();
        } catch (error) {
            showToast(error.response?.data?.message || 'Unable to confirm this diamond.', 'error');
            setPendingDiamonds([]);
            setSelectedReservationIds([]);
            await loadReservations();
        } finally {
            setConfirming(false);
        }
    };

    const handleExportReservations = async () => {
        const status = activeStatus;
        const searchTerm = searchInput.trim();
        setExporting('reservations');
        try {
            const response = await diamondApi.exportReservations({
                status,
                search: searchTerm || undefined,
                columns: reservationColumns.map(({ key, label }) => ({ key, label })),
            });
            downloadFileResponse(response, createExportFileName(`${status}-diamonds`));
            showToast(`${displayLabel(status)} diamond export downloaded.`, 'success');
        } catch (error) {
            showToast(await getDownloadErrorMessage(error, 'Unable to export diamonds.'), 'error');
        } finally {
            setExporting('');
        }
    };

    const handleExportHistory = async () => {
        const searchTerm = historySearchInput.trim();
        setExporting('history');
        try {
            const response = await diamondApi.exportTransactions({
                search: searchTerm || undefined,
                columns: historyColumns.map(({ key, label }) => ({ key, label })),
            });
            downloadFileResponse(response, createExportFileName('activity-history'));
            showToast('Activity history export downloaded.', 'success');
        } catch (error) {
            showToast(await getDownloadErrorMessage(error, 'Unable to export activity history.'), 'error');
        } finally {
            setExporting('');
        }
    };

    const renderDiamondValue = (row, column) => {
        if (column.key === 'status') {
            const label = displayLabel(row.status);
            return <span className={`status-badge status-${label.toLowerCase()}`}>{label}</span>;
        }
        if (column.key === 'locked_by_user_name') return row.locked_by_user_name || '-';
        if (column.key === 'locked_at' || column.key === 'lock_expires_at' || column.key === 'reportDate') {
            return formatParts(row[column.key]);
        }
        if (column.key === 'sourceName') return row.source_name || row.api_client_name || '-';
        if (column.key === 'weight') return <span className="numeric-cell">{formatWeight(row.weight)}</span>;
        if (['pricePerCt', 'totalPrice', 'rapPricePerCt'].includes(column.key)) {
            const base = row[column.key];
            if (base === null || base === undefined || base === '') return '-';
            const marked = !isAdmin && ['pricePerCt', 'totalPrice'].includes(column.key)
                ? Number(base) * (1 + Number(row.markup_percent || 0) / 100)
                : base;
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
            if (type === 'file') {
                return <a href={row[column.key]} target="_blank" rel="noopener noreferrer" className="media-preview-btn" title="View certificate">↗</a>;
            }
            return (
                <button
                    type="button"
                    className="media-preview-btn"
                    onClick={() => setMediaPreview({ isOpen: true, type, url: row[column.key], title: `${row.stockNo || 'Diamond'} - ${column.label}` })}
                    title={`View ${column.label}`}
                >
                    {type === 'image' ? <ImageIcon size={16} /> : type === 'video' ? <Video size={16} /> : <Play size={16} />}
                </button>
            );
        }
        if (column.key === 'DNA') {
            return row.encrypted_id
                ? <a href={`/inventory/dna/${encodeURIComponent(row.encrypted_id)}`} target="_blank" rel="noopener noreferrer" className="dna-view-link"><ExternalLink size={12} /><span>View DNA</span></a>
                : '-';
        }

        const value = row[column.key];
        return value === null || value === undefined || value === '' ? '-' : String(value);
    };

    const renderReservationValue = (row, column) => {
        return renderDiamondValue(row, column);
    };

    const renderHistoryValue = (row, column) => {
        if (column.key === 'previous_status' || column.key === 'status_after_action') {
            const label = displayLabel(row[column.key]);
            return <span className={`status-badge status-${label.toLowerCase()}`}>{label}</span>;
        }
        if (column.key === 'transaction_user') return row.transaction_user || 'System';
        if (['locked_at', 'expires_at', 'unlocked_at', 'transaction_created_at'].includes(column.key)) {
            return formatParts(column.key === 'transaction_created_at' ? row.created_at : row[column.key]);
        }
        if (column.key === 'unlock_reason') return row.unlock_reason ? displayLabel(row.unlock_reason) : '-';
        return renderDiamondValue(row, column);
    };

    const visibleReservationColumns = activeStatus === 'confirm'
        ? reservationColumns
        : [reservationSelectionColumn, ...reservationColumns];
    const pendingDescription = pendingDiamonds.length === 1
        ? `Move ${pendingDiamonds[0].stockNo || 'this diamond'} from ${displayLabel(pendingDiamonds[0].status)} to Confirm?`
        : `Move ${pendingDiamonds.length} ${displayLabel(activeStatus)} diamonds to Confirm?`;

    return (
        <Layout>
            <div className="transactions-page">
                <div className="transactions-heading">
                    <div>
                        <h1 className="table-title">Memo, Hold &amp; Confirm</h1>
                        <p>Manage active diamond reservations and move Memo or Hold records to Confirm.</p>
                    </div>
                    <button
                        type="button"
                        className="submit-button secondary reservation-history-toggle"
                        onClick={() => setHistoryOpen((open) => !open)}
                        aria-expanded={historyOpen}
                    >
                        <History size={17} />
                        {historyOpen ? 'Hide Activity History' : 'Activity History'}
                    </button>
                </div>

                <div className="reservation-management-panel">
                    <div className="reservation-toolbar">
                        <div className="reservation-tabs" role="tablist" aria-label="Reservation status">
                            {RESERVATION_TABS.map((tab) => (
                                <button
                                    key={tab.key}
                                    type="button"
                                    role="tab"
                                    aria-selected={activeStatus === tab.key}
                                    className={`reservation-tab ${activeStatus === tab.key ? 'active' : ''}`}
                                    onClick={() => {
                                        setActiveStatus(tab.key);
                                        setPage(1);
                                    }}
                                >
                                    <span>{tab.label}</span>
                                    <span className="reservation-tab-count">{Number(counts[tab.key] || 0).toLocaleString()}</span>
                                </button>
                            ))}
                        </div>
                        <div className="reservation-tools">
                            <label className="reservation-search">
                                <Search size={17} aria-hidden="true" />
                                <input
                                    type="search"
                                    value={searchInput}
                                    onChange={(event) => setSearchInput(event.target.value)}
                                    placeholder="Search stock or report number"
                                    aria-label="Search reservations"
                                />
                            </label>
                            <button type="button" className="submit-button secondary reservation-refresh" onClick={() => void loadReservations()} disabled={loading}>
                                <RefreshCw size={16} className={loading ? 'spin' : ''} />
                                Refresh
                            </button>
                            <button
                                type="button"
                                className="submit-button secondary reservation-export-button"
                                onClick={() => void handleExportReservations()}
                                disabled={loading || Boolean(exporting)}
                            >
                                <FileSpreadsheet size={16} />
                                {exporting === 'reservations' ? 'Preparing Excel…' : 'Export Excel'}
                            </button>
                        </div>
                    </div>

                    <div className={`table-container transactions-table-container reservation-table-container${meta.total > 0 && meta.total <= perPage ? ' reservation-table-container-short' : ''}`}>
                        <div className="transactions-table-scroll">
                            <table className="data-table transactions-table reservation-table">
                                <thead>
                                    <tr>
                                        {visibleReservationColumns.map((column) => (
                                            <th
                                                key={column.key}
                                                className={column.key === 'selection' ? 'reservation-select-cell reservation-select-head' : undefined}
                                                style={{ width: column.width }}
                                            >
                                                {column.key === 'selection' ? (
                                                    <input
                                                        type="checkbox"
                                                        checked={allVisibleSelected}
                                                        onChange={toggleAllVisibleReservations}
                                                        disabled={selectableReservations.length === 0 || loading || confirming}
                                                        aria-label="Select all visible reservations"
                                                    />
                                                ) : column.label}
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {loading ? (
                                        <tr><td colSpan={visibleReservationColumns.length} className="transactions-loading"><Loader2 size={20} className="spin" /> Loading {displayLabel(activeStatus)} reservations…</td></tr>
                                    ) : reservations.length === 0 ? (
                                        <tr><td colSpan={visibleReservationColumns.length} className="transactions-loading">No active {displayLabel(activeStatus)} reservations found.</td></tr>
                                    ) : reservations.map((row) => (
                                        <tr key={row.encrypted_id}>
                                            {visibleReservationColumns.map((column) => (
                                                <td
                                                    key={column.key}
                                                    className={column.key === 'selection' ? 'reservation-select-cell reservation-select-body' : undefined}
                                                    title={typeof row[column.key] === 'string' && row[column.key].length > 20 ? row[column.key] : undefined}
                                                >
                                                    {column.key === 'selection' ? (
                                                        <input
                                                            type="checkbox"
                                                            checked={selectedReservationIds.includes(row.encrypted_id)}
                                                            onChange={() => toggleReservationSelection(row.encrypted_id)}
                                                            disabled={loading || confirming}
                                                            aria-label={`Select ${row.stockNo || 'diamond'} for confirmation`}
                                                        />
                                                    ) : renderReservationValue(row, column)}
                                                </td>
                                            ))}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <Pagination
                            currentPage={meta.current_page || page}
                            totalPages={meta.last_page || 1}
                            totalItems={meta.total || 0}
                            perPage={perPage}
                            onPageChange={setPage}
                            onPerPageChange={() => {}}
                            loading={loading}
                            showPerPage={false}
                            showInfo
                            showQuickJump
                        />
                        {activeStatus !== 'confirm' && (
                            <div className="reservation-selection-bar" role="region" aria-label="Selected reservation actions">
                                <span className="inventory-selection-count">{selectedReservationIds.length} selected</span>
                                <div className="inventory-selection-actions">
                                    <button
                                        type="button"
                                        className="submit-button reservation-confirm-selected"
                                        onClick={() => setPendingDiamonds(selectableReservations.filter((reservation) => selectedReservationIds.includes(reservation.encrypted_id)))}
                                        disabled={confirming || loading || selectedReservationIds.length === 0}
                                    >
                                        {confirming ? 'Confirming…' : `Confirm selected${selectedReservationIds.length ? ` (${selectedReservationIds.length})` : ''}`}
                                    </button>
                                    <button
                                        type="button"
                                        className="filter-clear-btn inventory-clear-selection"
                                        onClick={() => setSelectedReservationIds([])}
                                        disabled={confirming || selectedReservationIds.length === 0}
                                    >
                                        Clear
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {historyOpen && (
                    <section className="reservation-history-panel" aria-label="Reservation activity history">
                        <div className="reservation-history-heading">
                            <div>
                                <h2>Activity History</h2>
                                <p>Each row shows the diamond’s previous status and the new status after the action.</p>
                            </div>
                            <div className="reservation-history-tools">
                                <label className="reservation-history-search">
                                    <Search size={17} aria-hidden="true" />
                                    <input
                                        type="search"
                                        value={historySearchInput}
                                        onChange={(event) => setHistorySearchInput(event.target.value)}
                                        placeholder="Search all activity fields"
                                        aria-label="Search all activity fields"
                                    />
                                </label>
                                <button type="button" className="submit-button secondary reservation-refresh" onClick={() => void loadHistory()} disabled={historyLoading}>
                                    <RefreshCw size={16} className={historyLoading ? 'spin' : ''} />
                                    Refresh
                                </button>
                                <button
                                    type="button"
                                    className="submit-button secondary reservation-export-button"
                                    onClick={() => void handleExportHistory()}
                                    disabled={historyLoading || Boolean(exporting)}
                                >
                                    <FileSpreadsheet size={16} />
                                    {exporting === 'history' ? 'Preparing Excel…' : 'Export Excel'}
                                </button>
                            </div>
                        </div>
                        <div className="table-container transactions-table-container reservation-history-table-container">
                            <div className="transactions-table-scroll">
                                <table className="data-table transactions-table reservation-history-table">
                                    <thead><tr>{historyColumns.map((column) => <th key={column.key} style={{ width: column.width }}>{column.label}</th>)}</tr></thead>
                                    <tbody>
                                        {historyLoading ? (
                                            <tr><td colSpan={historyColumns.length} className="transactions-loading"><Loader2 size={20} className="spin" /> Loading activity…</td></tr>
                                        ) : historyRows.length === 0 ? (
                                            <tr><td colSpan={historyColumns.length} className="transactions-loading">No reservation history found.</td></tr>
                                        ) : historyRows.map((row) => (
                                            <tr key={row.id}>
                                                {historyColumns.map((column) => (
                                                    <td key={column.key} title={typeof row[column.key] === 'string' && row[column.key].length > 20 ? row[column.key] : undefined}>
                                                        {renderHistoryValue(row, column)}
                                                    </td>
                                                ))}
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                            <Pagination
                                currentPage={historyMeta.current_page || historyPage}
                                totalPages={historyMeta.last_page || 1}
                                totalItems={historyMeta.total || 0}
                                perPage={perPage}
                                onPageChange={setHistoryPage}
                                onPerPageChange={() => {}}
                                loading={historyLoading}
                                showPerPage={false}
                                showInfo
                                showQuickJump
                            />
                        </div>
                    </section>
                )}
            </div>

            <MediaPreviewModal isOpen={mediaPreview.isOpen} onClose={() => setMediaPreview((current) => ({ ...current, isOpen: false }))} media={mediaPreview} />
            <ConfirmModal
                isOpen={pendingDiamonds.length > 0}
                onClose={() => setPendingDiamonds([])}
                onConfirm={handleConfirmReservation}
                title={`Confirm ${pendingDiamonds.length} diamond${pendingDiamonds.length === 1 ? '' : 's'}?`}
                message={pendingDescription}
                confirmText={pendingDiamonds.length === 1 ? 'Confirm' : `Confirm ${pendingDiamonds.length}`}
                loading={confirming}
            />
        </Layout>
    );
};

export default Transactions;
