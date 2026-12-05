import axios from 'axios';

const base = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '').replace(/\/api$/, '');
const tokenKey = 'campusfind.session';

export const api = axios.create({ baseURL: base + '/api', timeout: 15000 });

export const session = {
  get: () => sessionStorage.getItem(tokenKey),
  set: token => sessionStorage.setItem(tokenKey, token),
  clear: () => sessionStorage.removeItem(tokenKey)
};

api.interceptors.request.use(config => {
  const token = session.get();
  if (token) config.headers.Authorization = 'Bearer ' + token;
  return config;
});

api.interceptors.response.use(response => response, error => {
  const sent = error.config?.headers?.Authorization;
  if (error.response?.status === 401 && sent && sent === 'Bearer ' + session.get()) {
    session.clear();
    window.dispatchEvent(new Event('campusfind:expired'));
  }
  return Promise.reject(error);
});

export function errorMessage(error) {
  if (error?.response?.data?.message) return error.response.data.message;
  if (error?.code === 'ECONNABORTED') return 'The server took too long to respond. Try again.';
  return 'CampusFind could not reach the server. Try again.';
}

export function photoUrl(url) {
  return url?.startsWith('/') ? base + url : url;
}
