import { defineConfig } from 'vite';

export default defineConfig({
  base: "./",
  server: {
    host: '0.0.0.0',
    port: 3000,
    strictPort: true,
    proxy: { '/multiplayer': { target: 'ws://127.0.0.1:3001', ws: true } },
  },
});
