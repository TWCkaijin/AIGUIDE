import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../AppContext'

const CODE_ERROR = '驗證碼錯誤，請再試一次'

export function LoginPage() {
  const { loginPatient } = useApp()
  const navigate = useNavigate()
  const [mockId, setMockId] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!mockId.trim()) return setError('請輸入模擬身分')
    if (!code.trim()) return setError(CODE_ERROR) // 空白驗證碼不呼叫 API(TC-AUTH-02)
    try {
      await loginPatient(mockId.trim(), code.trim())
      navigate('/chat')
    } catch (err) {
      setError(err instanceof Error ? err.message : CODE_ERROR)
    }
  }

  return (
    <main className="login">
      <h1>登入</h1>
      <p>這是原型：請輸入模擬身分與簡訊驗證碼(測試碼)。</p>
      <form onSubmit={submit}>
        <label htmlFor="mock-id">模擬身分</label>
        <input id="mock-id" value={mockId} onChange={(e) => setMockId(e.target.value)} autoComplete="off" />
        <label htmlFor="code">驗證碼</label>
        <input id="code" value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" />
        <button type="submit">登入</button>
      </form>
      {error && <p role="alert">{error}</p>}
    </main>
  )
}
