import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// One JS file and one CSS file, so scripts/build-artifact.mjs can inline both into a single page.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: './',
  build: {
    cssCodeSplit: false,
    chunkSizeWarningLimit: 4000,
    rolldownOptions: { output: { format: 'iife', entryFileNames: 'app.js', assetFileNames: 'app.[ext]', inlineDynamicImports: true } },
  },
});
