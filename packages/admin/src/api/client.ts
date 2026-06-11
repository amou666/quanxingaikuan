import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('fashion_admin_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    if (error.response?.status === 401 || error.response?.status === 403) {
      localStorage.removeItem('fashion_admin_token');
      window.dispatchEvent(new Event('fashion_admin_auth_failed'));
    }
    return Promise.reject(error.response?.data || error);
  },
);

export default api;

export const login = (phone: string, code: string) =>
  api.post('/auth/login', { phone, code });

// Admin APIs
export const getDashboard = () => api.get('/admin/dashboard');
export const getUsers = (params?: any) => api.get('/admin/users', { params });
export const addPoints = (userId: string, amount: number) =>
  api.post(`/admin/users/${userId}/points`, { amount });
export const getTasks = (params?: any) => api.get('/admin/tasks', { params });
export const getImages = (params?: any) => api.get('/admin/images', { params });
export const getModels = () => api.get('/admin/models');
export const updateModel = (id: string, data: any) => api.patch(`/admin/models/${id}`, data);

// Options Config
export const getOptions = (type?: string) => api.get('/admin/options', { params: type ? { type } : {} });
export const createOption = (data: any) => api.post('/admin/options', data);
export const updateOption = (id: string, data: any) => api.patch(`/admin/options/${id}`, data);
export const deleteOption = (id: string) => api.delete(`/admin/options/${id}`);
export const seedOptions = () => api.post('/admin/options/seed');

// Feature Pricing
export const getFeaturePricing = () => api.get('/admin/feature-pricing');
export const updateFeaturePricing = (data: any) => api.patch('/admin/feature-pricing', data);
export const deleteFeaturePricing = (featureKey: string) => api.delete(`/admin/feature-pricing/${featureKey}`);
