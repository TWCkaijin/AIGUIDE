# tasks.md — 任務清單

> 依據：`design.md`(模組)與 `test-cases.md`(案例)。每個模組都是「先寫測試 → 跑一次看到失敗 → 實作 → 再跑測試」。
> 規則只能引用 `decisions.md`；文件沒寫清楚的地方，停下來詢問小組。
> 每完成一個階段：在本檔打勾、寫 DEVLOG、git commit(CLAUDE.md 第 6 條)。

## 已完成(文件與骨架階段)

- [x] 將規格書逐節轉成 AI-specification.md，加上 [REQ-章節-序號] 與 [US-xx] 編號
- [x] 依 AI-specification.md 產出 requirements.md(FR、AC、MVP 範圍、待釐清事項)
- [x] 逐題釐清 requirements.md 待釐清事項 Q-01～Q-19，寫入 decisions.md(D-001～D-019)
- [x] 依 decisions.md(D-001～D-019)更新 requirements.md
- [x] 為 decisions.md 的 D-005、D-006、D-009、D-012、D-013、D-014、D-018、D-019 補上暫定假設
- [x] 補齊 requirements.md 的 Q-20～Q-34 暫定假設並對應 decisions.md
- [x] 原型線上模型改為 Claude API Haiku(claude-haiku-5-5)
- [x] 將 decisions.md 的暫定假設與 Q-34 決定整併進 requirements.md 的 AC
- [x] 將第二輪(Q-20～Q-34)暫定假設轉為確定決策，並整併進 requirements.md
- [x] 產出 design.md(規則／AI 模組劃分、單向資料流、輸出檢查、備援、技術架構、需求→模組→測試對照表)
- [x] 建立提示詞檔(規格原文)：functions/prompts/planner.system.md、checker.system.md、SOURCES.md
- [x] 建立 Firebase emulators 設定、Flask 後端骨架與 Vite React 前端骨架，並以 emulators:exec 煙霧測試驗證
- [x] 逐題釐清 design.md 設計待決事項 DD-01～DD-07(D-020～D-025)
- [x] 產出模擬資料草稿(mock_data_draft/，D-024、D-025)與一致性檢查腳本
- [x] 依 requirements.md 與 decisions.md 產出 test-cases.md(140 案例、8 項待確認 TQ)
- [x] 逐題釐清 test-cases.md 待確認事項 TQ-01～TQ-08(D-026～D-036)，同步 requirements／design／test-cases
- [x] 依 design.md 與 test-cases.md 產出本分階段任務清單

---

## 階段 1：不依賴醫院資料的規則核心

| 模組 | 測試檔 | 對應案例 |
|---|---|---|
| R-WL 白名單 | `functions/tests/rules/test_whitelist.py` | TC-WL-01～04、TC-DATA-01、TC-BAD-02 |
| R-GUARD 輸出檢查 | `functions/tests/rules/test_output_guard.py` | TC-GUARD-01～04、TC-ROUTE-02／03／08、TC-SCOPE-03、TC-BAD-04、TC-AIF-02／03、TC-PROP-F1～F6、M1～M3、N1～N4 |
| R-METRIC 成效指標 | `functions/tests/rules/test_metrics.py` | TC-MET-01～11 |

- [x] 1.1 寫 R-WL 測試
- [x] 1.2 寫 R-GUARD 測試
- [x] 1.3 寫 R-METRIC 測試
- [x] 1.4 執行測試，確認失敗
- [x] 1.5 實作 R-WL
- [x] 1.6 實作 R-GUARD
- [x] 1.7 實作 R-METRIC
- [x] 1.8 執行測試，確認通過

## 階段 2：規劃流程控制與模型呼叫介面

| 模組 | 測試檔 | 對應案例 |
|---|---|---|
| R-ORCH 規劃流程控制 | `functions/tests/rules/test_plan_pipeline.py` | TC-GUARD-05、TC-RETRY-01～06、TC-CHK-01～05、TC-AIF-01～09、TC-BAD-05、TC-PROP-N6 |
| A-CLIENT 模型呼叫介面(含假客戶端) | `functions/tests/ai/test_claude_client.py` | TC-AIF-01～04、AC-NFR01.2、TC-WL-01 |

- [x] 2.1 寫 R-ORCH 測試(以假的 AI 客戶端與假的服務台備援注入)
- [x] 2.2 寫 A-CLIENT 介面測試(不呼叫真實 API)
- [x] 2.3 執行測試，確認失敗
- [x] 2.4 實作 R-ORCH
- [x] 2.5 實作 A-CLIENT 介面與假客戶端
- [x] 2.6 執行測試，確認通過

