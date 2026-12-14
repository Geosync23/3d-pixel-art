import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { fileURLToPath } from 'node:url';
export default defineConfig({ root: fileURLToPath(new URL('.', import.meta.url)), plugins: [viteSingleFile()], build: { target: 'es2022', outDir: 'build', emptyOutDir: true, chunkSizeWarningLimit: 8000, assetsInlineLimit: 100000000 } });
