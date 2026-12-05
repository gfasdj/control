// Demo en un solo archivo HTML (se abre con doble clic, sin servidor ni internet)
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
export default defineConfig({
  plugins: [react(), viteSingleFile()],
  base: './',
  define: { __DEMO__: true },
  build: { outDir: 'dist-demo', assetsInlineLimit: 100000000, chunkSizeWarningLimit: 5000 },
});
