# 醫院通(AIGUIDE)— AI 導引的個人化院內導航原型

模擬資料的課程原型：病人輸入今日事務，AI 依規則程式算出的候選站點，給出下一站、路線與時間資訊；護理行政、部門、護理站、服務台人員用後台審核與接收求助。**只使用模擬資料，不連接任何真實醫院系統。**

## 先看這些文件

| 文件 | 用途 |
|---|---|
| `docs/AI-specification.md` | 原始規格(不得修改) |
| `docs/AI-specification-v2.md` | 規格補充版：對照現況的差異與新增(原始規格不動) |
| `docs/requirements.md` / `docs/design.md` | 需求與設計 |
| `docs/decisions.md` | 所有數值、名單、規則的決定(D-xxx) |
| `docs/test-cases.md` | 274 個測試案例(規則案例 223) |
| `docs/tasks.md` / `docs/DEVLOG.md` | 任務進度與開發日誌 |
| `docs/ui-design.md` / `AGENTS.md` | 介面設計規則 |
| `CLAUDE.md` | 本專案工作規則 |

## 目錄

```
docs/               規格、需求、設計、決策、測試案例、任務與開發日誌(索引見 docs/README.md)
functions/          後端(Python 3.12，Flask，部署為 Cloud Function「api」)
  app/  rules/  ai/  prompts/  tests/
frontend/           前端(Vite + React 19 + TypeScript)
tests/firestore-rules/   Firestore 安全規則測試(Vitest)
scripts/            Emulator 測試腳本、模擬資料檢查
mock_data_draft/    模擬資料草稿(不進版控，見下方「模擬資料」)
```

## 一、環境需求

- Python 3.12、Node.js(已用 v26 測過)、pnpm 10(`npm i -g pnpm`)、Firebase CLI(`npm i -g firebase-tools`，已用 15.x 測過)
- Emulator 需要 Java(Firestore Emulator 使用)
- 不需要 Firebase 雲端帳號：專案代號 `demo-aiguide`，全部在本機 Emulator 跑

## 二、第一次設定

```bash
# 後端
cd functions
python3.12 -m venv venv
venv/bin/pip install -r requirements-dev.txt

# 前端(D-084 改用 pnpm)
cd ../frontend && pnpm install

# Firestore 規則測試
cd ../tests/firestore-rules && npm install
```

### 本機金鑰檔 `functions/.secret.local`(不進版控)

複製範本後填值：

```bash
cp functions/.secret.local.example functions/.secret.local
```

```
TEST_LOGIN_CODE=<向小組取得的固定測試碼>
ANTHROPIC_API_KEY=<你自己的 Claude API 金鑰>
```

- `TEST_LOGIN_CODE`：登入畫面要輸入的驗證碼(D-005)。
- `ANTHROPIC_API_KEY`：只有「真實呼叫 Claude」的測試與手動驗證需要。**沒有金鑰時，AI 規劃會一律走服務台備援**，其他功能與自動測試都能跑。
- 不要把金鑰貼到對話、文件或 commit 裡。

### 模擬資料 `mock_data_draft/`

目前是草稿，被 `.gitignore` 排除(D-024)，**clone 下來的 repo 裡沒有這個資料夾**。沒有它時，整合測試與畫面測試會自動略過(顯示 skipped)，需要向小組取得後放在專案根目錄。檢查資料彼此是否對得上：

```bash
python3 scripts/validate_mock_data.py mock_data_draft
```

## 三、啟動(本機開發)

> 指令都從專案根目錄開始。先完成「二、第一次設定」，並確認 `functions/.secret.local` 與 `mock_data_draft/` 都在。

| 要開的東西 | 指令 | 網址 |
|---|---|---|
| 後端(Emulator) | `firebase emulators:start --project demo-aiguide --only functions,firestore,auth` | API：http://127.0.0.1:5001 ；Emulator 管理介面：http://127.0.0.1:4000 |
| 使用者前端(病人端) | `cd frontend && pnpm dev` | http://localhost:5173 |
| 管理者前端(後台) | 用上面同一個開發伺服器開 `/admin`；或另開一個(見下方) | http://localhost:5173/admin |

### 1. 後端(終端機 A，一定要先開)

```bash
firebase emulators:start --project demo-aiguide --only functions,firestore,auth
```

