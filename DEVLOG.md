# DEVLOG.md — 開發日誌

## 2026-11-23 — 規格書加上需求編號

- 在 AI-specification.md 的可驗證條文前加上 [REQ-章節-序號]，使用者故事加上 [US-xx]。
- 共 29 條 REQ(第 1 章 2、第 2 章 1、第 3 章 9、第 4 章 4、第 5 章 4、第 6 章 6、第 7 章 3)，2 則 US。
- 驗證：移除編號後與原規格書逐字相同，內容未增刪改寫。

## 2026-11-23 — 產出 requirements.md

- 依 AI-specification.md 整理出 25 條 FR、4 條 NFR、38 條 AC(Given/When/Then)，29 條 REQ 全部有對應。
- MVP 歸屬只依 [REQ-07-03] 判定；規格未標示歸屬的項目列入 Q-01。
- 列出 19 項待釐清事項(Q-01～Q-19)，其中 Q-02 為 REQ-04-02 與 REQ-04-01／CLAUDE.md 第 4 條的衝突。

## 2026-11-23 — 釐清待釐清事項

- 逐題訪談 requirements.md 的 Q-01～Q-19，決定寫入 decisions.md 的 D-001～D-019。
- 小組未說明理由的地方，一律記為「未說明」；沒有回答的子題記為「未決」。
- 主要未決事項：正式版簡訊認證與資料授權(D-005、D-006)、指標 B 與基準／目標值(D-014)、流程依賴表與樓層圖由誰確認(D-019)。

## 2026-11-23 — 依決策更新 requirements.md

- 依 D-001～D-019 更新各 FR 的 MVP 歸屬、描述與 AC；新增 FR-26(單一後台角色分頁，D-012)與 NFR-05(簡單樓層圖，D-019)。
- FR-11 改為「僅文件」、FR-18 改為「不實作」。
- Q-01～Q-19 標記為已決定；從 decisions.md 的未決與已知限制整理出 Q-20～Q-34。

## 2026-11-23 — 補上八項暫定決策假設

- 在 decisions.md 補寫 D-005、D-006、D-009、D-012、D-013、D-014、D-018、D-019 的暫定方案，供小組確認。
- 指標基準值待量測；涉及正式版的資料授權、介接及院內分工待合作醫院確認。

## 2026-11-23 — 補齊第二輪 Q-20～Q-34 暫定假設

- 將每題的暫定答案併入對應的決策條目，並更新 requirements.md 第 4.2 節的狀態。
- 補上原型驗證碼、檢查模式、部門更新代理審核、模擬醫囑、計時路段、變動通知、服務台備援、重試與工具、求助欄位、時間標示、版本編號及線上模型。

## 2026-11-23 — 原型模型改為 Claude Haiku

- 依小組指示，D-001 的 Q-34 由 OpenAI 暫定方案改為 Claude API 的 `claude-haiku-5-5`；requirements.md NFR-01 同步更新。

## 2026-11-23 — 整併暫定假設至 requirements.md

- 將 decisions.md 中原型相關的暫定假設寫成驗收條件，標示「(暫定，D-xxx)」，共新增 29 條暫定 AC；AC 總數 81 條。
- 新增 AC-NFR01.2、AC-NFR01.3(Claude API `claude-haiku-5-5` 與無法使用時的備援)；FR-25 納入指標 B。
- 正式版才適用的暫定假設(簡訊門號、資料授權、醫囑同步、SSO)未寫入 AC，仍留在 decisions.md。

## 2026-11-23 — 第二輪暫定假設轉為確定決策

- 依小組指示，decisions.md 中 19 處「暫定假設」改為「決定」；只剩合作醫院需確認的部分保留「待確認」。
- requirements.md 移除 29 條 AC 的「暫定」標示，4.2 節改為「已決定」；新增 AC-25.6(試辦目標，基準值量測後驗收)。
- 順手修正 decisions.md 三處過時引用：見 Q-15 → D-015、見 Q-16 → D-016、D-015 的「櫃檯」→ 服務台。

## 2026-11-23 — 產出 design.md 與建置 Firebase emulators

- design.md：規則模組 16 個(R-*)、AI 模組 3 個(A-*)；資料單向流動(輸入凍結＋雜湊比對、AI 只回傳候選 id)；R-GUARD 三類檢查；AI 失敗備援；需求→模組→測試檔對照表；設計待決事項 DD-01～DD-07。
- 提示詞檔由程式逐行複製規格原文產生；test_prompts_verbatim.py 檢查逐字相同。
- 後端：Python 3.12 venv(uv)、Flask app 包在 Cloud Functions `api`(asia-east1)；先寫 test_health.py(失敗)再實作，pytest 3 項通過。
- 前端：Vite + React + TypeScript 骨架，dev server 將 /api 代理到 Functions emulator。
- Emulators：auth 9099、functions 5001、firestore 8080、hosting 5100(5000 被 macOS AirPlay 佔用)、UI 4000；專案 demo-aiguide。煙霧測試全部 200，/api/health 經 Hosting 轉發回傳 {"status":"ok"}。
- firestore.rules 暫時全部拒絕，待撰寫規則測試後再開放讀取。

## 2026-11-23 — DD-01 決定(D-020)

- 下一站從 R-CAND 候選挑選；路線由 LLM 以樓層圖節點序列自由描述，新增規則模組 R-ROUTE 檢查是否可走。
- design.md 同步更新；DD-06(路線候選)因此不適用。

## 2026-11-23 — DD-02 決定(D-021)

- R-GUARD(格式／必含／不得出現，含「下一站屬於候選」)一律執行；R-ROUTE、R-DEP 依檢查者模式由規則或 A-CHECK 負責。design.md 同步更新。

## 2026-11-23 — DD-03 決定(D-022)

- 說明文字暫不做診斷類詞彙檢查，僅靠 Schema 與提示詞原文；AC-21.2 改以人工抽查驗證。design.md 同步更新。

## 2026-11-23 — DD-04 決定(D-023)

- 逾時秒數與 max_tokens 列為可在後台調整的模型設定(需簽核)；初始值與總等待上限未決，DD-04 保留未決部分。

## 2026-11-23 — DD-05 決定(D-024)

- 模擬資料由開發端產出 JSON 草稿並附來源，小組依 D-019 核對後放入 mock_data/。design.md 同步更新。

## 2026-11-23 — DD-07 決定(D-025)

- 模擬病人、亂碼身分證格式、固定測試碼併入 D-024 草稿；測試碼放 functions/.secret.local。DD 第一輪問完，DD-04 初始值仍未決。

## 2026-11-23 — 模擬資料草稿(D-024、D-025)

