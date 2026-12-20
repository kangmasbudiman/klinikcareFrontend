import axios from 'axios';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

// Create axios instance with default config
const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  },
  withCredentials: true, // Required for Sanctum cookies
});

// Request interceptor - add token to requests
api.interceptors.request.use(
  (config) => {
    // Get token from localStorage
    const token = typeof window !== 'undefined' ? localStorage.getItem('auth_token') : null;

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor - handle errors globally
api.interceptors.response.use(
  (response) => response,
  (error) => {
    // Langganan habis: admin klinik diarahkan ke halaman Langganan untuk
    // memperpanjang; staf lain keluar dengan pesan.
    if (error.response?.status === 403 && error.response?.data?.code === 'subscription_expired') {
      if (typeof window !== 'undefined') {
        let role = '';
        try {
          role = JSON.parse(localStorage.getItem('auth_user') || '{}')?.role ?? '';
        } catch {}
        if (role === 'admin_klinik' || role === 'super_admin') {
          if (window.location.pathname !== '/settings/subscription') {
            window.location.href = '/settings/subscription';
          }
        } else {
          localStorage.removeItem('auth_token');
          localStorage.removeItem('auth_user');
          window.location.href = '/login?expired=1';
        }
      }
      return Promise.reject(error);
    }

    // Klinik dinonaktifkan admin platform (multi-tenant) → keluar dengan pesan
    if (error.response?.status === 403 && error.response?.data?.code === 'clinic_suspended') {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('auth_token');
        localStorage.removeItem('auth_user');
        window.location.href = '/login?suspended=1';
      }
      return Promise.reject(error);
    }

    // Handle 401 Unauthorized - redirect to login
    if (error.response?.status === 401) {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('auth_token');
        localStorage.removeItem('auth_user');

        // Only redirect if not already on login page
        if (!window.location.pathname.includes('/login')) {
          window.location.href = '/login';
        }
      }
    }

    return Promise.reject(error);
  }
);

// Function to get CSRF cookie from Sanctum (required before login)
export const getCsrfCookie = async () => {
  await axios.get(`${API_URL}/sanctum/csrf-cookie`, {
    withCredentials: true,
  });
};

export default api;
