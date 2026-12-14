# AGENTS.md — 介面設計規則

> 專案工作規則(先問再做、先改文件再改程式、先寫測試等)在 `CLAUDE.md`，本檔只補充介面設計與檢查。
> 以下為指南範本(非 Apple 官方原文)，依本專案調整：本專案是 **Web(React + Vite)**，不是 Apple 原生 App，只參考 `apple-hig` 的設計原則，不安裝 SwiftUI 技能，不更換技術棧。

## Apple 介面設計與檢查

適用於病人端與後台畫面的規劃、實作、修改與審查。
維持使用者的產品需求、既有技術棧與已確認的專案限制(含 `docs/AI-specification.md`、`docs/decisions.md` 規定的畫面文字)。

### 使用資料

- 涉及上述 UI 任務時，先讀取 `.claude/skills/apple-hig/SKILL.md`，再依任務讀取 `PLATFORMS.md`、`FOUNDATIONS.md`、`COMPONENTS.md`、`PATTERNS.md`、`CHECKLIST.md` 的相關章節。
- 已存在 `docs/ui-design.md` 時，先讀與本次變更相關的設計決策；新決策合併回該文件。
- 重要細節以 Apple 現行 HIG 查證(https://developer.apple.com/design/human-interface-guidelines/)。區分官方要求、官方建議、Skill 整理與專案選擇。
- 找不到 Skill、無法開啟來源或無法執行驗證時，回報具體缺口；不要宣稱已讀取或已通過。

### 設計與實作

- 從使用者任務、資訊層級與導覽開始，說明元件選擇的理由。
- 病人端：手機優先的 iOS 風格；後台：Apple 風格的桌面 Web(見 `docs/ui-design.md`)。
- 使用語意化色彩、文字層級與一致的元件規則；支援亮色與暗色(跟隨系統)。
- 可點擊目標至少 44×44 px(桌面後台至少 28×28 px)；文字縮放與瀏覽器放大不得裁切。
- 檢查螢幕閱讀器標籤、閱讀順序、焦點順序、對比(一般文字 4.5:1)、`prefers-reduced-motion`、`prefers-contrast`。
- 依任務補齊載入中、空白、錯誤、停用與成功狀態。
- 畫面文字若由規格或決策指定(例如「我需要求助」「AI 估計（原型示意）」「暫無估計」)，一律照用，不得為了風格改寫。
- AI 產生的內容要標示是 AI 所產生(已有的「AI 估計」標示不可移除)。

### 完成條件

- 依變更範圍執行前端測試、`npm run build`，必要時以瀏覽器實際操作。
- 將程式碼檢查、建置、畫面檢查與輔助功能操作分別回報；說明採用的 HIG 依據、保留的取捨與未驗證項目。
