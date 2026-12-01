import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { SettingsTab } from '../SettingsTab'
import { makeApi, renderWithApp, staffSession } from '../../test/render'

describe('後台模型設定(D-056)', () => {
  it('TC-UI-57 可送出模型代號、思考等級與逾時', async () => {
    const submitSettings = vi.fn().mockResolvedValue({ request_id: 'CR-9' })
    renderWithApp(<SettingsTab />, { api: makeApi({ submitSettings }), session: staffSession('nursing_admin', ['模型設定']) })
    const user = userEvent.setup()
    const model = await screen.findByLabelText('模型代號')
    expect(Array.from((model as HTMLSelectElement).options).map((o) => o.value)).toEqual(
      expect.arrayContaining(['claude-haiku-5-5', 'claude-sonnet-5-5', 'claude-opus-5-5', 'claude-fable-5-2']),
    )
    await user.selectOptions(model, 'claude-sonnet-5-5')
    await user.selectOptions(screen.getByLabelText('思考等級'), 'high')
    await user.type(screen.getByLabelText('單次呼叫逾時（秒）'), '45')
    await user.click(screen.getByRole('button', { name: '送簽' }))
    expect(submitSettings).toHaveBeenCalledWith({ model: 'claude-sonnet-5-5', effort: 'high', call_timeout_seconds: 45 })
  })
})
