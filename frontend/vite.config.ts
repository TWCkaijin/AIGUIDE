import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
// D-059：病人端與後台用不同的分頁標題與圖標(建置參數 VITE_APP_MODE=admin 為後台)
const isAdmin = process.env.VITE_APP_MODE === 'admin'
const brandHtml = {
  name: 'brand-html',
  transformIndexHtml: (html: string) =>
    html
      .replace('<title>frontend</title>', `<title>${isAdmin ? '醫院通 管理台' : '醫院通'}</title>`)
      .replace('/favicon.svg', isAdmin ? '/favicon-admin.svg' : '/favicon-client.svg'),
}

export default defineConfig({
  plugins: [react(), brandHtml],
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
