import React, { useCallback, useEffect, useState } from 'react';
import {
    AlertCircle,
    CheckCircle2,
    Clock,
    Eye,
    FileSpreadsheet,
    Loader2,
    Play,
    RefreshCw,
    Trash2,
    UploadCloud,
    X,
} from 'lucide-react';
import importsApi from '../apis/imports';
import diamondApi from '../apis/diamond';
import { useToast } from '../context/ToastContext';

const ACTIVE_STATUSES = ['uploaded', 'parsing', 'processing'];

const StatusPill = ({ status }) => {
    const label = status || 'uploaded';
    const Icon = label === 'completed' ? CheckCircle2 : label === 'failed' ? AlertCircle : Clock;

    return (
        <span className={`import-status-pill import-status-${label}`}>
            <Icon size={12} /> {label}
        </span>
    );
};

const ImportPanel = () => {
    const { showToast } = useToast();

    const [items, setItems] = useState([]);
    const [meta, setMeta] = useState({ current_page: 1, last_page: 1, total: 0 });
    const [page, setPage] = useState(1);
    const [loading, setLoading] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [busyId, setBusyId] = useState(null);
    const [file, setFile] = useState(null);
    const [clientId, setClientId] = useState('');
    const [clients, setClients] = useState([]);
    const [uploadError, setUploadError] = useState('');
    const [detail, setDetail] = useState(null);
    const [detailLoading, setDetailLoading] = useState(false);
    const [deleteTarget, setDeleteTarget] = useState(null);

    const fetchImports = useCallback(async (targetPage = page, quiet = false) => {
        if (!quiet) setLoading(true);

        try {
            const res = await importsApi.list({ page: targetPage, per_page: 10 });

            // importsApi already unwraps axios response.data, so `res.data`
            // is the import array itself.
            setItems(Array.isArray(res?.data) ? res.data : []);
            setMeta(res?.meta || { current_page: targetPage, last_page: 1, total: 0 });
        } catch (err) {
            if (!quiet) {
                const message = err?.response?.data?.message || err?.message || 'Failed to load imports.';
                showToast(message, 'error');
            }
        } finally {
            if (!quiet) setLoading(false);
        }
    }, [page, showToast]);

    const fetchClients = useCallback(async () => {
        try {
            const response = await diamondApi.apiClients();
            let payload = response;

            if (response?.data && typeof response.data === 'object' && !Array.isArray(response.data)) {
                payload = response.data;
            }

            setClients(Array.isArray(payload) ? payload : (Array.isArray(payload?.data) ? payload.data : []));
        } catch {
            // The client selector is optional ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â ignore failures here.
        }
    }, []);

    useEffect(() => {
        fetchImports(1);
        fetchClients();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const hasActive = items.some((item) => ACTIVE_STATUSES.includes(item.status));

    useEffect(() => {
        if (!hasActive) return undefined;

        const timer = setInterval(() => {
            fetchImports(page, true);
        }, 5000);

        return () => clearInterval(timer);
    }, [hasActive, page, fetchImports]);

    const handleUpload = async (event) => {
        event.preventDefault();
        setUploadError('');

        if (!file) {
            setUploadError('Please choose a .csv file.');
            return;
        }

        setUploading(true);

        try {
            const res = await importsApi.upload(file, clientId || undefined);
            showToast(res?.message || 'CSV uploaded successfully.', 'success');
            setFile(null);
            event.target.reset();
            setPage(1);
            await fetchImports(1);
        } catch (err) {
            const message = err?.response?.data?.message || err?.message || 'Failed to upload CSV.';
            setUploadError(message);
            showToast(message, 'error');
        } finally {
            setUploading(false);
        }
    };

    const handleAction = async (action, item) => {
        setBusyId(item.encrypted_id);

        try {
            const res = action === 'parse'
                ? await importsApi.parse(item.encrypted_id)
                : await importsApi.process(item.encrypted_id);

            showToast(res?.message || `${action} completed.`, 'success');
            await fetchImports(page);
        } catch (err) {
            const message = err?.response?.data?.message || err?.message || `Failed to ${action} import.`;
            showToast(message, 'error');
        } finally {
            setBusyId(null);
        }
    };

    const openDetail = async (item) => {
        setDetailLoading(true);
        setDetail({ item });

        try {
            const res = await importsApi.get(item.encrypted_id);
            setDetail({ item: res?.data || item });
        } catch (err) {
            showToast(err?.response?.data?.message || 'Failed to load import details.', 'error');
        } finally {
            setDetailLoading(false);
        }
    };

    const handleDelete = async () => {
        if (!deleteTarget) return;

        setBusyId(deleteTarget.encrypted_id);

        try {
            await importsApi.remove(deleteTarget.encrypted_id);
            showToast('Import deleted.', 'success');
            setDeleteTarget(null);
            await fetchImports(page);
        } catch (err) {
            showToast(err?.response?.data?.message || 'Failed to delete import.', 'error');
        } finally {
            setBusyId(null);
        }
    };

    return (
        <>
            <div className="table-header">
                <h1 className="table-title">CSV Import</h1>
                <div className="table-actions">
                    <button className="submit-button secondary" onClick={() => fetchImports(page)} disabled={loading}>
                        <RefreshCw size={15} className={loading ? 'spin' : ''} style={{ marginRight: '8px' }} />
                        Refresh
                    </button>
                </div>
            </div>

            <form className="import-upload-card" onSubmit={handleUpload}>
                <div className="import-upload-icon">
                    <UploadCloud size={22} />
                </div>
                <div className="import-upload-fields">
                    <div className="form-group">
                        <label className="form-label">CSV File <span className="required">*</span></label>
                        <input
                            type="file"
                            accept=".csv,text/csv"
                            className="form-input"
                            onChange={(e) => {
                                setFile(e.target.files?.[0] || null);
                                setUploadError('');
                            }}
                        />
                    </div>
                    <div className="form-group">
                        <label className="form-label">API Client (optional)</label>
                        <select
                            className="form-input"
                            value={clientId}
                            onChange={(e) => setClientId(e.target.value)}
                        >
                            <option value="">No client</option>
                            {clients.map((client) => (
                                <option key={client.encrypted_id} value={client.encrypted_id}>
                                    {client.name}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>
                <button type="submit" className="submit-button" disabled={uploading}>
                    {uploading ? (
                        <>
                            <Loader2 size={15} className="spin" style={{ marginRight: '8px' }} />
                            Uploading...
                        </>
                    ) : (
                        <>
                            <UploadCloud size={15} style={{ marginRight: '8px' }} />
                            Upload CSV
                        </>
                    )}
                </button>
                {uploadError && (
                    <div className="import-upload-error">
                        <AlertCircle size={14} /> {uploadError}
                    </div>
                )}
                <p className="import-upload-hint">
                    Upload only real <strong>.csv</strong> files. Excel workbooks (.xls/.xlsx) are rejected ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â export them as CSV first.
                </p>
            </form>

            <div className="table-container">
                <div style={{ overflowX: 'auto' }}>
                    <table className="data-table import-table">
                        <thead>
                            <tr>
                                <th>File</th>
                                <th>API Client</th>
                                <th>Rows</th>
                                <th>Processed</th>
                                <th>Failed</th>
                                <th>Status</th>
                                <th>Uploaded</th>
                                <th style={{ width: '220px' }}>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {items.map((item) => (
                                <tr key={item.encrypted_id}>
                                    <td>
                                        <div className="import-file-cell">
                                            <FileSpreadsheet size={15} />
                                            <span title={item.original_filename}>{item.original_filename}</span>
                                        </div>
                                    </td>
                                    <td>{item.api_client_name || 'ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â'}</td>
                                    <td>{item.row_count}</td>
                                    <td>{item.processed_count}</td>
                                    <td style={{ color: item.failed_count ? '#d93025' : undefined }}>
                                        {item.failed_count}
                                    </td>
                                    <td><StatusPill status={item.status} /></td>
                                    <td style={{ fontSize: 11 }}>
                                        {item.created_at ? new Date(item.created_at).toLocaleString() : 'ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â'}
                                    </td>
                                    <td>
                                        <div className="import-actions">
                                            <button
                                                className="action-btn"
                                                disabled={busyId === item.encrypted_id || !['uploaded', 'parsed', 'failed'].includes(item.status)}
                                                onClick={() => handleAction('parse', item)}
                                                title="Stage CSV rows into import_items"
                                            >
                                                Parse
                                            </button>
                                            <button
                                                className="action-btn"
                                                disabled={busyId === item.encrypted_id || !['parsed', 'processing', 'failed'].includes(item.status)}
                                                onClick={() => handleAction('process', item)}
                                                title="Push staged rows into diamonds"
                                            >
                                                <Play size={13} /> Process
                                            </button>
                                            <button
                                                className="action-btn"
                                                onClick={() => openDetail(item)}
                                                title="View import details"
                                            >
                                                <Eye size={13} />
                                            </button>
                                            <button
                                                className="action-btn"
                                                style={{ color: '#d93025' }}
                                                disabled={busyId === item.encrypted_id}
                                                onClick={() => setDeleteTarget(item)}
                                                title="Delete import"
                                            >
                                                <Trash2 size={13} />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                            {!loading && items.length === 0 && (
                                <tr>
                                    <td colSpan="8" style={{ textAlign: 'center', padding: '24px' }}>
                                        No CSV imports yet.
                                    </td>
                                </tr>
                            )}
                            {loading && items.length === 0 && (
                                <tr>
                                    <td colSpan="8" style={{ textAlign: 'center', padding: '24px' }}>
                                        Loading...
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>

                {(meta.last_page || 1) > 1 && (
                    <div className="import-pagination">
                        <button
                            className="submit-button secondary"
                            disabled={page <= 1}
                            onClick={() => { setPage(page - 1); fetchImports(page - 1); }}
                        >
                            Previous
                        </button>
                        <span>Page {meta.current_page} of {meta.last_page} Ãƒâ€šÃ‚Â· {meta.total} imports</span>
                        <button
                            className="submit-button secondary"
                            disabled={page >= meta.last_page}
                            onClick={() => { setPage(page + 1); fetchImports(page + 1); }}
                        >
                            Next
                        </button>
                    </div>
                )}
            </div>

            {detail && (
                <div className="modal-overlay" onClick={() => !detailLoading && setDetail(null)}>
                    <div className="modal-container modal-wide" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2 className="modal-title">Import Details</h2>
                            <button type="button" className="modal-close" onClick={() => setDetail(null)}>
                                <X size={20} />
                            </button>
                        </div>
                        <div className="modal-body">
                            {detailLoading ? (
                                <div style={{ textAlign: 'center', padding: '24px' }}>
                                    <Loader2 size={20} className="spin" /> Loading...
                                </div>
                            ) : (
                                <>
                                    <p><strong>File:</strong> {detail.item.original_filename}</p>
                                    <p><strong>Status:</strong> <StatusPill status={detail.item.status} /></p>
                                    <p>
                                        <strong>Rows:</strong> {detail.item.row_count} &nbsp;Ãƒâ€šÃ‚Â·&nbsp;
                                        <strong>Processed:</strong> {detail.item.processed_count} &nbsp;Ãƒâ€šÃ‚Â·&nbsp;
                                        <strong>Failed:</strong> {detail.item.failed_count}
                                    </p>
                                    {detail.item.error_message && (
                                        <p className="import-upload-error">{detail.item.error_message}</p>
                                    )}
                                    {detail.item.recent_rows?.length > 0 && (
                                        <>
                                            <h4 style={{ margin: '16px 0 8px' }}>First staged rows (real columns)</h4>
                                            <div style={{ overflowX: 'auto' }}>
                                                <table className="import-preview-table">
                                                    <thead>
                                                        <tr>
                                                            <th>Row</th>
                                                            <th>Stock No</th>
                                                            <th>Lab</th>
                                                            <th>Shape</th>
                                                            <th>Carat</th>
                                                            <th>Color</th>
                                                            <th>Clarity</th>
                                                            <th>Pr/Ct</th>
                                                            <th>Amount</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {detail.item.recent_rows.map((row) => (
                                                            <tr key={row.row_number}>
                                                                <td>{row.row_number}</td>
                                                                <td>{row.stock_no}</td>
                                                                <td>{row.lab}</td>
                                                                <td>{row.shape}</td>
                                                                <td>{row.carat}</td>
                                                                <td>{row.color}</td>
                                                                <td>{row.clarity}</td>
                                                                <td>{row.price_per_ct}</td>
                                                                <td>{row.amount}</td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>
                                        </>
                                    )}
                                    {detail.item.recent_errors?.length > 0 && (
                                        <>
                                            <h4 style={{ margin: '16px 0 8px' }}>Recent row errors</h4>
                                            <div className="import-error-list">
                                                {detail.item.recent_errors.map((error) => (
                                                    <div key={error.row_number}>
                                                        <strong>Row {error.row_number}:</strong> {error.error}
                                                    </div>
                                                ))}
                                            </div>
                                        </>
                                    )}
                                </>
                            )}
                        </div>
                        <div className="modal-footer">
                            <button type="button" className="submit-button secondary" onClick={() => setDetail(null)}>
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {deleteTarget && (
                <div className="modal-overlay" onClick={() => !busyId && setDeleteTarget(null)}>
                    <div className="modal-container modal-confirm" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2 className="modal-title">Delete Import</h2>
                            <button type="button" className="modal-close" onClick={() => setDeleteTarget(null)}>
                                <X size={20} />
                            </button>
                        </div>
                        <div className="modal-body">
                            <p style={{ margin: 0, lineHeight: '1.5' }}>
                                Delete <strong>{deleteTarget.original_filename}</strong> and all of its staged rows?
                                Diamonds already imported into the main table will not be removed.
                            </p>
                        </div>
                        <div className="modal-footer">
                            <button type="button" className="submit-button secondary" onClick={() => setDeleteTarget(null)}>
                                Cancel
                            </button>
                            <button type="button" className="submit-button danger" onClick={handleDelete} disabled={!!busyId}>
                                {busyId ? <Loader2 size={16} className="spin" /> : 'Delete'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
};

export default ImportPanel;
