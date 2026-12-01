import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { ProfilePage } from '../pages/ProfilePage'
import { renderWithApp } from '../test/render'

describe('偏好設定(D-059)', () => {
  beforeEach(() => {
    localStorage.clear()
    delete document.documentElement.dataset.theme
    delete document.documentElement.dataset.accent
    delete document.documentElement.dataset.size
  })

  it('TC-UI-55 切換色系、強調色、字級會寫入 data 屬性與 localStorage', async () => {
    renderWithApp(<ProfilePage />)
    const user = userEvent.setup()
    const group = async (name: string) => within(await screen.findByRole('group', { name }))
    await user.click((await group('色系')).getByRole('button', { name: '暗色' }))
    await user.click((await group('強調色')).getByRole('button', { name: '紫' }))
    await user.click((await group('文字大小')).getByRole('button', { name: '特大' }))
    const root = document.documentElement
    expect([root.dataset.theme, root.dataset.accent, root.dataset.size]).toEqual(['dark', 'purple', 'xl'])
    expect(JSON.parse(localStorage.getItem('aiguide-prefs') ?? '{}')).toEqual({ theme: 'dark', accent: 'purple', size: 'xl' })
    expect((await group('色系')).getByRole('button', { name: '暗色' })).toHaveAttribute('aria-pressed', 'true')
  })
})