## 階段 3：示範草案模式(AI 未接上真實金鑰前)

> 測試檔：`functions/tests/rules/test_demo_drafts.py`(TC-DEMO-01～06)。載入範例後送簽、簽核走一般流程，於階段 5、9 驗收。
>
> 需求來源：小組指示「AI 還沒接上真的金鑰之前，提供『載入示範草案』的功能，讓我可以先驗收審查與確認的流程」。開始前需先確認細節(見下方「開始前待確認」)，並先寫進 decisions.md 與 design.md。

- [x] 3.0 釐清示範草案的細節，寫入 decisions.md、design.md
- [x] 3.1 寫示範草案模式的測試
- [x] 3.2 執行測試，確認失敗
- [x] 3.3 實作示範草案模式
- [x] 3.4 執行測試，確認通過

## 階段 4：依賴醫院資料的規則

> 測試資料來源：D-037(讀取 `mock_data_draft/`)。

| 模組 | 測試檔 | 對應案例 |
|---|---|---|
| R-STATIC 靜態資料 | `functions/tests/rules/test_static_data.py` | TC-VER-01、TC-CAND-07 |
| R-CAND 下一站候選 | `functions/tests/rules/test_candidates.py` | TC-EX-01、TC-CAND-01～07 |
| R-ROUTE 路線檢查 | `functions/tests/rules/test_route_check.py` | TC-ROUTE-01～08、TC-DATA-01 |
| R-DEP 依賴檢查 | `functions/tests/rules/test_dependency_checker.py` | TC-EX-01、TC-CAND-05／06 |
| R-DESK 服務台備援 | `functions/tests/rules/test_service_desk.py` | TC-DESK-01～09、TC-SCOPE-01 |

- [x] 4.1 寫 R-STATIC、R-CAND、R-ROUTE、R-DEP、R-DESK 測試
- [x] 4.2 執行測試，確認失敗
- [x] 4.3 實作 R-STATIC、R-CAND、R-ROUTE、R-DEP、R-DESK
- [x] 4.4 執行測試，確認通過

## 階段 5：進度、版本、通知與影響

| 模組 | 測試檔 | 對應案例 |
|---|---|---|
| R-PROGRESS | `functions/tests/rules/test_progress.py` | TC-ORD-01、02、04～06、TC-PROG-01、02、TC-DATA-02、06、08、09 |
| R-VERSION | `functions/tests/rules/test_versioning.py` | TC-VER-02～04、TC-REV-01～09、TC-SET-01～08 |
| R-NOTIFY | `functions/tests/rules/test_notify.py` | TC-ORD-01／02、TC-IMP-05 |
| R-IMPACT | `functions/tests/rules/test_impact.py` | TC-IMP-01～07 |
| R-QUEUE | `functions/tests/rules/test_queue_mock.py` | TC-TIME-01～04、06、TC-DATA-03、TC-DATA-10 |

- [x] 5.1 寫測試
- [x] 5.2 執行測試，確認失敗
- [x] 5.3 實作
- [x] 5.4 執行測試，確認通過

## 階段 6：登入、權限與求助

| 模組 | 測試檔 | 對應案例 |
|---|---|---|
| R-AUTH | `functions/tests/rules/test_auth_mock.py` | TC-AUTH-01～08 |
| R-RBAC | `functions/tests/rules/test_rbac.py` | TC-RBAC-01～07、TC-REV-02、TC-SET-02、TC-PROXY-03、TC-ORD-03 |
| R-HELP | `functions/tests/rules/test_help_alert.py` | TC-HELP-02～06 |
| Firestore 規則 | `tests/firestore-rules/rules.test.ts` | TC-FSR-01～09、TC-TIME-05 |

- [x] 6.1 寫測試
- [x] 6.2 執行測試，確認失敗
- [x] 6.3 實作
- [x] 6.4 執行測試，確認通過

## 階段 7：AI 模組接上 Claude API

> 前提：小組提供 `ANTHROPIC_API_KEY`(放在 `functions/.secret.local`)。

| 模組 | 測試檔 | 對應案例 |
|---|---|---|
| A-PLAN | `functions/tests/ai/test_planner.py` | TC-AICALL-01～08、TC-TIME-01／02／04、TC-HELP-05、TC-SCOPE-01／03 |
| A-CHECK | `functions/tests/ai/test_agent_checker.py` | TC-CHK-02～04、TC-AGENT-01～03 |

- [x] 7.1 寫測試(以錄製或假的回應為主，真實呼叫只做煙霧測試)
- [x] 7.2 執行測試，確認失敗
- [x] 7.3 實作
- [x] 7.4 執行測試，確認通過(真實 API 煙霧測試 TC-AICALL-08 已於 2026-12-01 有金鑰後通過)

