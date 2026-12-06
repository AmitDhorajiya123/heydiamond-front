import React, { useCallback, useEffect, useState } from 'react';
import {
    AlertCircle,
    CheckCircle2,
    Clock,
    CalendarClock,
    Download,
    FileSpreadsheet,
    Loader2,
    UploadCloud,
} from 'lucide-react';
import importsApi from '../apis/imports';
import { useToast } from '../context/ToastContext';
import { getIndianDateTimeParts } from '../utils/dateTime';
import { getStoredUser, isAdmin } from '../utils/authStorage';

const ACTIVE_STATUSES = ['uploaded', 'parsing', 'processing'];

const parseFilename = (disposition) => {
    if (!disposition) return null;

    const utf8 = /filename\*=UTF-8''([^;]+)/i.exec(disposition);
    if (utf8) {
        try {
            return decodeURIComponent(utf8[1]);
        } catch {
            return utf8[1];
        }
    }

    const simple = /filename="?([^";]+)"?/i.exec(disposition);
    return simple ? simple[1] : null;
};

const readBlobError = async (err) => {
    const data = err?.response?.data;

    if (data instanceof Blob) {
        try {
            const text = await data.text();
            const parsed = JSON.parse(text);
            return parsed?.message || null;
        } catch {
            return null;
        }
    }

    return err?.response?.data?.message || err?.message || null;
};

const StatusPill = ({ status }) => {
    const label = status || 'uploaded';
    const Icon = label === 'completed' ? CheckCircle2 : label === 'failed' ? AlertCircle : Clock;

    return (
        <span className={`import-status-pill import-status-${label}`}>
            <Icon size={12} /> {label}
        </span>
    );
};

const getImportReason = (message) => {
    if (!message) return '—';

    if (/Duplicate (CSV|spreadsheet) column/i.test(message)) {
        return 'Column format not matched: duplicate column.';
    }

    if (/Unsupported (CSV|spreadsheet) column/i.test(message)) {
        return 'Column format not matched: unsupported column.';
    }

    if (/format is incomplete|missing required column/i.test(message)) {
        return 'Column format not matched: required column missing.';
    }

    if (/has \d+ columns; expected exactly/i.test(message)) {
        return 'Column count not matched in a data row.';
    }

    if (/Stock ID|stockNo/i.test(message)) {
        return 'Stock ID is missing or invalid.';
    }

    if (/missing from storage|Unable to read|no header/i.test(message)) {
        return 'Import file cannot be read.';
    }

    if (/stale/i.test(message)) {
        return 'Import stopped because it was inactive too long.';
    }

    if (/Parse failed/i.test(message)) {
        return 'Import file parsing failed.';
    }

    if (/Process failed/i.test(message)) {
        return 'Import processing failed.';
    }

    return message.replace(/^(Parse|Process) failed:\s*/i, '');
};

const DateTimeCell = ({ value, icon: Icon }) => {
    if (!value) {
        return (
            <span className="import-time-cell import-time-empty">
                <Icon size={13} />
                <span>—</span>
            </span>
        );
    }

    const parts = getIndianDateTimeParts(value, { seconds: true });
    if (!parts || typeof parts === 'string') return <span>-</span>;
    const { date: dateText, time: timeText } = parts;

    return (
        <span className="import-time-cell">
            <Icon size={14} />
            <span className="import-time-values">
                <span>{dateText}</span>
                <span>{timeText}</span>
            </span>
        </span>
    );
};