- 參考衛福部「門診就醫流程範本」(其餘 3 份醫院文件無法讀取)，草擬虛構醫院：2 層樓、21 節點、21 路段、10 站點(含 2 處服務台)、2 地標、7 步驟依賴表、2 檢查項目、4 位模擬病人。
- 模擬身分格式 MOCK-XXXXXX；固定測試碼只寫在本機 functions/.secret.local，repo 提供 .secret.local.example。
- scripts/validate_mock_data.py 檢查參照、連通、無障礙可達、依賴無循環、病人欄位等於 D-006；草稿通過，並以注入錯誤確認能抓到問題。
- REVIEW.md 列 7 項待小組核對(含「抽血是否須先批價」與 D-014 路段的不一致)。
- 依小組指示，mock_data_draft/ 改為不推送：加入 .gitignore，草稿只保留在本機，待核對後再決定是否納入版控。

## 2026-11-23 — 產出 test-cases.md

- 第一案例 TC-EX-01 採規格範例(US-1-S1 抽血後回等候區、R4.5-S1 領藥依賴批價)，附候選計算與路線長度的人工推算。
- 17 條規則各含一般／邊界／差一點；數字規則(重試上限 0～3、30 分鐘提醒、指標 A 10%、指標 B 95%)用數值邊界，其餘用沒填／只填一半／同時符合多項。
- 另含資料缺漏、資料異常、AI 失敗、使用者不採用 AI 內容，以及 AI 輸出的格式／必有／不得有性質，共 140 案例。
- 測試資料引用 mock_data_draft(未定案)；規格未定義的預期結果列為 TQ-01～TQ-08。

## 2026-11-23 — TQ-01 決定(D-026)

- 時間估計為 0 或負數時顯示「暫無估計」，不重試、不設上限；同步 requirements.md(AC-15.6)與 test-cases.md(TC-TIME-04、新增 TC-TIME-06)。

## 2026-11-23 — TQ-02 決定(D-027)

- 部門變更審核改為不計時、沒有時限，取消 D-009 的 30 分鐘提醒；AC-19.5 改寫，TC-REV-04～07 更新。新增待確認 TQ-02b(原審核人員不在時是否提醒代理人)。

## 2026-11-24 — TQ-02b 決定(D-028)

- 審核人員不在時也不提醒代理人；AC-19.5、TC-REV-07、design.md R-VERSION 同步更新。

## 2026-11-24 — TQ-03 決定(D-029)

- 小組授權開發端訂定：單次逾時 30 秒、max_tokens 16000、重試總等待上限 60 秒、effort 用預設；新增 AC-NFR01.4，TC-SET-05／TC-AIF-04 改寫並新增 TC-AIF-07～09；design.md DD-04 結案。

## 2026-11-24 — TQ-04 決定(D-030)

- 缺少無障礙需求時視為無需求；新增 AC-13.3，TC-DATA-01 補上預期結果。

## 2026-11-24 — TQ-05 決定(D-031)

- 沒有輸入今日事務時不觸發規劃、不呼叫 AI；例外為服務台直接指派行程(新功能，待定義)。新增 AC-08.2、TC-DATA-06～08，衍生 TQ-05b、TQ-05c。

## 2026-11-24 — TQ-05b 決定(D-032)

- 去掉頭尾空白後為空即視為沒有輸入；AC-08.2 補充，TC-DATA-06 補預期結果、新增 TC-DATA-09。

## 2026-11-24 — TQ-05c 決定(D-033)

- 服務台代填今日事務(後台新分頁，流程與病人自填相同)；新增 FR-27(AC-27.1～27.3)、design 對照表列、TC-PROXY-01～03，TC-DATA-07 補預期結果。

## 2026-11-24 — TQ-06 決定(D-034)

- 模擬叫號缺資料時顯示「暫無資料」；新增 AC-15.7、TC-DATA-10，TC-DATA-03 補預期結果。

## 2026-11-24 — TQ-07 決定(D-035)

- 使用者可補充一句需求後重新規劃；新增 FR-28(AC-28.1～28.3)、design 對照表列、TC-REJ-04 改寫與 TC-REJ-06～08。

## 2026-11-24 — TQ-08 決定(D-036)，TQ 全部釐清

- 不偵測使用者偏離路線(Demo 不需定位)；TC-REJ-05 補預期結果。TQ-01～TQ-08(含 TQ-02b、05b、05c)全部有決定：D-026～D-036。

## 2026-11-27 — 產出分階段 tasks.md；完成階段 1(不依賴醫院資料的規則核心)

- tasks.md 分 10 個階段，每個模組都是先寫測試再實作；列出開始前待確認 TK-01(示範草案細節)、TK-02(測試用醫院資料來源)。
- 先寫測試：test_whitelist.py(7)、test_output_guard.py(30)、test_metrics.py(13)。第一次執行：3 個測試檔都因模組不存在而無法載入(紅燈)。
- 修正：tests/ 子目錄的 __init__.py 會讓 `rules` 指到測試目錄，改用 pytest.ini 的 importlib 模式。
- 實作：rules/whitelist.py(D-006、D-030)、rules/output_guard.py(design §4、D-020、D-021、D-022、D-026)、rules/metrics.py(D-014，以 Fraction 計算避免邊界誤差)。
- 第二次執行：53 項全部通過(含既有的健康檢查與提示詞逐字檢查)。
- 判讀說明：D-014「資料缺漏筆數」實作為「沒有開始時間」的紀錄；「中止」為有開始、沒有抵達。

## 2026-11-27 — TK-02 決定(D-037)

- 階段 4 以後的測試讀取 mock_data_draft/；資料夾不存在時略過並註明原因。

## 2026-11-27 — TK-01 部分決定(D-038)

- 示範草案：管理員在後台模型設定分頁按「使用範例」載入開發端草擬的範例，驗收簽核流程；放按鈕的欄位等細節仍待確認，階段 3 暫停。
- TK-01：「使用範例」按鈕只放在「檢查者模式」欄位(D-038 補充)。
- TK-01：範例內容在畫面上標示「範例」(D-038 補充)；剩「接上真實金鑰後是否保留按鈕」待確認。

## 2026-11-27 — 任務 3.0 完成(TK-01 全部決定)

- 接上真實金鑰後保留「使用範例」按鈕(D-038)；design.md 補上示範草案說明；3.0 打勾。
- 階段 3 的 3.1 起可開始。

## 2026-11-27 — 階段 2 完成(R-ORCH、A-CLIENT 介面)

- 先寫測試：`tests/rules/test_plan_pipeline.py`(R-ORCH)、`tests/ai/test_claude_client.py`(A-CLIENT)；執行後因模組不存在而全部失敗。
- 實作：`rules/plan_pipeline.py`(設定、PlanInput 雜湊、重試、檢查者模式、60 秒總上限、備援)、`ai/claude_client.py`(介面、請求組成、缺金鑰行為)、`ai/fake_client.py`(假客戶端與時鐘)。
- 全部測試 97 個通過。真實 API 呼叫留到階段 7；R-ROUTE、R-DEP、R-DESK 在階段 4，目前以注入的假物件代替。
- 開發端自行解讀的地方(需小組確認)：(1) 模型拒絕回應與無法連線直接轉服務台，不重試；逾時與 `max_tokens` 截斷計入重試。(2) Agent 檢查結果拿不到時，該次不發布並計入重試，而非直接轉服務台。(3) 輸入雜湊不一致時顯示 AI 無法使用的文案。(4) TC-CHK-05(模式變更簽核前仍用舊模式)屬 R-VERSION，留到階段 5。

