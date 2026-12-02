import api from './axiosClient';

const usersApi = {
    list: async () => (await api.get('/users', { params: { per_page: 100 } })).data,
    catalog: async () => (await api.get('/permissions/catalog')).data,
    permissions: async (id) => (await api.get(`/users/${encodeURIComponent(id)}/permissions`)).data,
    updatePermissions: async (id, permissions) => (await api.put(`/users/${encodeURIComponent(id)}/permissions`, { permissions })).data,
};

export default usersApi;
