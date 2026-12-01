import { useEffect, useId, useRef, type ReactNode } from 'react'
import { Icon, type IconName } from './Icon'

/** UIverse 風格軌道脈動載入動畫(MIT，見 THIRD_PARTY.md)，尊重 prefers-reduced-motion。 */
export function OrbitLoader({ label = '載入中', caption }: { label?: string; caption?: string }) {
  return (
    <div className="uv-loader-wrap" role="status" aria-busy="true" aria-label={label}>
      <div className="uv-orbit" aria-hidden="true">
        <span className="uv-orbit-ring" />
        <span className="uv-orbit-ring uv-orbit-ring-inner" />
        <span className="uv-orbit-core" />
      </div>
      <div className="uv-loader-copy">
        <span className="uv-loader-text">{caption ?? label}</span>
        <span className="uv-pulse-dots" aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
      </div>
    </div>
  )
}

/** 骨架載入條(ui-design.md 10.5、11.2)：軌道載入＋骨架 shimmer 條，取代純文字「載入中」。 */
export function SkeletonCard({ rows = 3, label = '載入中' }: { rows?: number; label?: string }) {
  return (
    <div className="grouped-card skeleton-card" role="status" aria-busy="true" aria-label={label}>
      <div className="skeleton-loader-head" aria-hidden="true">
        <div className="uv-orbit uv-orbit-sm">
          <span className="uv-orbit-ring" />
          <span className="uv-orbit-core" />
        </div>
        <span className="skeleton-loader-label">{label}</span>
        <span className="uv-pulse-dots">
          <span />
          <span />
          <span />
        </span>
      </div>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="skeleton-row">
          <div className="skeleton-line skeleton-line-title" />
          <div className="skeleton-line skeleton-line-sub" />
        </div>
      ))}
    </div>
  )
}

/** UIverse 風格浮動標籤輸入框(MIT，見 THIRD_PARTY.md)：保留標準 <label htmlFor> 以支援螢幕閱讀器與 200% 字級。 */
export function FloatingField({
  id,
  label,
  value,
  onChange,
  hint,
  autoComplete = 'off',
  type = 'text',
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  hint?: string
  autoComplete?: string
  type?: string
}) {
  return (
    <div className="uv-field">
      <div className="uv-field-control">
        <input
          id={id}
          type={type}
          className="uv-input"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder=" "
          autoComplete={autoComplete}
        />
        <label htmlFor={id} className="uv-label">
          {label}
        </label>
        <span className="uv-bar" aria-hidden="true" />
      </div>
      {hint && <p className="uv-field-hint">{hint}</p>}
    </div>
  )
}

/** 空白狀態卡片(ui-design.md 10.1、10.5)：漸層圖示底＋說明＋可選下一步動作。 */
export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: IconName
  title?: string
  description: string
  action?: ReactNode
}) {
  return (
    <div className="grouped-card empty-state">
      <div className="empty-icon-wrap" aria-hidden="true">
        <Icon name={icon} size={28} />
      </div>
      {title && <p className="empty-title">{title}</p>}
      <p className="empty-desc">{description}</p>
      {action && <div className="empty-action">{action}</div>}
    </div>
  )
}

/** 行內訊息橫幅(錯誤、成功或狀態提示)。 */
export function InlineMessage({
  tone,
  children,
}: {
  tone: 'error' | 'success' | 'status'
  children: ReactNode
}) {
  const role = tone === 'error' ? 'alert' : 'status'
  const icon: IconName = tone === 'error' ? 'alertCircle' : tone === 'success' ? 'checkCircle' : 'info'
  return (
    <div role={role} className={`inline-msg inline-msg-${tone}`}>
      <Icon name={icon} size={18} className="inline-msg-icon" />
      <span className="inline-msg-text">{children}</span>
    </div>
  )
}

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

/** 彈出面板(ui-design.md 10.5)：病人端底部 Sheet／後台置中對話框，含 Esc 關閉與焦點鎖定。 */
export function Modal({
  open,
  title,
  variant = 'dialog',
  onClose,
  children,
}: {
  open: boolean
  title: string
  variant?: 'sheet' | 'dialog'
  onClose: () => void
  children: ReactNode
}) {
  const titleId = useId()
  const panelRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!open) return
    const prevFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const panel = panelRef.current
    const focusables = panel ? Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)) : []
    focusables[0]?.focus()

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
        return
      }
      if (e.key === 'Tab' && panel) {
        const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR))
        if (items.length === 0) return
        const first = items[0]
        const last = items[items.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      prevFocused?.focus()
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      role="presentation"
      className={`modal-backdrop modal-backdrop-${variant}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`modal-panel modal-panel-${variant}`}
      >
        {variant === 'sheet' && <div className="sheet-grabber" aria-hidden="true" />}
        <div className="modal-header">
          <h3 id={titleId} className="modal-title">
            {title}
          </h3>
          <button type="button" className="btn-icon-close" onClick={onClose} aria-label="關閉">
            <Icon name="close" size={18} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  )
}
