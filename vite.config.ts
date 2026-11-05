import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react(), {
    name: 'offline-precache',
    generateBundle(_options, bundle) {
      const assets = Object.keys(bundle).filter((name) => /^assets\//.test(name));
      this.emitFile({
        type: 'asset',
        fileName: 'precache-manifest.js',
        source: `self.__PRECACHE_ASSETS = ${JSON.stringify(assets)};\nself.__PRECACHE_VERSION = ${JSON.stringify(Date.now().toString(36))};\n`,
      });
    },
  }],
  server: {
    host: true,
  },
});
