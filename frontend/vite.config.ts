import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
  server: {
    // 開發時把 /api 轉給 Functions emulator(design.md 第 7.4 節)
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:5001/demo-aiguide/asia-east1/api',
        changeOrigin: true,
      },
    },
  },
})
