import { defineConfig } from 'vite';

// Build giao diện vào dist/. Thư mục assets/ vẫn do máy chủ phục vụ tại /assets (xem src/web).
export default defineConfig({
  publicDir: false,
  build: {
    outDir: 'dist',
    assetsDir: 'build',
    emptyOutDir: true,
    target: 'es2022',
    chunkSizeWarningLimit: 1000
  }
});
