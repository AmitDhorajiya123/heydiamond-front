import api from './axiosClient';

export const importsApi = {
    list: async (params = {}) => {
        const response = await api.get('/imports', { params });
        return response.data;
    },

    get: async (encryptedId) => {
        const response = await api.get(`/imports/${encodeURIComponent(encryptedId)}`);
        return response.data;
    },

    upload: async (file) => {
        const formData = new FormData();
        formData.append('file', file);

        const response = await api.post('/imports', formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
        });
        return response.data;
    },

    remove: async (encryptedId) => {
        const response = await api.delete(`/imports/${encodeURIComponent(encryptedId)}`);
        return response.data;
    },

    /**
     * Download processed or failed rows as a dynamically generated .xlsx file.
     * `type` is either "processed" or "failed".
     */
    downloadExport: async (encryptedId, type) => {
        const response = await api.get(
            `/imports/${encodeURIComponent(encryptedId)}/export/${encodeURIComponent(type)}`,
            { responseType: 'blob' }
        );
        return response;
    },
};

export default importsApi;
