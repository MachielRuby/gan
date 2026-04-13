import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    host: '0.0.0.0',
    port: 5173,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('@mediapipe')) {
            return 'mediapipe';
          }

          if (id.includes('three')) {
            return 'three';
          }
        },
      },
    },
  },
});
