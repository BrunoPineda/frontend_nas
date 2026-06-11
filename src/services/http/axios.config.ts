import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json'
  }
});

// Interceptor para agregar token
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Interceptor para manejar errores
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const errorMessage = error.response?.data?.error || 'Sesión expirada';
      localStorage.removeItem('token');
      localStorage.removeItem('refreshToken');
      // Mostrar mensaje antes de redirigir
      if (errorMessage.includes('Usuario no encontrado') || errorMessage.includes('desactivada')) {
        alert(errorMessage + '. Serás redirigido al login.');
      }
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export default api;