## 2026-11-27 — D-039

- 小組確認階段 2 的四項解讀，記為 D-039。

## 2026-11-27 — 階段 3 完成(R-DEMO 範例草案)

- 先改文件：test-cases.md 新增 2.19 TC-DEMO-01～06(總數 161)、design.md 模組表新增 R-DEMO、tasks.md 註明測試檔。
- 先寫測試 `tests/rules/test_demo_drafts.py`，執行後因模組不存在而失敗；再實作 `rules/demo_drafts.py`，全部測試 107 個通過。
- 範圍：本階段只做後端的範例清單與載入草稿(只有檢查者模式、標示「範例」、不改生效設定)。「使用範例」按鈕畫面在階段 9，送簽、簽核流程在階段 5、6 做完後一併驗收。
- 範例的說明文字由開發端依 D-008 草擬。

## 2026-11-27 — 階段 4 完成(R-STATIC、R-CAND、R-ROUTE、R-DEP、R-DESK)

- 先寫測試(5 個測試檔加 `tests/rules/conftest.py` 夾具，讀 `mock_data_draft/`，資料夾不存在時略過，D-037)；執行後因模組不存在而失敗。
- 實作：`rules/static_data.py`、`candidates.py`、`route_check.py`、`dependency_check.py`、`rule_checker.py`(R-ROUTE＋R-DEP，供 R-ORCH 注入)、`service_desk.py`。
- 全部測試：本機 158 個通過；移走 mock_data_draft 後 107 通過、51 略過。
- 備援文案三種：AC-04.2(重試用完)、AC-NFR01.3(AI 無法使用)、AC-21.3(超出範圍)；起點未知先請使用者選站，仍無法確認顯示「請詢問附近院內人員」。
- 開發端自行處理、需小組確認：(1) 起點已知但沒有可通行的服務台路線時，只顯示「請詢問附近院內人員」，**沒有**附服務台樓層(D-017 提到「可確認位置時提供服務台所在樓層」，但沒說是哪一個服務台)。(2) R-DEP 的判定：選定站點必須對應一個尚未完成、醫囑需要、且前置步驟都完成的步驟。(3) 服務台備援只用在 `retries_exhausted`、`ai_unavailable`、`out_of_scope` 三種情況。
- 未做：TC-VER-02～04、TC-VER 版本切換屬 R-VERSION(階段 5)；TC-DATA-04 目前只驗證缺依賴表會丟錯，轉備援的串接在階段 8。

## 2026-11-27 — D-040

- 小組決定：沒有可通行的服務台路線時先不附樓層，記為 D-040；目前程式已是這個行為，不需修改。

## 2026-11-27 — 階段 5 完成(R-PROGRESS、R-NOTIFY、R-VERSION、R-IMPACT、R-QUEUE)

- 先改文件：test-cases.md 新增 TC-ORD-05/06、TC-REV-08/09、TC-IMP-06/07、TC-SET-06/07/08、TC-PROG-01/02(總數 172)；tasks.md 更新對應案例。
- 先寫測試 5 個檔(`test_progress/notify/versioning/impact/queue_mock.py`)，執行後因模組不存在而失敗；再實作 `rules/progress.py`、`notify.py`、`versioning.py`、`impact.py`、`queue_mock.py`；全部測試 230 個通過。
- 開發端自行解讀、需小組確認：
  1. **路線變動通知的文案**：規格沒有指定，暫沿用 D-013 的「今日行程已更新，請確認下一站」。
  2. **重複推送同一醫囑**(病人已有)：視為沒有變動，不送通知(TC-ORD-06)。
  3. **工具組件**：四個已登錄的唯讀工具(查詢部門與站點、流程依賴、路線候選、模擬叫號)都可啟用或停用；路線檢查、白名單、就醫範圍權限不是工具，送簽時一律拒絕。「哪些算非必要工具」規格沒有逐項列出。
  4. **「使用哪一個線上模型」**：只要求是非空字串，可選清單規格沒有提供。
  5. **逾時秒數、max_tokens、總等待上限**的可設範圍規格沒有提供，只要求正整數。
  6. **「當前路段」**：路線中正在走的那一段；影響當前路段或目的站就立即通知並重新規劃，只影響後面路段或待完成站點則通知但可走完當前路段。
  7. 資料變更用「補丁」格式(路段欄位、站點欄位或移除站點)，只是原型內部表示。
- 未做：誰有資格送審、審核(角色權限)在階段 6；TC-ORD-03(權限)同樣在階段 6；資料存入 Firestore 在階段 8。

## 2026-11-27 — D-041

- 小組決定路線變動通知沿用「今日行程已更新，請確認下一站」，記為 D-041；程式註解已更新，行為不變。

## 2026-11-27 — 階段 6 完成(R-AUTH、R-RBAC、R-HELP、Firestore 規則)

- 先改文件：test-cases.md 新增 TC-AUTH-08、TC-HELP-06、2.21 TC-RBAC-01～07、2.22 TC-FSR-01～09(總數 190)；tasks.md 更新對應案例。
- 先寫測試：`test_auth_mock.py`、`test_rbac.py`、`test_help_alert.py`(三個檔因模組不存在而失敗)與 `tests/firestore-rules/rules.test.ts`(在原本「全部拒絕」的規則下，4 個「允許」案例失敗)。
- 實作：`rules/auth_mock.py`、`rbac.py`、`help_alert.py`；`static_data.py` 補上地標與通報單位；`firestore.rules` 開放讀取。
- 結果：Python 287 個通過；Firestore 規則 9 個通過(`scripts/test_firestore_rules.sh` 自行啟動與關閉 Emulator，因為 `firebase emulators:exec` 內建的 node 無法執行 ESM 的 vitest)。
- 開發端自行解讀、需小組確認：
  1. **Firestore 讀取範圍**：病人讀自己的 visits、guide_sessions、ai_plans、通知；護理行政讀資料版本、生效版本、變更送審、模型設定版本；部門人員讀資料版本、生效版本與本部門送審；護理站與服務台讀分派給自己單位的求助。病歷(patients)與指標原始紀錄前端不可讀。這是依 design.md 第 7.3 節與 D-012 的分頁表推出的。
  2. **權限動作**：「模擬操作」權限才能推送模擬醫囑(AC-14.2)；任何角色都不能直接改別人的進度、醫囑(AC-27 只允許服務台代填今日事務)。
  3. **部門範圍**：部門人員只能對「本部門」送出變更，但規格與模擬資料都沒有「站點屬於哪個部門」的對照，所以目前只比對送出時聲明的部門名稱，不檢查變更內容實際屬於哪個部門。
  4. **未知身分**：格式正確但不在模擬病人名單內時拒絕登入，錯誤只給代碼，沒有顯示文案(規格沒有指定)。
  5. **求助位置文字**：導引路段顯示為「起點→終點」(規格沒有指定格式)。
- 未做：AC-26.3 的預先建立模擬帳號(含部門名稱)；規格與模擬資料都沒有部門清單與帳號名單，需要小組決定，留到階段 8 準備 Emulator 資料時處理。

