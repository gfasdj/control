import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' para que funcione igual en GitHub Pages (subcarpeta), en el APK y en cualquier hosting
export default defineConfig({
  plugins: [react()],
  base: './',
  build: { outDir: 'dist', chunkSizeWarningLimit: 1500 },
});
