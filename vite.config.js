import { defineConfig } from 'vite';

// Cesium 静态资源已通过脚本拷贝到 public/cesium，开发/构建时直接按 /cesium 提供
export default defineConfig({
  base: './',
  define: {
    CESIUM_BASE_URL: JSON.stringify('./cesium'),
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
    open: false,
  },
});
