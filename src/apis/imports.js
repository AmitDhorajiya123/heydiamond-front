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

    upload: async (file, apiClientEncryptedId) => {
        const formData = new FormData();
        formData.append('file', file);

        if (apiClientEncryptedId) {
            formData.append('api_client_encrypted_id', apiClientEncryptedId);
        }

        const response = await api.post('/imports', formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
        });
        return response.data;
    },

    parse: async (encryptedId) => {
        const response = await api.post(`/imports/${encodeURIComponent(encryptedId)}/parse`);
        return response.data;
    },

    process: async (encryptedId) => {
        const response = await api.post(`/imports/${encodeURIComponent(encryptedId)}/process`);
        return response.data;
    },

    remove: async (encryptedId) => {
        const response = await api.delete(`/imports/${encodeURIComponent(encryptedId)}`);
        return response.data;
    },
};

export default importsApi;
