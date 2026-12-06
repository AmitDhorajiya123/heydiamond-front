export const downloadFileResponse = (response, fallbackName) => {
    const disposition = response.headers?.['content-disposition'] || '';
    const encodedName = disposition.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
    const plainName = disposition.match(/filename="?([^";]+)"?/i)?.[1];
    const fileName = encodedName ? decodeURIComponent(encodedName) : (plainName || fallbackName);
    const blob = response.data instanceof Blob
        ? response.data
        : new Blob([response.data], { type: response.headers?.['content-type'] });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
};

export const createExportFileName = (baseName) => {
    const date = new Date().toISOString().slice(0, 10);
    return `${baseName}-${date}.xlsx`;
};

export const getDownloadErrorMessage = async (error, fallback) => {
    const data = error.response?.data;
    if (data instanceof Blob) {
        try {
            const payload = JSON.parse(await data.text());
            if (payload.message) return payload.message;
        } catch {
            // Keep the caller's useful fallback for non-JSON responses.
        }
    }
    return data?.message || error.message || fallback;
};
