import axios from 'axios';

const rawEnvBase = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
const isRemoteBrowser =
  typeof window !== 'undefined' &&
  !['localhost', '127.0.0.1', '::1'].includes(window.location.hostname);

const API_BASE_URL =
  rawEnvBase && !(isRemoteBrowser && /^https?:\/\/(localhost|127\.0\.0\.1)/i.test(rawEnvBase))
    ? rawEnvBase
    : '/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 25000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && !window.location.pathname.includes('/login')) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export { API_BASE_URL };
export default api;
