import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  server: {
    port: 3000,
    host: '0.0.0.0',
    strictPort: true,
    allowedHosts: true, // 直接放行所有主机
    hmr: { clientPort: 3000 },
    proxy: {
      '/api': 'http://localhost:4000'
    }
  }
})