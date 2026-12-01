import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AppRoutes } from '../App'
import { renderWithApp } from '../test/render'

describe('建置模式(D-055)', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('TC-DEP-03 admin 模式開啟 / 會進後台登入頁', async () => {
    vi.stubEnv('VITE_APP_MODE', 'admin')
    renderWithApp(<AppRoutes />, { route: '/', session: null })
    expect(await screen.findByRole('link', { name: '回病人端' })).toBeInTheDocument()
  })

  it('TC-DEP-03 一般模式開啟 / 進病人端登入頁', async () => {
    renderWithApp(<AppRoutes />, { route: '/', session: null })
    expect(await screen.findByRole('link', { name: '員工後台登入' })).toBeInTheDocument()
  })
})