const ImportPanel = () => {
    const { showToast } = useToast();
    const isAdminUser = isAdmin(getStoredUser());

    const [items, setItems] = useState([]);
    const [meta, setMeta] = useState({ current_page: 1, last_page: 1, total: 0 });
    const [page, setPage] = useState(1);
    const [loading, setLoading] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [file, setFile] = useState(null);
    const [uploadError, setUploadError] = useState('');
    const [downloading, setDownloading] = useState({});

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

    useEffect(() => {
        fetchImports(1);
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

    const handleDownload = async (item, type) => {
        const key = `${item.encrypted_id}:${type}`;
        setDownloading((prev) => ({ ...prev, [key]: true }));

        try {
            const res = await importsApi.downloadExport(item.encrypted_id, type);
            const contentType =
                res.headers?.['content-type']
                || 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
            const blob = new Blob([res.data], { type: contentType });
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');

            link.href = url;
            link.download =
                parseFilename(res.headers?.['content-disposition'])
                || `${item.original_filename?.replace(/\.csv$/i, '') || 'import'}-${type}.csv`;

            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(url);

            showToast(`Downloading ${type} rows.`, 'success');
        } catch (err) {
            const message = (await readBlobError(err)) || 'Failed to download the Excel file.';
            showToast(message, 'error');
        } finally {
            setDownloading((prev) => {
                const next = { ...prev };
                delete next[key];
                return next;
            });
        }
    };

    const handleUpload = async (event) => {
        event.preventDefault();
        setUploadError('');

        if (!file) {
            setUploadError('Please choose a CSV or Excel (.xlsx) file.');
            return;
        }

        setUploading(true);

        try {
            const res = await importsApi.upload(file);
            showToast(res?.message || 'Import file uploaded successfully.', 'success');
            setFile(null);
            event.target.reset();
            setPage(1);
            await fetchImports(1);
        } catch (err) {
            const message = err?.response?.data?.message || err?.message || 'Failed to upload import file.';
            setUploadError(message);
            showToast(message, 'error');
        } finally {
            setUploading(false);
        }
    };

    return (
        <>
            <div className="table-header">
                <h1 className="table-title">CSV &amp; Excel Import</h1>
            </div>

            {!isAdminUser && (
            <form className="import-upload-card" onSubmit={handleUpload}>
                <div className="import-upload-icon">
                    <UploadCloud size={22} />
                </div>
                <div className="import-upload-fields">
                    <div className="form-group">
                        <label className="form-label">CSV or Excel File <span className="required">*</span></label>
                        <input
                            type="file"
                            accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                            className="form-input"
                            onChange={(e) => {
                                setFile(e.target.files?.[0] || null);
                                setUploadError('');
                            }}
                        />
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
                            Upload File
                        </>
                    )}
                </button>
                {uploadError && (
                    <div className="import-upload-error">
                        <AlertCircle size={14} /> {uploadError}
                    </div>
                )}
                <p className="import-upload-hint">
                    Upload a <strong>.csv</strong> or <strong>.xlsx</strong> file (the first worksheet is imported). Legacy <strong>.xls</strong> workbooks are not supported; save them as .xlsx or CSV first.
                </p>
            </form>
            )}
            <div className="table-container">
                <div style={{ overflowX: 'auto' }}>
                    <table className="data-table import-table">
                        <thead>
                            <tr>
                                <th>Sr No.</th>
                                <th>File</th>
                                <th>Uploaded By</th>
                                <th>Rows</th>
                                <th>Processed</th>
                                <th>Failed</th>
                                <th>Status</th>
                                <th>Reason</th>
                                <th>Uploaded At</th>
                                <th>Completed At</th>
                            </tr>
                        </thead>
                        <tbody>
                            {items.map((item, index) => (
                                <tr key={item.encrypted_id}>
                                    <td className="import-sr-number">{((meta.current_page - 1) * (meta.per_page || 10)) + index + 1}</td>
                                    <td>
                                        <div className="import-file-cell">
                                            <FileSpreadsheet size={15} />
                                            <span title={item.original_filename}>{item.original_filename}</span>
                                        </div>
                                    </td>
                                    <td>{item.user_name || 'ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â'}</td>
                                    <td>{item.row_count}</td>
                                    <td>
                                        {item.processed_count > 0 ? (
                                            <button
                                                className="download-button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    handleDownload(item, 'processed');
                                                }}
                                                disabled={downloading[`${item.encrypted_id}:processed`]}
                                                title="Download processed rows as Excel"
                                            >
                                                {downloading[`${item.encrypted_id}:processed`] ? (
                                                    <Loader2 size={12} className="spin" />
                                                ) : (
                                                    <Download size={12} />
                                                )}
                                                {item.processed_count}
                                            </button>
                                        ) : (
                                            <span style={{ color: '#999' }}>{item.processed_count}</span>
                                        )}
                                    </td>
                                    <td>
                                        {item.failed_count > 0 ? (
                                            <button
                                                className="download-button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    handleDownload(item, 'failed');
                                                }}
                                                disabled={downloading[`${item.encrypted_id}:failed`]}
                                                title="Download failed rows as Excel"
                                            >
                                                {downloading[`${item.encrypted_id}:failed`] ? (
                                                    <Loader2 size={12} className="spin" />
                                                ) : (
                                                    <Download size={12} />
                                                )}
                                                {item.failed_count}
                                            </button>
                                        ) : (
                                            <span style={{ color: '#999' }}>{item.failed_count}</span>
                                        )}
                                    </td>
                                    <td><StatusPill status={item.status} /></td>
                                    <td>
                                        {item.error_message ? (
                                            <span
                                                className="import-error-reason"
                                                title={item.error_message}
                                            >
                                                <AlertCircle size={13} />
                                                {getImportReason(item.error_message)}
                                            </span>
                                        ) : (
                                            <span className="import-empty-reason">—</span>
                                        )}
                                    </td>
                                    <td><DateTimeCell value={item.created_at} icon={CalendarClock} /></td>
                                    <td><DateTimeCell value={item.completed_at} icon={CheckCircle2} /></td>
                                </tr>
                            ))}
                            {!loading && items.length === 0 && (
                                <tr>
                                    <td colSpan="10" style={{ textAlign: 'center', padding: '24px' }}>
                                        No CSV imports yet.
                                    </td>
                                </tr>
                            )}
                            {loading && items.length === 0 && (
                                <tr>
                                    <td colSpan="10" style={{ textAlign: 'center', padding: '24px' }}>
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

        </>
    );
};

export default ImportPanel;
