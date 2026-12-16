import axios from 'axios';
export const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1' });
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer `;
  const cartToken = localStorage.getItem('cart_token');
  if (cartToken) config.headers['X-Cart-Token'] = cartToken;
  return config;
});
api.interceptors.response.use(r=>r, err => {
  if (err?.response?.status === 401) { localStorage.removeItem('token'); localStorage.removeItem('user'); }
  return Promise.reject(err);
});