- 會在本機啟動 Cloud Function「api」(Flask)、Firestore 與登入用的 Auth，全部是模擬器，不連雲端。
- 看到 `All emulators ready!` 才算好。檢查：`curl http://127.0.0.1:5001/demo-aiguide/asia-east1/api/api/health` 回 `{"status":"ok"}`。
- 本機後端直接讀 `mock_data_draft/`，**不需要先上傳資料到 Firestore**；登入驗證碼讀 `functions/.secret.local` 的 `TEST_LOGIN_CODE`。
- 改了 `functions/` 的 Python 程式後，要停掉(Ctrl+C)再重開才會生效。

### 2. 使用者前端(終端機 B)

```bash
cd frontend
pnpm dev
```

- 打開 http://localhost:5173 ，用模擬身分登入(見「五、手動測試」)。
- 前端的 `/api` 請求會自動轉到終端機 A 的後端(設定在 `frontend/vite.config.ts`)，所以後端沒開時畫面會顯示連線錯誤。
- 改前端程式會自動更新畫面，不用重開。

### 3. 管理者前端(後台)

最簡單：在使用者前端開著的情況下，直接開 **http://localhost:5173/admin** ，用員工帳號登入。

想要和線上後台一樣「根網址就是後台」、分頁標題顯示「醫院通 管理台」，另開終端機 C：

```bash
cd frontend
VITE_APP_MODE=admin pnpm exec vite --port 5174 --bypass-lock
```

再打開 http://localhost:5174 。`--bypass-lock` 是因為 Vite 不允許同一個專案同時開兩個開發伺服器，不加會出現「Found another Vite dev process」。

### 4. 建置成正式檔案(部署用，平常開發不需要)

```bash
cd frontend
pnpm build          # 使用者前端 → frontend/dist
pnpm build:admin    # 管理者前端 → frontend/dist-admin
```

推送到 `main` 後，GitHub Actions 會自動建置並部署到 Firebase：使用者端 https://aihealthcare-51126.web.app ，後台 https://aihealthcare-51126-admin.web.app 。

### 關閉

各終端機按 Ctrl+C。Emulator 沒關乾淨、port 被佔用時，見「七、常見問題」。

## 四、自動測試

> 每個指令都在專案根目錄執行。

### 1. 後端(規則、AI 客戶端、API 整合)

```bash
cd functions && venv/bin/python -m pytest -q
```

預期：**350 passed, 3 skipped**。3 個略過是：

| 略過項目 | 原因 | 怎麼開 |
|---|---|---|
| 真實 Claude 呼叫(TC-AICALL-08) | 沒設定環境變數 `ANTHROPIC_API_KEY` | 見下方「真實呼叫 Claude」 |
| Firestore 存取測試 | 未在 Firestore Emulator 下執行 | 跑第 3 項 |
| Hosting 煙霧測試 | 未設定 `HOSTING_URL` | 跑第 3 項 |

整合測試固定視為「沒有金鑰」，所以你本機有沒有金鑰，結果都一樣。

只跑一類：

```bash
cd functions
venv/bin/python -m pytest tests/rules -q          # 規則程式
venv/bin/python -m pytest tests/ai -q             # AI 客戶端與檢查者
venv/bin/python -m pytest tests/integration -q    # API 整合(含 TC-EX-01 端到端)
venv/bin/python -m pytest -k TC_EX_01 -q          # 依名稱挑案例
```

### 2. 前端(畫面、路由、無障礙)

```bash
cd frontend
pnpm test           # Vitest + Testing Library + axe-core
pnpm build          # TypeScript 型別檢查 + 建置，須無錯誤
pnpm lint           # oxlint，目前有 2 個 warning
```

### 3. 需要 Emulator 的測試

```bash
bash scripts/test_api_emulator.sh      # API 整合測試(含 Firestore 存取與 Hosting 煙霧測試)
bash scripts/test_firestore_rules.sh   # Firestore 安全規則
```

### 4. 真實呼叫 Claude(會花錢，需要金鑰)

```bash
cd functions
ANTHROPIC_API_KEY=<你的金鑰> venv/bin/python -m pytest tests/ai/test_planner.py -k real_api -q
```

## 五、手動測試(實際操作畫面)

### 啟動

依「三、啟動」開好後端與使用者前端，打開 http://localhost:5173 。Emulator 管理介面在 http://127.0.0.1:4000。

> 行程、求助等資料存在 Firestore Emulator，Emulator 重啟就清空。登入狀態保存在分頁內(D-074)：重新整理不會登出，關閉分頁才會。

### 病人端(手機寬度，約 375 px)

登入頁輸入「模擬身分」與「驗證碼」(`TEST_LOGIN_CODE`)。模擬身分在 `mock_data_draft/patients.json`：

