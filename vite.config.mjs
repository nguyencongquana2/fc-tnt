import { defineConfig } from 'vite';

// Build giao diện vào dist/. Thư mục assets/ vẫn do máy chủ phục vụ tại /assets (xem src/web).
export default defineConfig({
  publicDir: false,
  build: {
    outDir: 'dist',
    assetsDir: 'build',
    emptyOutDir: true,
    target: 'es2022',
    // Chuyển light-dark() thành biến CSS cho máy cũ (iPhone trước iOS 17.5)
    cssTarget: ['chrome111', 'firefox113', 'safari15.4'],
    chunkSizeWarningLimit: 1000
  }
});
