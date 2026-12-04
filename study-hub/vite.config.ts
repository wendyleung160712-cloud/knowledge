import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  base: '/knowledge/study/',
  plugins: [react(), tailwindcss()],
  server: {
    host: '0.0.0.0',
    port: 8084,
    fs: { allow: ['..'] },
  },
});
