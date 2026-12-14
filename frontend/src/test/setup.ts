import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

afterEach(() => {
  cleanup()
  sessionStorage.clear() // D-080：對話紀錄存在 sessionStorage，測試之間不可互相影響
})
