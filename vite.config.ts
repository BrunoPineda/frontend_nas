import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  // Leer variables de entorno
  const VITE_URL = process.env.VITE_URL || 'http://localhost:5173';
  const VITE_API_URL = process.env.VITE_API_URL || 'http://localhost:3000';
  // VITE_MICROFRONTEND=true → oculta saludo, nombre y cerrar sesión (shell ConectaJuntos)
  
  // Parsear la URL para extraer el puerto
  let port = 5173;
  try {
    const url = new URL(VITE_URL);
    port = parseInt(url.port || '5173', 10);
  } catch (e) {
    // Si no es una URL válida, intentar extraer el puerto manualmente
    const portMatch = VITE_URL.match(/:(\d+)/);
    if (portMatch) {
      port = parseInt(portMatch[1], 10);
    }
  }
  
  return {
    plugins: [react()],
    server: {
      port: port,
      host: true,
      allowedHosts: [
        '.trycloudflare.com',
        '.ngrok-free.dev',
        'localhost',
        '127.0.0.1'
      ],
      proxy: {
        '/api': {
          target: VITE_API_URL,
          changeOrigin: true
        }
      }
    }
  };
});

