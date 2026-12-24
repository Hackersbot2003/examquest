import axios from 'axios';

// Backend URL: set REACT_APP_API_URL in your host (Vercel/Netlify/etc.) or client/.env.
// Falls back to your Render backend. For local backend use: http://localhost:5000
const BASE_URL =
  process.env.API_URL ;

const api = axios.create({
<<<<<<< HEAD
  baseURL: process.env.API_URL || 'http://localhost:5000',
=======
  baseURL: BASE_URL,
  // Render free tier can take ~50s to wake up, so allow a long timeout
  timeout: 90000,
>>>>>>> 64c0debb45f375a08d8129420effa4e2d414568d
});

// Always attach the latest admin token from localStorage
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('gate_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Give clear error messages instead of a bare "Network Error"
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (!err.response) {
      err.message =
        err.code === 'ECONNABORTED'
          ? 'Server took too long to respond (it may be waking up). Try again in a minute.'
          : `Cannot reach server at ${BASE_URL}. Check REACT_APP_API_URL and that the backend is running.`;
    } else if (err.response.status === 401) {
      err.message = 'Session expired or invalid token. Please log out and log in again.';
    }
    return Promise.reject(err);
  }
);

export default api;