## 階段 8：後端 API 與 Emulator 整合

| 範圍 | 測試檔 | 對應案例 |
|---|---|---|
| 登入、規劃、補充、代填、求助 API | `functions/tests/integration/test_api_auth.py`、`test_api_plan.py`、`test_api_help.py` | TC-API-01～13、TC-DATA-02／06／07／09、TC-PROXY-01／02、TC-REJ-04／06～08 |
| 變更流程、醫囑推送 API | `functions/tests/integration/test_api_change_flow.py` | TC-API-14～16 |
| Firestore 鏡射、Hosting 煙霧測試 | `functions/tests/integration/test_api_store.py` | TC-API-17／18、NFR-02 |

> 前提：D-043(登入、憑證、規劃用假客戶端)。

- [x] 8.1 寫整合測試
- [x] 8.2 執行測試，確認失敗
- [x] 8.3 實作 Flask 路由與 Firestore 存取
- [x] 8.4 執行測試，確認通過

## 階段 9：前端(病人端 6 個畫面與後台)

| 範圍 | 測試檔 | 對應案例 |
|---|---|---|
| 病人端 | `frontend/src/pages/__tests__/*.test.tsx`、`frontend/src/__tests__/routes.test.tsx`、`frontend/src/components/__tests__/HelpButton.test.tsx` | NFR-03、TC-TIME-01～03、TC-HELP-01、TC-PROP-M4／M5、TC-UI-01～17 |
| 後台 | `frontend/src/admin/__tests__/*.test.tsx` | FR-26、FR-27、TC-PROXY-03、TC-UI-18～24 |
| 前端用唯讀 API(D-045) | `functions/tests/integration/test_api_read.py` | TC-READ-01～12 |

- [x] 9.1 寫前端測試(Vitest + React Testing Library)
- [x] 9.2 執行測試，確認失敗
- [x] 9.3 實作
- [x] 9.4 執行測試，確認通過(前端 33 個、後端 348 個通過；`npm run build` 通過)
- [x] 9.5 介面改版 v2(`ui-design.md` 第 10 節；neon 實作、Claude 審查。前端 57 個測試通過、build 通過、lint 2 個既有 warning；病人端與後台已在瀏覽器逐頁看過，規劃結果卡片與 200% 字級待驗)
- [x] 9.6 醫院地圖示意平面圖(`ui-design.md` 10.7、TC-UI-32～37；節點沒有座標，以路段連線算出固定排版，標示「示意圖，非實際比例」)；分頁列文字在 200% 字級不再重疊
- [x] 9.7 後台審核／簽核分頁瀏覽器檢查(`ui-design.md` 10.8、TC-API-19、TC-UI-40～41)：自己審自己的訊息、停用按鈕、白話摘要

## 階段 10：端到端驗收

- [x] 10.1 以模擬病人跑完 TC-EX-01 全流程(`test_e2e_ex01.py` 以腳本化假 AI 跑完；另在完整 Emulator 與瀏覽器走過登入→起點選擇→無金鑰轉服務台備援。真實 AI 的 TC-EX-01 待金鑰)
- [x] 10.2 依 test-cases.md 第 7 節性質，人工抽查 AI 說明文字(D-022)(2026-12-01 用真實 Claude 抽查 5 次：3 份已發布說明沒有診斷類內容、沒有 mock_id；2 次轉服務台；另發現 4 個待決問題，見 DEVLOG)

## 階段 11：產品化改版(2026-12-01 使用者指示)

- [x] 11.1 今日行程必須經 AI 確認才顯示(D-049、TC-API-20～21、TC-UI-42～43)；AI 對話頁加可點選的範例問題
- [x] 11.2 醫院地圖：草擬座標／走廊／牆壁資料(D-050)；繞牆路線、縮放拖曳、聚焦路線、逐步導覽(TC-MAP-01～、TC-UI-44～)
- [x] 11.3 引入 UIverse 元件、發表會等級的視覺與動態(D-051、D-052；`THIRD_PARTY.md`)
- [x] 11.4 後台入口：登入頁互相連結、說明 `/admin` 網址(TC-UI-48)
- [x] 11.5 預設起點一樓正門(D-053、TC-API-22～23)；對話輸入列改無外框浮動膠囊；桌面版型(D-054、TC-UI-49～50)

## 階段 12：部署(D-055)

