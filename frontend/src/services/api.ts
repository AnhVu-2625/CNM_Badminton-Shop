import axios from 'axios';
import { demoAdapter,demoMode } from './demo';
import { demoSession,logoutDemo } from '../modules/authentication/demo/session';
export const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1', timeout: import.meta.env.DEV ? 60000 : 15000 });
if (demoMode) api.defaults.adapter = demoAdapter;
api.interceptors.request.use((config) => {
  const token = demoMode ? demoSession()?.token : localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  const cartToken = localStorage.getItem('cart_token');
  if (cartToken) config.headers['X-Cart-Token'] = cartToken;
  return config;
});
api.interceptors.response.use(r=>r, err => {
  if (err?.response?.status === 401) { if(demoMode) logoutDemo(); else {localStorage.removeItem('token');localStorage.removeItem('user');} }
  return Promise.reject(err);
});
