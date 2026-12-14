# THIRD_PARTY.md — 第三方元件與授權聲明

本專案前端在改版 v3（見 `docs/decisions.md` D-052、`docs/ui-design.md` 第 11.5 節）以 Apple 質感為主軸，參考 [uiverse.io](https://uiverse.io/) 社群元件設計風格，改寫為本專案自有的 React + TypeScript 元件與語意 CSS 變數（自動適配亮／暗色、`prefers-contrast`、`prefers-reduced-transparency`、`prefers-reduced-motion`）。

## 採用／改寫元件清單

| 元件名稱 | 專案內位置 | 來源與作者 | 授權 |
|---|---|---|---|
| 浮動標籤輸入框（Floating Label Input） | `frontend/src/components/ui.tsx` (`FloatingField`)、`frontend/src/index.css` (`.uv-field*`) | 參考 uiverse.io 風格自行實作（https://uiverse.io/） | MIT |
| 光澤掃過主要按鈕（Shimmer Primary Button） | `frontend/src/index.css` (`.btn-shimmer`) | 參考 uiverse.io 風格自行實作（https://uiverse.io/） | MIT |
| 軌道脈動載入動畫（Orbital Pulse Loader） | `frontend/src/components/ui.tsx` (`OrbitLoader`、`SkeletonCard`)、`frontend/src/index.css` (`.uv-orbit*`, `.uv-pulse-dots`) | 參考 uiverse.io 風格自行實作（https://uiverse.io/） | MIT |
| 滑動分段控制器（Sliding Segmented Control） | `frontend/src/pages/MapPage.tsx`、`frontend/src/index.css` (`.uv-segmented`, `.segment-slider`) | 參考 uiverse.io 風格自行實作（https://uiverse.io/） | MIT |
| 滑動分頁指示膠囊（Sliding Tab Indicator） | `frontend/src/components/PatientLayout.tsx`、`frontend/src/index.css` (`.tabbar-slider`) | 參考 uiverse.io 風格自行實作（https://uiverse.io/） | MIT |
| 極光玻璃擬態登入卡（Aurora Glass Card） | `frontend/src/pages/LoginPage.tsx`、`frontend/src/admin/AdminApp.tsx`、`frontend/src/index.css` (`.aurora-*`, `.login-glass`) | 參考 uiverse.io 風格自行實作（https://uiverse.io/） | MIT |

---

## Uiverse.io community elements

The MIT License (MIT)

Copyright (c) Uiverse.io community contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
