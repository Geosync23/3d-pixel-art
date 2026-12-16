// Build config for the genre prototypes page (proto.html -> build/proto/index.html, one self-contained file).
// Usage: npx vite build -c vite.proto.config.js
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { fileURLToPath } from 'node:url';
import { existsSync, renameSync } from 'node:fs';

const root = fileURLToPath(new URL('.', import.meta.url));
const outDir = fileURLToPath(new URL('./build/proto', import.meta.url));

// The entry is proto.html, so vite writes build/proto/proto.html. Rename it so the folder opens as a page.
const renameToIndex = {
  name: 'proto-rename-to-index',
  closeBundle() {
    const from = outDir + '/proto.html';
    if (existsSync(from)) renameSync(from, outDir + '/index.html');
  },
};

export default defineConfig({
  root,
  plugins: [viteSingleFile(), renameToIndex],
  build: {
    target: 'es2022',
    outDir: 'build/proto',
    emptyOutDir: true,
    chunkSizeWarningLimit: 8000,
    assetsInlineLimit: 100000000,
    rollupOptions: { input: root + 'proto.html' },
  },
});
