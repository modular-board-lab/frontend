import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/bff': 'http://localhost:8080',
      '/posts': 'http://localhost:8080',
      '/files': 'http://localhost:8080',
      '/boards': 'http://localhost:8080',
      '/auth': 'http://localhost:8080',
    },
  },
});