- [x] 12.1 後端可由 Firestore 讀取模擬資料(TC-DEP-01～02)；祕密以環境變數掛載
- [x] 12.2 `scripts/seed_mock_data.py` 上傳模擬資料
- [x] 12.3 兩個 Hosting 站台(client、admin)；admin 建置模式根網址進 `/admin`(TC-DEP-03)
- [x] 12.4 實際部署到 aihealthcare-51126 並以線上網址檢查
- [x] 12.5 WIF 與 GitHub Actions 自動部署

## 階段 13：使用者回饋改版(2026-12-01 第二輪)

- [x] 13.1 後台模型設定：模型代號、思考等級、逾時等(D-056)
- [x] 13.2 品牌圖標與名稱、使用者標示、Enter 送出、移除補充欄位、輸入提示、偏好設定(D-059)
- [x] 13.3 「已抵達／已完成」推進下一站(D-058)
- [x] 13.4 號碼等候估算與隨機叫號(D-057)

## 階段 14：Firestore 模擬資料重整(D-060)

- [x] 14.1 集合／欄位對應與「組回檔案」(TC-MOCK-01～03)
- [x] 14.2 重寫擬真資料(去標註、擴充)並更新引用的帳號編號
- [x] 14.3 上傳到 aihealthcare-51126 的 Firestore(新集合已上傳；舊的 `mock_data` 待新版後端部署後刪除)

## 階段 15：第三輪回饋(2026-12-02)

- [x] 15.1 求助通報續報與 10 秒倒數(D-061、TC-HELP-10～12)
- [x] 15.2 兵役體檢流程、規則與資料(D-062、TC-PUR-01～05)
- [x] 15.3 帳號清單 `ACCOUNTS.md`(D-063，已列入 .gitignore)

## 階段 16：擴充就醫流程(D-064)

- [x] 16.1 就醫目的由 2 種擴充為 6 種(TC-FLOW-01)
- [x] 16.2 新站點、地圖節點、檢查項目、流程步驟與病人資料(本機，不進版控)
- [x] 16.3 各流程可從頭走到尾(TC-FLOW-02～07)
- [ ] 16.4 部署新版後端並上傳到 aihealthcare-51126 的 Firestore

## 階段 17：規格書補充版

- [x] 17.1 對照原規格與現況，建立 `AI-specification-v2.md`(原檔不動)
- [ ] 17.2 小組核對補充版的狀態標記與第 10 章新增待確認

## 階段 18：地圖調整

- [x] 18.1 移除「全部樓層」(D-065、TC-UI-58)

## 階段 19：桌面版面重新設計(D-066)

- [x] 19.1 桌面版型：導覽、主欄＋側欄、地圖首屏、導覽資料分組、個人頁、後台表單
- [x] 19.2 逐頁瀏覽器驗收(桌面 1440 與手機 390)

## 階段 20：後台擴充(D-067，由 codex 實作、Claude 驗收)

- [x] 20.1 生效設定檢視與提示詞／工具／流程依賴表編輯(TC-ADM-01～03)
- [x] 20.2 指標 A、B(TC-ADM-04～05)
- [x] 20.3 站點登錄與核查(TC-ADM-06～08)
- [x] 20.4 臨時變動通知與病人端通知(TC-ADM-09～10)
- [x] 20.5 求助通報處理(TC-ADM-11)
- [x] 20.6 操作紀錄與分頁權限(TC-ADM-12～13)
- [x] 20.7 AI-specification-v2 補入桌面重設計與後台擴充

## 階段 21：同步與去重複(D-068)

- [x] 21.1 使用者資訊頁移除「今日行程」(TC-UI-61)
- [x] 21.2 就醫進度以 Firestore 為準(TC-SYNC-01)
- [x] 21.3 current-plan API 與病人端輪詢，服務台代填的結果病人看得到(TC-SYNC-02～03、TC-UI-62)

## 階段 22：引導使用者說明意圖(D-069)

- [x] 22.1 泛稱句型判斷與 need_intent 回覆(TC-INTENT-01～03)
- [x] 22.2 對話頁顯示建議意圖並可點選(TC-UI-63)

## 階段 23：回饋調整(D-070)

- [x] 23.1 AI 反問(need_clarification)、候選限制欄位說明(TC-CLR-01～04)
- [x] 23.2 建議清單加「其他（請自行輸入）」(TC-UI-64)
- [x] 23.3 求助倒數圓盤與共用伺服器時間(TC-HELP-13～14)
- [x] 23.4 使用者資訊頁顯示使用者 ID(TC-ID-01～02)

## 階段 24：期末作業 AI 規格書(約 5 頁)

