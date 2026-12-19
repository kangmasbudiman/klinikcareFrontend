import axios from 'axios';
import { clearClinicCode, getClinicCode } from './clinic-code';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

// Create axios instance for public API (no auth required)
const publicApi = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  },
});

// Multi-tenant: halaman publik menyebut kliniknya lewat header ini
publicApi.interceptors.request.use((config) => {
  // Staf yang login: klinik diambil dari akunnya (header kode diabaikan server)
  const token = typeof window !== 'undefined' ? localStorage.getItem('auth_token') : null;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  const code = getClinicCode();
  if (code) {
    config.headers['X-Clinic-Code'] = code;
  }
  return config;
});

// Kode klinik tersimpan tidak dikenal lagi → hapus, agar diminta ulang
publicApi.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.data?.code === 'clinic_required' && typeof window !== 'undefined') {
      clearClinicCode();
      window.dispatchEvent(new Event('clinic-code-invalid'));
    }
    return Promise.reject(error);
  },
);

// No auth interceptor - public endpoints don't need token
// No 401 redirect - public pages shouldn't redirect to login

export default publicApi;
