import { fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { SettingsTab } from '../SettingsTab'
import { STATIC } from '../../test/fixtures'
import { makeApi, renderWithApp, staffSession } from '../../test/render'

const effective = {
  settings_version: 's17',
  settings: {
    model: 'claude-sonnet-5-5', checker_mode: 'rules', effort: 'medium', retry_limit: 1,
    call_timeout_seconds: 20, max_tokens: 12345, total_wait_cap_seconds: 50,
    prompts: { planner: '目前規劃文字', checker: '目前檢查文字' },
    tools: { mock_queue: true }, flow: { steps: STATIC.steps },
  },
  protected: ['whitelist'],
}

function show() {
  const submitSettings = vi.fn().mockResolvedValue({ request_id: 'CR-8' })
  renderWithApp(<SettingsTab />, {
    api: makeApi({ settings: vi.fn().mockResolvedValue(effective), submitSettings }),
    session: staffSession('nursing_admin', ['模型設定']),
  })
  return submitSettings
}

describe('TC-ADM-03 編輯目前生效的模型設定', () => {
  it('可用鍵盤依序編輯提示詞、啟停工具、進入流程編輯區並送簽', async () => {
    const submit = show()
    const user = userEvent.setup()
    const planner = await screen.findByLabelText('規劃者提示詞')
    planner.focus()
    await user.tab()
    expect(screen.getByLabelText('檢查者提示詞')).toHaveFocus()
    await user.tab()
    const tool = screen.getByRole('checkbox', { name: /模擬叫號/ })
    expect(tool).toHaveFocus()
    await user.keyboard('[Space]')
    expect(tool).not.toBeChecked()
    await user.tab()
    expect(screen.getByLabelText(/流程依賴表.*JSON/)).toHaveFocus()
    await user.tab()
    expect(screen.getByRole('button', { name: '送簽' })).toHaveFocus()
    await user.keyboard('[Enter]')
    expect(submit).toHaveBeenCalledWith({ tools: { mock_queue: false } })
  })

  it('顯示版本、提示詞與流程表；彙整欄位並送簽一次', async () => {
    const submit = show()
    const user = userEvent.setup()
    expect(await screen.findByRole('heading', { name: '目前生效' })).toBeInTheDocument()
    expect(screen.getByText(/s17/)).toBeInTheDocument()
    expect(screen.getByText(/12345/)).toBeInTheDocument()
    expect(screen.getByLabelText('檢查者提示詞')).toHaveValue(effective.settings.prompts.checker)
    expect(within(screen.getByRole('table')).getByText('測試掛號報到', { selector: 'th' })).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: /白名單/ })).toBeDisabled()
    const planner = screen.getByLabelText('規劃者提示詞')
    expect(planner).toHaveValue(effective.settings.prompts.planner)
    fireEvent.change(planner, { target: { value: '修改規劃文字' } })
    await user.click(screen.getByRole('checkbox', { name: /模擬叫號/ }))
    const flow = { steps: [{ ...STATIC.steps[0], name: '更新名稱' }] }
    fireEvent.change(screen.getByLabelText(/流程依賴表.*JSON/), { target: { value: JSON.stringify(flow) } })
    await user.selectOptions(screen.getByLabelText('思考等級'), 'high')
    await user.click(screen.getByRole('button', { name: '送簽' }))
    expect(submit).toHaveBeenCalledTimes(1)
    expect(submit).toHaveBeenCalledWith({
      prompts: { planner: '修改規劃文字' }, tools: { mock_queue: false }, flow, effort: 'high',
    })
    expect(await screen.findByText(/已送簽.*CR-8/)).toBeInTheDocument()
  })

  it.each(['{', '{"steps": "錯誤"}', '{"steps":[{"id":"A"}]}'])('流程格式錯誤時保留草稿，請求不送出 (%s)', async (input) => {
    const submit = show()
    const editor = await screen.findByLabelText(/流程依賴表.*JSON/)
    fireEvent.change(editor, { target: { value: input } })
    await userEvent.click(screen.getByRole('button', { name: '送簽' }))
    expect(screen.getByRole('alert')).toHaveTextContent(/流程依賴表/)
    expect(editor).toHaveValue(input)
    expect(submit).not.toHaveBeenCalled()
  })
})