- [x] 24.1 依專案現況撰寫 `deliverables/ai-spec-final.html`(PDF 同名)，含問題背景、使用者、User Story、輸入、輸出、AI 任務、流程圖、風險與倫理
- [x] 24.2 由 agy(hydrogen medium)審查並修正，Claude 逐項核對事實後採用
- [x] 24.4 依期中簡報補入文獻數據與 PICO，輸出 `deliverables/ai-spec-final.docx`(含流程圖)
- [ ] 24.3 小組核對內容(證據來源、基準值、文獻書目)並決定繳交格式

## 階段 25：地圖新增太平間(D-071)

- [x] 25.1 就醫目的 morgue、流程與站點、地圖節點與牆(TC-MORGUE-01～04)

## 階段 26：回饋調整(D-072～D-074)

- [x] 26.1 不適偵測與「我需要求助」(TC-DIS-01～03)
- [x] 26.2 「我想去 XXX」直接指引(TC-GO-01～04)
- [x] 26.3 登入狀態保存(TC-SESS-01～03)

## 階段 27：開啟新行程與反問修正(D-075)

- [x] 27.1 開啟新行程(TC-NEW-01～02)
- [x] 27.2 目的明確不反問、反問帶問題、建議去重(TC-CLR-05～07)

## 階段 28：導覽頁完整流程(D-076)

- [x] 28.1 依就醫目的顯示完整流程(TC-GUIDE-01～02)

## 階段 29：對話頁路線地圖(D-077)

- [x] 29.1 下一站卡片附路線地圖，桌面右欄、手機下方(TC-CHATMAP-01～03)

## 階段 30：README 啟動說明

- [x] 30.1 README 補上後端、使用者前端、管理者前端的啟動方式

## 階段 31：路線折線與桌面懸浮側欄(D-078)

- [x] 31.1 折線去掉往回走的部分(TC-MAP-08)
- [x] 31.2 桌面對話頁右側懸浮側欄(TC-CHATMAP-03～04)

## 階段 32：整趟時間下限(D-079)

- [x] 32.1 整趟估計不得小於步行＋等候(TC-TIME-LB-01～04)

## 階段 33：對話紀錄保存(D-080)

- [x] 33.1 對話紀錄存在分頁內，登入／登出／開啟新行程清除(TC-CHAT-SAVE-01～03)

## 階段 34：路線地圖樓層切換、模擬走動與路線清單縮短(D-081)

- [x] 34.1 單層地圖＋左右切換＋模擬走動跟隨＋抵達確認(TC-WALK-01～04)
- [x] 34.2 下一站路線清單縮短(TC-ROUTE-COMPACT-01)
- [x] 34.3 模擬走動按鈕縮小，移到地圖卡片右下角(TC-WALK-05)

## 階段 35：完成一站只用一個按鈕(D-082)

- [x] 35.1 抵達提示改一句話、移除對話確認按鈕、完成按鈕提醒(TC-DONE-02～03、TC-WALK-04)

## 階段 36：模擬走動緩慢行進(D-083)

- [x] 36.1 標記沿路線平順移動、暫停接續、減少動態效果時跳躍(TC-WALK-06)

## 階段 37：模型常數與套件管理(D-084)

- [x] 37.1 模型測試改 Sonnet、部署流程與 README 改用 pnpm

## 階段 38：桌面右側欄不超出視窗(D-085)

- [x] 38.1 側欄高度依實際上緣計算、時間資訊 2×2 小卡、可捲動提示(TC-SIDE-FIT-01)

## 階段 39：求助通報給所有員工並附病人資料(D-086)

- [x] 39.1 四種員工角色可看、可標記已處理；通報附年齡、性別、醫囑、無障礙需求、今日行程進度(TC-HELP-04、TC-API-13、TC-FSR-06、TC-UI-22)

## 階段 40：文件整理(D-087)

- [x] 40.1 規格與開發文件搬到 docs/，更新根目錄文件的路徑，新增 docs/README.md 索引

## 階段 41：求助通報「最近已處理」排版

- [x] 41.1 已處理區塊加間距、標題樣式與有內距的紀錄卡(TC-UI-22b)

---

## 開始前待確認

| 編號 | 階段 | 問題 |
|---|---|---|
| ~~TK-01~~ | 3 | 已決定(D-038)：部分已決定(D-038)：開發端草擬多份範例；管理員在後台「模型設定」分頁按「使用範例」；驗收後台簽核流程。按鈕只放在「檢查者模式」欄位。載入內容在畫面上標示「範例」。接上真實金鑰後保留按鈕。~~仍待確認~~ 全部已決定 |
| ~~TK-02~~ | 4 以後 | ~~自動化測試的醫院資料來源~~ → 已決定：D-037(讀取 `mock_data_draft/`，資料夾不存在時略過) |