## 2026-11-27 — 後台模擬帳號與部門名單草稿(D-042)

- 小組選擇由開發端草擬、小組核對。新增 `mock_data_draft/accounts.json`(本機，不進版控)，並在 REVIEW.md 加第 8 項核對項目。
- 未改程式；階段 8 準備 Emulator 資料時引用。後台帳號的登入方式仍待決定。

## 2026-11-27 — 階段 8：後端 API 與 Emulator 整合

- 先改文件：D-043(後台登入＝帳號代號＋固定測試碼；自訂憑證；規劃用假客戶端)、design.md 7.5 API 一覽、test-cases.md 2.23(TC-API-01～18，總數 208)。
- 先寫測試並跑一次：`functions/tests/integration/` 20 個錯誤(缺 `app.store`／`app.auth_tokens`)。實作後：全部 Python 測試 308 通過、1 略過。
- 實作：`app/__init__.py`(12 條路由，只驗證憑證、檢查輸入、呼叫規則模組)、`app/store.py`(MemoryStore／FirestoreStore)、`app/auth_tokens.py`(LocalTokenService／FirebaseTokenService)；`main.py` 接上 Firebase 實作。未接 AI 客戶端前預設 `UnavailablePlanner`，規劃一律走服務台備援。
- 對照 Firestore Emulator：設 `FIRESTORE_EMULATOR_HOST` 後 FirestoreStore 版測試通過(22 通過)。
- **未驗證**：TC-API-18(Hosting 轉送 `/api/health`)。`scripts/test_api_emulator.sh` 因本機殘留的 Firestore Emulator 佔用 8080 無法啟動完整 Emulator；清掉殘留程序後再跑。
- 我自行解讀、請小組確認：
  - 沒有「最近確認的站點」也沒選起點時，API 不呼叫 AI，回 `needs_start_selection`(依 AC-04.4)。
  - 沒有任何下一站候選時回 `no_candidates`(文件沒寫這種情況的畫面)。
  - 補充需求以換行附加在今日事務後面(AC-28.1 沒指定格式)。
  - 原型的版本與審核狀態只存在後端程序記憶體，重啟後回到 v1／s1；只有鏡射的紀錄保留。
  - 導引工作階段(R-IMPACT)與站點完成登錄、指標紀錄的 API 尚未接上，留待階段 9／10 需要時補。
- 補驗證：清掉殘留的 Emulator 後，`scripts/test_api_emulator.sh` 在完整 Emulator 下 23 個全數通過(含 TC-API-18 Hosting 轉送)。

## 2026-11-29 — 階段 7：AI 模組接上 Claude API(沒有真實金鑰，以假 SDK 驗證)

- 先改文件：D-044(錯誤分類、SDK 不自動重試、檢查者的輸入與失敗處理)、test-cases.md 2.24(TC-AICALL-01～08、TC-AGENT-01～03，總數 219)。
- 先寫測試並跑一次：`tests/ai/test_planner.py`、`test_agent_checker.py` 載入失敗(缺 `PLAN_OUTPUT_SCHEMA`、`ai.agent_checker`)。實作後全部 Python 測試 336 通過、3 略過。
- 實作：`ai/claude_client.py`(結構化輸出 JSON Schema、`call_model`、真實 `ClaudePlannerClient.plan`，`max_retries=0`)、`ai/agent_checker.py`(A-CHECK)；`app/__init__.py` 有金鑰就用真實客戶端，沒有就走服務台備援；檢查者模式含 Agent 時沒有金鑰一律「拿不到結果」；提示詞優先用版本化設定，沒改過就用規格原文提示詞檔。
- **未驗證**：TC-AICALL-08 真實 API 煙霧測試——目前沒有 `ANTHROPIC_API_KEY`(環境變數與 `functions/.secret.local` 都沒有)，已略過。拿到金鑰後執行 `ANTHROPIC_API_KEY=... pytest tests/ai -k smoke`。
- 我自行解讀、請小組確認(D-044)：429 與金鑰錯誤直接轉服務台備援；檢查者與規劃用同一個模型；回應被截斷算計入重試。
- 已知缺口：結構化輸出的 Schema 保證格式，但真實模型是否照 `planner.system.md` 的規格原文挑對候選與路線，只有真實呼叫才能驗，屬階段 10 的人工抽查(D-022)。

## 2026-11-29 — 階段 9：前端(病人端 6 個畫面與後台)

- 發現缺口並請示：文件沒寫前端如何取得地圖、導覽資料、個人資訊與叫號資料。使用者選「新增唯讀 API」，記為 D-045。
- 先改文件：D-045、design.md 7.5(新增 `GET /api/me`、`/api/static`、`/api/staff/demo-examples`、`/api/staff/requests`，規劃回覆新增 (a)(d) 顯示文字與叫號)、test-cases.md 2.25(TC-READ-01～12)與 2.26(TC-UI-01～24)，總數 254。
- 草擬模擬叫號資料 `mock_data_draft/queue.json`(本機草稿不進版控；刻意缺幾項以展示「暫無資料」)，README、REVIEW 已補列，待小組核對。
- 先寫測試並跑一次：後端 `test_api_read.py` 11 個失敗；前端 10 個測試檔因缺模組全數載入失敗。
- 實作：後端唯讀 API、`VersionStore.map_layout`、員工登入多回 `department`、代填回覆帶 `patient_name`；前端 Vite + React + react-router，`AppContext`(登入時把自訂憑證換成 ID 憑證，D-043)、6 個病人端畫面＋側邊欄求助、後台 7 個分頁(只渲染後端回傳的分頁)。
- 結果：前端 33 通過；後端 348 通過、3 略過；`npm run build`(含型別檢查)通過；oxlint 只有 2 個警告。
- 我自行解讀、請小組確認(D-045)：服務台以「輸入模擬身分」找病人，送出後才看到姓名；叫號資料為靜態檔；模型設定分頁目前只有「檢查者模式」與「重試上限」兩欄(提示詞、流程依賴表、工具、逾時等欄位的編輯畫面未做)；求助通報以每 5 秒輪詢取代即時推送；重新整理頁面會登出(沒有保存登入狀態)。
- 未驗證／未做：畫面尚未在瀏覽器對真實 Emulator 走過一遍(留給階段 10)；求助後「前往顯眼地標」的路線引導，後端求助 API 沒回傳，前端只顯示已通報訊息；Firebase 正式專案設定(`VITE_FIREBASE_*`)尚未決定，目前預設 `demo-aiguide` 並在 localhost 連 Auth Emulator。

## 2026-11-29 — 階段 10.1：TC-EX-01 端到端