| 模擬身分 | 病人 | 情境 |
|---|---|---|
| `MOCK-6663YL` | 林曉安 | 初診，看診後抽血(TC-EX-01 範例) |
| `MOCK-6KZ0GO` | 陳志遠 | 長者、需要無障礙路線(跨樓層走電梯) |
| `MOCK-VZ2MR3` | 黃宜蓁 | 無檢查醫囑：看診→批價→領藥(測「領藥依賴批價」) |
| `MOCK-6ZIPOR` | 張建宏 | 兩項檢查且需無障礙路線(下一站有多個候選) |

建議走一遍：

1. 登入 → 底部 5 個分頁都點一次。**今日行程一開始是空的**，要先到 AI 對話送出今日事務(可點範例問題)、規劃成功後才會出現(D-049)(AI 對話、今日行程、醫院地圖、就醫導覽資料、使用者資訊)。
2. AI 對話：選起點站 → 輸入「看完診了，要抽血」→ 看下一站、路線、時間資訊(標示「AI 估計（原型示意）」與「模擬叫號資料」；沒資料的欄位顯示「暫無資料／暫無估計」)。**沒有金鑰時會看到服務台備援訊息，這是正常的。**
3. 頂部「我需要求助」：點一次直接通報，確認出現「已通報護理站與服務台」與最近地標路線；沒選起點則顯示「請在原地稍候」。
4. 使用者資訊 → 登出。
5. 亮色／暗色：改系統外觀；字級放大：瀏覽器放大到 200%，確認內容沒被裁切。

### 後台(桌面寬度)

**後台是本產品自己的網頁，不是 Firebase 頁面。** 啟動前端後開 **http://localhost:5173/admin**(病人登入頁下方也有「員工後台登入」連結)。`http://127.0.0.1:4000` 是 Firebase Emulator 的管理介面，只用來看模擬器本身，不是後台。用**員工帳號**登入，驗證碼同上。帳號在 `mock_data_draft/accounts.json`：

| 帳號 | 角色 | 可用功能 |
|---|---|---|
| `E10231`、`E10458` | 護理行政 | 審核、簽核、模擬 |
| `E20317`、`-LAB`、`-RAD` | 部門(門診部、檢驗科、放射科) | 本部門變更 |
| `E30572` | 護理站 | 求助通報 |
| `E30619` | 服務台 | 求助通報、代填今日事務 |

雙人覆核流程範例：用 `E10231` 提出設定變更 → 登出 → 用 `E10458` 核准(同一人不能自己核准自己提的)。

### 查看發出的求助

病人端按求助 → 用 `E30572` 或 `E30619` 登入後台，看「求助通報」是否有新通報(有文字標示，不只靠顏色)。

## 六、無障礙與介面檢查

- 自動檢查：前端 `pnpm test` 內含 axe-core，涵蓋登入、病人端 5 個畫面、後台 7 個分頁。
- 人工檢查：鍵盤 Tab 走完每個畫面(焦點外框清楚)、系統開啟「減少動態效果」「提高對比」、瀏覽器放大 200%。
- 尚未驗證：VoiceOver／NVDA 真實朗讀、真機 Safari、高對比模式外觀(見 `docs/DEVLOG.md`)。

## 七、常見問題

| 狀況 | 原因與處理 |
|---|---|
| 測試出現大量 skipped | 缺 `mock_data_draft/`，向小組取得 |
| 登入一直顯示「驗證碼錯誤」 | `functions/.secret.local` 的 `TEST_LOGIN_CODE` 沒填，或與輸入不同 |
| AI 對話永遠是服務台備援 | 沒有 `ANTHROPIC_API_KEY`；或呼叫逾時／重試用完(依規格轉服務台) |
| 前端 API 全部失敗 | 終端機 A 的 Emulator 沒起來；確認 http://127.0.0.1:5001 可連 |
| 開第二個前端出現「Found another Vite dev process」 | 同一專案只能開一個 Vite；加 `--bypass-lock`(見「三、啟動」第 3 項) |
| Emulator 殘留佔用 port | `pkill -f firebase` 或 `lsof -i :5001` 後結束該程序 |
| 重新整理後變成登入頁 | 登入狀態只保存在同一個分頁(D-074)；開新分頁或關掉分頁要重新登入 |

## 八、工作規則(摘要，全文見 `CLAUDE.md`)

先改文件再改程式、先寫測試再寫程式；數值與名單只引用 `docs/decisions.md`；每次結果都要一樣的部分只用規則程式；只用模擬資料；每個任務要在 `docs/tasks.md` 打勾、在 `docs/DEVLOG.md` 記一筆、做一次 commit。