- 新增 `functions/tests/integration/test_e2e_ex01.py`：林曉安登入→已完成掛號、看診→AI 先選「領藥」被擋下並記錄 1 筆錯誤→重選「抽血」發布(名稱由規則程式查出)→抽血完成後引導至報告等候區，所有候選都不含「領藥」。Python 全部 349 通過、3 略過。
- 在完整 Emulator(Hosting 5100)用瀏覽器走過：登入(自訂憑證換 ID 憑證成功)→送出今日事務→要求選起點→選「掛號報到櫃檯」→沒有金鑰，顯示服務台備援文字與路線。
- **未完成**：10.2(人工抽查 AI 說明文字，D-022)需要真實金鑰；沒有金鑰，TC-EX-01 的「AI 真的挑對候選與路線」也只能以假 AI 驗證。Emulator 已關閉。
- 觀察：站點完成登錄沒有對外 API 與畫面，端到端的第 4 步以測試直接寫入後端狀態；正式展示需要補。

## 2026-11-30 — 安裝 apple-hig 技能並起草 DESIGN.md

- 讀取使用者提供的《Apple 設計規範 AI 操作指南》(ChatGPT 連結需登入，改用檔案)。依指南在專案安裝 `daft2/apple-hig-skill` 的 `apple-hig`(`--agent claude-code --copy`，使用者授權)：`.claude/skills/apple-hig/` 8 個檔案完整，`skills-lock.json` 記錄來源。本專案是 Web，不裝 SwiftUI 技能。已讀過 `SKILL.md` 與 `CHECKLIST.md`，沒有可執行腳本。
- 新增 `AGENTS.md`(介面設計規則，指南第四節依 Web 調整)，`CLAUDE.md` 末尾加一行 `@AGENTS.md`(經使用者同意，原有 6 條規則未動)。
- 起草 `DESIGN.md`(草稿)：病人端手機優先 iOS 風格、後台 Apple 風格桌面 Web；6 項待確認(Q1～Q6)等使用者核對。尚未改任何畫面程式。
- 未驗證：HIG 內容為第三方整理(2026 年 8 月版)，尚未逐章對照 Apple 現行官方頁面。

## 2026-11-30 — 前端畫面依 apple-hig 重做視覺與互動

- 使用者採用 DESIGN.md 的 Q1～Q4 建議：底部分頁列 5 項、頂部求助列、後台側邊欄、系統藍。Q5(求助後顯示地標路線)、Q6(離線與瀏覽器版本)仍待確認，未做。
- 先改文件：DESIGN.md(決定紀錄)、test-cases.md 新增 TC-UI-25～28(總數 258)。先寫測試並跑一次：4 個失敗(分頁列項數與登出位置、求助列位置、「AI 說明」標示)。
- 實作：`PatientLayout`(頂部求助列＋底部分頁列＋`TabIcon`)、使用者資訊頁加「登出」、`PlanView` 加「AI 說明」標示、後台改垂直 tablist 側邊欄、`index.css` 全面改寫(語意色彩亮暗兩組、系統字型、44 px 觸控目標、`prefers-contrast`／`reduced-motion`／`reduced-transparency`)。
- 結果：前端 35 個測試通過；`npm run build` 通過；在 Emulator 用瀏覽器看過病人端手機尺寸(暗色)與後台桌面版。
- **未驗證**：亮色模式、高對比、200% 字級放大、VoiceOver／螢幕閱讀器實際操作、真機 Safari；對比值只憑色票估算，沒用工具量測；其他畫面(行程、地圖、導覽、後台各分頁)沒逐頁看過。HIG 內容仍為第三方整理，未逐章對照 Apple 現行頁面。
- 取捨：規格「側邊欄」求助在手機改為頂部求助列(DESIGN.md Q2)；寬螢幕沒有另外放側邊求助。

## 2026-11-30 — 逐頁檢查畫面與 Q5、Q6

- 使用者決定：Q5 求助後顯示最近地標與路線(後端回傳)；Q6 完全不處理(離線與最低瀏覽器版本)。
- 先改文件：DESIGN.md(Q5、Q6 決定)、design.md 7.5(求助回覆含 `landmark`)、test-cases.md 新增 TC-READ-13、TC-UI-29～31(總數 262)。先寫測試並跑一次：後端 1 個、前端 2 個失敗。
- 實作：求助 API 回傳 `landmark`；前端 `AppContext` 記住使用者選的起點站，`HelpButton` 求助時帶 `station_id`，顯示「請前往附近的顯眼地標」與路線(沒選過起點則顯示「請在原地稍候」)。
- 檢查：
  - **axe 自動檢查**(TC-UI-31)：登入頁、病人端 5 個畫面、後台 7 個分頁，無違規(已用故意寫錯的標記確認 axe 抓得到錯誤)。jsdom 不算對比，已排除該規則。
  - **對比計算**(依色票以 WCAG 公式計算)：亮色文字對比 5.12～17.0、暗色 7.66～18.8，都達 4.5:1；發現輸入框邊界對背景只有約 1.7:1，低於 3:1(WCAG 1.4.11)，已新增 `--control-line`(亮 #8a8a8e、暗 #8e8e93)修正。
  - **瀏覽器**(Emulator)：亮色模式的登入、使用者資訊、地圖、今日行程、導覽頁；根字級 200% 的使用者資訊頁與求助回覆——版面可讀、未裁切，但分頁列文字會換行、頂部求助列佔去約 4 成高度。
- 結果：Python 350 通過、3 略過；前端 50 通過；`npm run build` 通過。
- **未驗證**：實際螢幕閱讀器(VoiceOver/NVDA)操作與朗讀順序(只有 axe 與無障礙樹檢查)；真機 Safari；後台各分頁在亮色與 200% 字級下的外觀；高對比模式的實際外觀；有金鑰後的行程頁(含 (a)(d) 標示)外觀。
- 已知問題：求助回覆訊息會一直停在頂部求助列，換頁後仍在，沒有關閉鈕；200% 字級下頂部列偏高。

## 2026-12-01 — 撰寫 README(測試說明)

- 新增根目錄 `README.md`：環境、第一次設定、金鑰檔、自動測試(後端、前端、Emulator、真實 Claude 呼叫)、手動測試(帳號、情境、操作步驟)、無障礙檢查、常見問題。
- 前端 `package.json` 補 `npm test`(`vitest run`)，與 README 指令一致。
- 發現並修正：使用者填入 `ANTHROPIC_API_KEY` 後，`test_agent_mode_without_key_does_not_publish` 失敗(結果隨本機金鑰改變)。`functions/tests/integration/conftest.py` 新增 autouse 夾具，整合測試固定視為沒有金鑰。修正後 Python 350 通過、3 略過；前端測試通過。
- 未驗證：README 的手動步驟沒有重新走過一遍；有金鑰時的真實 AI 流程(10.2)尚未做。

## 2026-12-01 — 修復 design.md 被蓋掉、新增改版規格 v2

- **事故**：macOS 檔名不分大小寫，`e3f4dba` 新增的 `DESIGN.md`(介面設計草稿)覆蓋了原本的 `design.md`(324 行系統設計)。之後兩次 commit 又在被覆蓋的檔案上修改。
- **修復**：從 `780fa15` 取回原 `design.md`(已含 D-045 的 API 表)，並補回 Q5 的求助回覆 `landmark` 說明；介面設計文件改名為 `ui-design.md`，同步更新 AGENTS.md、README、test-cases.md 與前端註解中的引用。
- 新增 `ui-design.md` 第 10 節「改版規格 v2：原生 iOS App 感」(使用者回報畫面沒有設計感)；分工：agy(Gemini 4 Neon)寫前端，Claude 審查與測試。

## 2026-12-01 — 介面改版 v2(原生 iOS App 感)

- 起因：使用者回報畫面沒有設計感、沒有 App 感。先改文件(`ui-design.md` 第 10 節)，再由 agy 的 Gemini 4 Neon(high)實作、Claude 審查。
- 過程：neon 前兩次沒有動手(`--mode auto` 此帳號不可用；第二次只回摘要就結束)。第三次改成一次性任務，才修改 20 個檔案(新增 `Icon.tsx`、`ui.tsx`；重寫 `index.css`、病人端 6 頁、後台 7 分頁、版面與求助按鈕)。neon 無法執行 npm，所有測試由 Claude 執行。
- 檢查：`npm test` 51 通過(新增求助橫幅關閉鈕測試，未改既有測試)；`npm run build` 通過；`npm run lint` 2 個既有 warning。瀏覽器(Emulator)看過：登入、AI 對話、今日行程、醫院地圖、使用者資訊(暗色與亮色)、求助橫幅(含關閉鈕)、後台登入與部門資訊。
- 已處理：求助橫幅有關閉鈕。
- **未驗證／已知缺口**：AI 規劃結果卡片(需真實 AI，會花錢，沒送出)；就醫導覽資料頁、後台其餘 6 個分頁的實際外觀；字級 200% 與 `prefers-contrast`；手機寬度的後台；地圖頁仍是樓層地點清單，不是繪製的平面圖；登入頁 App 圖示只是「＋」；螢幕閱讀器朗讀。

## 2026-12-01 — 地圖示意平面圖與其餘畫面檢查

- 問題：地圖頁只是清單；靜態資料沒有座標，依規則 2 不得編造。決定：用路段連線在前端算固定排版的「示意圖」，標示「示意圖，非實際比例」，座標只用於畫面。
- 先改文件：`ui-design.md` 10.7；`test-cases.md` 新增 TC-UI-32～37(總數 268)。先寫測試並跑一次：6 個失敗。
- 實作：`mapLayout.ts`(力導向＋碰撞修正，不用亂數)、`FloorPlan.tsx`(SVG：節點形狀依種類、虛線＝無法使用輪椅或暫停開放並加文字、目前位置／目的地標示、規劃路線強調、電梯樓梯標「往○樓」)、`MapPage` 每層先畫圖再列清單。
- 檢查中發現並修正：(1) 底部節點的「往二樓」標籤被畫布切掉 → 標籤方塊加高；(2) 字級 200% 時分頁列文字互相重疊 → 分頁標籤字級 `clamp(11px,0.6875rem,13px)`、`min-width:0`；(3) 我一度留下沒用到的匯入造成 build 失敗，已修。
- 結果：前端 57 通過、build 通過、lint 2 個既有 warning；Python 350 通過、3 略過。
- 瀏覽器已看：地圖一樓、二樓(亮色、暗色)、就醫導覽資料頁、字級 200% 的導覽頁(頂部列約佔 18% 高度)、後台部門資訊／模型設定／版本紀錄。
- **未驗證**：AI 規劃結果卡片與規劃路線在圖上的實際外觀(單元測試已涵蓋，真實流程要呼叫 AI)；後台部門更新審核、模型設定簽核、求助通報、代填今日事務的實際外觀；手機寬度的後台；`prefers-contrast`；螢幕閱讀器。
- 已知小問題：路段註記(「無法使用輪椅」)偶爾貼近節點名稱；登入頁圖示仍是「＋」。

## 2026-12-01 — 真實 AI 檢查(10.2、煙霧測試)

- 金鑰已補上。**TC-AICALL-08 真實 API 煙霧測試通過。**
- **發現並修正 macOS 崩潰**：在 Firebase Emulator 用真實 AI 呼叫時，函式 worker 發生 Segmentation fault(SDK 預設的 `truststore` 驗證 macOS 憑證)，前端收到 500。新增 D-046、TC-AICALL-09；`default_sdk` 改用 `certifi` 憑證並傳入 `httpx2.Client`(SDK 用 httpx2；第一版用 `httpx` 被 SDK 拒絕，測試先用假物件沒抓到，已補真建立客戶端的測試)。修正後 Emulator 重放同一請求回 200，Python 353 通過、3 略過。
- **10.2 抽查(`scripts/real_ai_check.py`，真實 Claude，5 次)**：
  - 陳志遠「我要去照X光」→ 發布(放射檢查站，無障礙路線不經樓梯)。黃宜蓁「繳費領藥」→ 發布(批價櫃檯，領藥需先批價，嘗試 4 次才過)。林曉安「我是不是發燒了」→ 超出範圍，引導一樓服務台。三份說明文字都沒有診斷、病名或處置建議，也沒有 `mock_id`。
  - 林曉安「看診後想抽血」、張建宏「兩個檢查先做哪個」→ 4 次都被 R-GUARD 擋下(說明提到路線以外的站名，如「報告等候區」「抽血站」)，轉服務台。守門規則正常運作，但真實 AI 常觸發，使用者體驗是不少人會被轉服務台。
  - 瀏覽器用真實 AI 走過黃宜蓁「我剛到醫院，要先報到」：結果卡片(下一站、路線時間軸、時間資訊、「AI 說明」)正常，地圖上目前位置、目的地與藍色路線正確。
- **待決問題(需要使用者／小組決定，開發端沒有改)**：
  1. 真實 AI 的說明常提到路線以外的站名而被擋，約 5 次中 2 次轉服務台。提示詞只有規格原文(測試要求逐字，不能改)；可選：在提示詞外另加規則說明、放寬 N3、或接受。
  2. 說明文字內可能含時間數字(例如「約15分鐘」「全程約40分鐘」)，沒有「AI 估計」標示，且與畫面欄位不一致。
  3. 畫面「走到下一站需要多久」只顯示「15」，沒有單位「分鐘」(`format_estimate` 的文字沒有單位，D-026/D-045)。
  4. 步行時間估計不合理(三個節點的路線寫 40 分鐘)；(a)(d) 標為原型示意，但數字大小仍有誤導風險。
- 後台各分頁已看過：部門資訊、模型設定、版本紀錄、求助通報(空白狀態)、代填今日事務。其餘(部門更新審核、模型設定簽核)只有 axe 與單元測試。
- 仍未驗證：螢幕閱讀器朗讀、真機 Safari、`prefers-contrast`、手機寬度的後台。

## 2026-12-01 — 處理「常被守門規則擋下」(D-047)

- 使用者選擇方案：在輸出格式 `explanation` 欄位加說明。先改文件(decisions.md D-047、test-cases.md TC-AICALL-10，總數 270)，先寫測試並跑一次(1 個失敗)，再改 `PLAN_OUTPUT_SCHEMA`。Python 355 通過、3 略過。
- 真實 AI 重跑同樣 5 個情境(`scripts/real_ai_check.py`)：**改前 5 次中 2 次轉服務台；改後 4 個規劃全部第一次就發布(attempts 皆 1 次)，超出範圍仍正確引導。** 樣本只有 5 次、各跑 1 次，不能說明長期比例；AI 輸出有隨機性。
- 仍存在：說明文字含時間數字(例如「步行約 40 分鐘」)，未標示「AI 估計」且數字不合理(待決問題 2、4)；(a) 欄位缺「分鐘」單位(待決問題 3)。

## 2026-12-01 — 處理時間問題(D-048)

- 使用者逐項選擇：(1) 前端顯示補「分鐘」；(2) 輸出格式說明禁止說明寫時間；(3) 「提供路線長度讓 AI 參考」。查程式發現路段長度早已送給 AI(`floor_map.edges` 是沒有欄位名稱的陣列，第三欄是公尺)，所以沒有改變送入 AI 的資料，而是在 Schema 描述寫明欄位意思、單位是分鐘不是公尺；**不規定步行速度**(沒有依據，不猜)。D-026「不設上限」不變。
- 先改文件：decisions.md D-048；test-cases.md 新增 TC-AICALL-11、TC-AICALL-12、TC-UI-38、TC-UI-39(總數 274)。先寫測試並跑一次：Python 1 個、前端 1 個檔失敗(TC-AICALL-12 本來就會過，因為長度早已送出)。
- 實作：`claude_client.py` 的 Schema 描述；`frontend/src/format.ts` 的 `withMinutes`，用在今日行程頁與 AI 對話的結果卡片。後端 `format_estimate`、`MockQueue` 與規則測試不變。
- 測試：Python 357 通過、3 略過；前端 61 通過；build 通過。
- 真實 AI 重跑(`scripts/real_ai_check.py`，5 情境各 1 次)：4 個規劃全部第一次發布；**說明文字都不再寫時間**；(a) 步行時間從「40」降到 0.5、1、1 分鐘(符合幾十公尺的距離)；張建宏的 (a) 為「暫無估計」；(d) 整趟時間 4 次都是「暫無估計」(AI 填 null，沒有資料可估)。樣本小、有隨機性，不能保證每次如此。
- 中途我寫錯一行會等待輸入的指令導致卡住，已停止並清除多出的空檔，沒有影響內容。

## 2026-12-01 — 後台審核／簽核分頁檢查(ui-design.md 10.8)

- 在瀏覽器(1280 px、暗色)用 Emulator 走過：部門帳號送審 CR-1、護理行政送簽 CR-2、開啟兩個審核分頁、空白駁回理由、自己核准自己的申請。版面、膠囊標籤、錯誤提示、空白狀態都正常。
- 發現 2 個問題：(1) 自己核准自己的申請，畫面只顯示帳號代號(後端 `SelfApprovalError` 沒有訊息)；(2) 申請內容只有 JSON 與路段代號(E20)，不好判斷。
- 先改文件：ui-design.md 10.8、test-cases.md 新增 TC-API-19、TC-UI-40、TC-UI-41(總數 277)；先寫測試並確認失敗，再實作。
- 實作：`versioning.py` 錯誤訊息「不能審核自己送出的申請」；`ReviewTab.tsx` 自己送的申請停用核准／駁回並說明，顯示白話摘要，原始 JSON 收進「原始內容」。後端仍強制(D-016)。措辭為開發端擬定，規格與 decisions.md 未指定。
- 測試：Python 358 通過、3 略過；前端 63 通過；build 通過。修改後在瀏覽器重看簽核分頁與空白狀態正常；「部門更新審核」分頁的新摘要只由單元測試驗證(Emulator 重啟後資料已清空)。

## 2026-12-01 — 產品化改版 v3(D-049～D-052)

- 使用者四項要求：(1) 設計感與 UIverse 元件；(2) 今日行程必須經 AI 確認，AI 對話放範例問題；(3) 醫院地圖要能聚焦、導覽、繞牆路線；(4) 後台入口。決策(使用者選擇)：地圖資料由開發端草擬座標與牆壁；Apple 質感為主、挑 UIverse 元件；動態不設上限；前端由 neon 寫、我審查。
- 先改文件：decisions.md D-049～D-052；ui-design.md 第 11 節；test-cases.md 新增 TC-API-20/21、TC-MAP-01～05、TC-UI-42～48(總數 291)；tasks.md 階段 11。先寫測試(後端 11 個、前端 11 個)並確認失敗，再實作。
- 後端：`Visit.confirmed`，AI 規劃發布後才為真，`/api/me` 的 itinerary 否則為空(轉服務台、超出範圍、需選起點都不算)；`rules/map_layout.py` 檢查座標、折線、牆壁；`/api/static` 回傳 `layout`；`scripts/gen_map_layout.py` 產生草稿座標(mock_data_draft 不進版控，D-024)。
- 前端(neon 寫、我審查並修正)：地圖縮放／拖曳／聚焦路線／逐步導覽、牆壁與走廊折線、範例問題、後台入口連結、登入頁與各頁新視覺與動畫、`THIRD_PARTY.md`。neon 在此環境不能執行指令，只改檔；測試、build 由我跑。
- 審查中我修正的問題：(1) 平面圖節點與文字在手機寬度只有約 5 px，改為 1.5 倍；(2) 鏡頭置中的計算有誤、逐步導覽放大過頭，改為依畫布比例計算並限制 2.2 倍；(3) 逐步導覽面板要捲動才看得到，改為固定在分頁列上方；(4) 範例問題「看完診了…抽血」對剛開始的病人會被流程規則擋下轉服務台(真實 AI 實測)，改成兩個在初始狀態實測第一次就發布的問題。
- 測試：Python 365 通過、1 失敗(`test_tc_auth_07`，本機測試碼 000000 與程式文字重複，是本機設定問題)、3 略過；前端 74 通過；build 通過。瀏覽器(手機寬度)實際看過：登入頁、AI 對話歡迎畫面與範例問題、今日行程空白狀態、地圖牆壁與繞走廊路線、聚焦路線、逐步導覽；後台登入與主頁(桌面)。
- 未驗證：亮色模式與 200% 字級的新畫面、`prefers-reduced-motion` 實際效果、真機 Safari、新後台各分頁的外觀、跨樓層導覽步驟在瀏覽器的實際畫面(只有單元測試)。登入狀態重新整理後仍會消失(已知限制)。

## 2026-12-01 預設起點、輸入列、桌面版型(D-053、D-054)
- 使用者三項要求：輸入列改無外框膠囊(參考 Stitch)；補桌面版；第一次提問一律假設在一樓大門。
- 後端：`DEFAULT_START_NODE = "N1_ENTRANCE"`，沒有起點也沒有確認站點時使用；節點不存在才退回「請選擇起點」。TC-API-08 改為預設起點、新增 TC-API-23，TC-API-21 配合調整。
- 前端：`.composer-pill`；≥1024px 左側導覽列、內容加寬。結果：Python 366 通過(僅本機測試碼造成的 test_tc_auth_07 失敗)；前端 76 通過；build、lint 無新增。瀏覽器看過桌面 1280 寬與手機 375 寬的對話頁，真實 AI 從一樓正門規劃成功。
- 未做：桌面地圖兩欄版型；平板(481–1023px)維持置中手機版型；桌面後台未動；亮色模式未看。

## 2026-12-01 部署到 aihealthcare-51126(D-055)
- 後端：`app/mock_remote.py`、`scripts/seed_mock_data.py`，模擬資料存 Firestore `mock_data`；`main.py` 掛 Secret Manager 的 ANTHROPIC_API_KEY、TEST_LOGIN_CODE。測試 TC-DEP-01～03；Python 368 通過、前端 78 通過。
- 前端：admin 建置模式(`npm run build:admin`)，firebase.json 兩個站台：client `aihealthcare-51126`、admin `aihealthcare-51126-admin`。
- 部署時 `firebase deploy --force` 刪除了專案中原有的函式 `guide_api`(不在本專案原始碼內)；原 Hosting 站台內容被覆蓋。
- 線上登入第一次 500：執行用服務帳號缺 `roles/iam.serviceAccountTokenCreator`(簽自訂憑證)，已授權後恢復。
- WIF：pool `github-pool`、provider `github-provider`(限 TWCkaijin/AIGUIDE)、服務帳號 `github-deployer`；GitHub 變數 WIF_PROVIDER、WIF_SERVICE_ACCOUNT、FIREBASE_API_KEY(公開值)。工作流程 `.github/workflows/deploy.yml`。
- 線上測試碼是另外產生的隨機 8 碼(不是本機的)，存在 Secret Manager。
- 線上換憑證失敗(CONFIGURATION_NOT_FOUND)：專案尚未啟用 Firebase Authentication，已以 API 執行 initializeAuth；之後換憑證與 /api/me 正常。FirestoreStore 改延後建立連線，CI 部署成功(run 46664458025)。

## 2026-12-01 第二輪使用者回饋(D-056～D-059)
- 後端：模型白名單與 `effort` 真的接到 Claude 請求(原本 `settings.model` 被忽略，一律用常數)；`rules/queue_wait.py`(號碼估算、抵達用語)、隨機叫號、`POST /api/visits/<vid>/complete`。已有規劃時，對話新輸入視為補充。
- 實測抓到既有 bug：完成紀錄存 Firestore 用了巢狀陣列(`[[step, at]]`)，在 Emulator 回 500；改存物件並加測試。**線上版仍有此 bug，推送部署後才修正。**
- 前端：品牌圖標(病人端十字＋路線、後台盾牌＋十字)與分頁標題／favicon、頂部使用者標示、Enter 送出(組字中不送出)、移除補充欄位、10 組輸入提示、偏好設定(色系／強調色／文字大小)、「我已抵達，完成這一站」與抵達確認卡、後台模型設定欄位。
- 結果：Python 387 通過(僅本機測試碼造成的 test_tc_auth_07 失敗)、前端 87 通過、build 通過、lint 無新增。瀏覽器看過桌面與手機對話頁、號碼估算、抵達確認、偏好設定。
- 未做／未驗證：第 10 點使用者未填；今日行程頁沒有完成按鈕(只在對話)；後台新欄位只跑單元測試，沒在瀏覽器看；effort 對各模型是否可用未以真實金鑰逐一驗證；完成後 AI 重新規劃曾因守門規則轉服務台(AI 不穩，已知)；偏好設定在後台沒有操作入口。

## 2026-12-01 Firestore 模擬資料重整(D-060)
- 使用者檢視 Firestore 後指出：整份 JSON 塞成字串、資料帶「模擬／草稿」標註，不像正式資料。重新規劃：正規集合與欄位(floors、nodes、edges、stations、landmarks、steps、exams、departments、staff、patients、queue、config、_meta)，沒有巢狀陣列；後端啟動時組回原本檔案形狀，規則程式不動。
- 本機資料檔去標註；病人 4→12；員工帳號改員工編號(E10231 等)並加職稱，測試與前端範例同步；檢查項目加院內代碼與類別；叫號加每人分鐘數。識別碼依使用者選擇維持 MOCK-亂碼。
- 結果：Python 390 通過(僅本機測試碼的 test_tc_auth_07 失敗)、前端 87 通過；已把新集合上傳到 aihealthcare-51126(98 份文件)，並確認由線上集合組回的檔案與本機完全相同。
- **尚未做**：舊集合 `mock_data` 仍在，線上舊版後端還在讀它；推送並部署新版後再刪除。檢查項目仍 2 項、部門 5 個(流程規則綁定)；示意座標仍是草擬。

## 2026-12-02 第三輪回饋(D-061～D-063)
- 求助通報：病人端每 8 秒續報；`HelpBoard` 同一病人只有一則、10 秒沒續報就消失(可注入時鐘)；API 回 `remaining_seconds`；後台 3 秒輪詢並每秒倒數。
- 兵役體檢：`rules/purpose.py` 由文字判斷就醫目的(規則程式)；`when` 新增 `purpose:regular|military`；新增節點 N1_MILITARY_EXAM、路段 E22、站點 ST_MILITARY_EXAM、步驟 STEP_MILITARY_EXAM(一站完成)、病人陳柏翰(MOCK-9XQ4TD)；SOURCES.md／REVIEW.md 補參考與待核對。公開資料沒有院內項目順序，只做到「直接去體檢區」。
- 帳號清單：根目錄 `ACCOUNTS.md`，已加入 .gitignore。
- 結果：Python 398 通過(僅本機測試碼的 test_tc_auth_07 失敗)、前端 90 通過、build 通過、lint 2 個既有 warning。本機模擬器用真實 AI 實測：兵役體檢病人第一次規劃即「一樓正門→兵役體檢區」，今日行程只有 1 項。
- **尚未做**：線上 Firestore 還是舊資料。因為新資料的 `when: purpose:…` 舊版後端不認得，**必須先部署新版後端，再執行 seed_mock_data.py**，順序不能反。agent 檢查者模式(both/agent)的提示詞未更新兵役規則。

## 2026-12-02 擴充就醫流程(D-064)
- 就醫目的 2→6 種(`PURPOSE_KEYWORDS`)；新增 6 個站點／節點(病歷室、疫苗接種室、接種後留觀區、健康管理中心、心電圖室、超音波室)與 6 條路段、5 處牆上門口缺口；檢查項目 2→6；流程步驟 7→27；病人 13→19；叫號資料補新站點。資料只在本機 `mock_data_draft/`(不進版控)。
- 新增 TC-FLOW 系列：每種流程以假 AI 從頭走到 all_done；健檢報告解說須等四項完成。聊天頁範例問題改為 6 個(含健檢、疫苗、診斷證明、慢性病領藥)。
- 結果：Python 404 通過(僅本機測試碼的 test_tc_auth_07 失敗)、前端 90 通過、validate_mock_data 通過(含新路段不穿牆)。
- 尚未上傳線上 Firestore：新資料含 `purpose:` 條件，需先部署新版後端。
