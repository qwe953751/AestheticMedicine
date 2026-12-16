# 肌序 Skin Journal

個人醫美與肌膚管理日誌，支援手機與電腦。

**唯一正式網站：https://frank-aestheticmedicine.github.io/**

## 0.2 功能與使用方式

- 療程、照片、膚況日誌、檢測報告、保養步驟與日程的新增、查看、編輯、刪除與療程關聯。
- 照片選檔後即有縮圖及預覽按鈕，可點開大圖；保存後仍可預覽、下載及並排比較。新增照片紀錄必須至少附上一張圖片。
- PDF 報告可以在網站內閱讀全部頁面、捲動與縮放；支援密碼 PDF 的當次解鎖，密碼不保存。圖片型報告可放大檢視。沒有附件、連結或指標的空報告不能儲存。
- 報告詳細頁優先直接顯示 PDF／圖片原文；舊有 0 附件紀錄會明確提示缺少原檔，可在同一視窗「上傳原始報告並閱讀」，成功保存後立即開啟。無資料的空摘要不再顯示；有手動指標或備註時，摘要收合並標示非原文。
- 手動核對檢測指標、單位、量尺、儀器及版本，產生並下載摘要。PDF 預覽不等於 OCR 或 AI 分析，外部連結仍只保存來源。
- 私人雲端帳號：到「資料與設定」用肌序的帳號與密碼登入；手機與電腦登入同一帳號即可讀取相同紀錄及附件。第一次登入肌序的帳號要先由最高權限使用者核准。
- 使用者管理：最高權限使用者可以核准、停用、恢復帳號及變更角色，只看得到別人的紀錄筆數，看不到內容與附件。
- 登入後的保存直接寫入雲端，讀取失敗或網路中斷會提示，不會偷偷改存本機。開啟頁面、回到前景或每 30 秒檢查更新；編輯／檢視對話框開啟時暫停自動取代資料，避免覆蓋。
- 未登入仍可使用本機 IndexedDB。登入不會自動上傳或覆蓋舊資料；請在「資料與設定」點「將此瀏覽器舊資料加入雲端」。遇相同 ID 的不同版本會停止，需先備份確認。
- 全量 JSON 備份含附件，最高權限帳號匯出時也包含此瀏覽器的筆記。登入時匯入取代目前雲端帳號，未登入時取代本機；匯入前有確認，不會自動合併。備份含筆記時會一併取代此瀏覽器的筆記；加入筆記功能以前的備份沒有筆記，匯入時保留現有筆記。
- 療程行事曆：同一份療程可用卡片或月曆切換顯示，卡片可依項目篩選並看到次數與附件數；月曆同時顯示療程與日程、完成狀態，以台北時間顯示，可匯出 `.ics`。
- 保養產品、醫囑與固定諮詢清單。
- 筆記（只有最高權限帳號看得到）：比照 [Outfit](https://github.com/qwe953751/Outfit) 的做法，分「網站維護」與「異常紀錄」兩個子頁籤。電腦左欄瀏覽、右欄編輯，手機上下排列。網站維護可依類型與狀態篩選，異常紀錄登錄流程、發生時間與處理結果，並可匯出 log。筆記在同一個瀏覽器內共用，不會同步到雲端。

## 雲端與隱私

2026-12-15 起使用 Supabase 專案 PersionProjects（`nnypwnvxpktylkptdnzu`），與 Outfit 共用資料庫及免費方案的容量與流量，帳號各自獨立。原本的獨立專案已不存在。Investment 是另一個專案，不可變更。

- 肌序的帳號在 Supabase Auth 是「帳號@skinjournal.local」，和 Outfit 的同名帳號是兩個帳號，密碼互不影響。網站不提供註冊；由管理者在 Supabase Dashboard 的 Authentication 建立並設為已驗證。刪除帳號會一併刪除其雲端紀錄。
- 角色與狀態存在 `skin_members`，待核准或已停用的帳號讀寫不到任何雲端資料。
- `journal_states` 啟用 RLS，只允許使用中的帳號讀寫自己的資料；私人 Storage `journal-files` 同樣按帳號隔離。附件沒有永久公開網址，使用登入授權下載。
- 前端只有 publishable key，不含 service-role key、資料庫密碼或管理金鑰。個人紀錄不進 Git repository。
- 不同裝置的舊版本寫入以 revision 比對拒絕，提示重新載入；不靜默覆蓋。
- 筆記只對使用中的最高權限帳號顯示，登出後看不到。這是畫面上的限制：筆記未加密存在瀏覽器，能使用同一個瀏覽器的人仍可用開發者工具讀取。請勿在筆記填寫密碼或病歷。
- 本機資料與雲端帳號區分保存；登出清除記憶體中的雲端附件並返回本機資料。共用裝置請登出。備份檔未加密，請妥善保存。
- 移除雲端紀錄會移除資料表內的有效參照；已無參照或失敗上傳的私人檔案目前不自動回收，需後端維護清理，並非立即實體刪檔。這些檔案仍受私人存取規則保護。

## 限制

單檔上限 50 MiB（介面標示 50 MB，52,428,800 bytes），每筆最多 12 個附件，支援 JPG／PNG／WebP／PDF。最多 5,000 筆；本機驗證附件 data URL 總量上限 100 MiB，雲端紀錄 metadata 上限 2 MiB，實際容量另受方案配額限制。

AI 分析、EveLab 自動擷取、OCR、外部連結整份資料抓取、跨裝置離線編輯、自動草稿及推播通知尚未提供。不同儀器或量尺不直接推論趨勢／療程因果，療程適合性由醫師確認。

## 開發、測試及部署

建議 Node.js 22.16 以上的受支援 LTS，CI 使用 Node 22。

```sh
npm ci
npm run dev
npm test
npm run build
npm run preview
```

開發網址 `http://127.0.0.1:5173/`，Vite base 為 `/`。正式版只允許指定 HTTPS 根目錄、無 query、直接開啟；其他 host、路徑、query、iframe 皆空白。開發模式可使用 localhost。

推送來源 `main` 後，GitHub Actions 跑測試與 build，再以既有專用 deploy key，透過 `scripts/publish-pages.sh` 將 `dist/` 發佈到 `frank-AestheticMedicine/frank-aestheticmedicine.github.io` 的 `gh-pages`。舊來源站與 AestheticMedicine-view 都保持完全空白，沒有 iframe、轉址或備份移轉入口。

`supabase/migrations/` 保存已套用的資料表、權限、RPC 與附件限制。後續用新增 migration 記錄變更。資料庫隔離與帳號權限驗證見 `tests/sql/cloud-rls.sql`、`tests/sql/member-access.sql`，使用合成使用者並 rollback。

設定第一位最高權限使用者：建立帳號後，由資料庫管理者執行 `select skin_private.grant_owner('帳號@skinjournal.local', '顯示名稱');`。之後的帳號在網站的「使用者管理」核准。

本機要改接其他後端時，在 `.env.development.local`（不進 Git）設定 `VITE_SUPABASE_URL` 與 `VITE_SUPABASE_KEY`。

`scripts/verify-cloud-live.mjs` 只供專用合成帳號的實際連線驗證，使用隱藏 stdin 提供憑證並避免將其留在檔案或 CI log。

## 文件

- [使用者流程圖 v0.2](Doc/plan/AestheticMedicine_使用者流程圖_v0.2.md)
- [專案計劃與驗收 v0.2](Doc/plan/AestheticMedicine_專案計劃與驗收_v0.2.md)
- [功能規格與驗收](docs/SPEC.md)
- [目前架構與資料格式](docs/ARCHITECTURE.md)
- [筆記 Session 交接](docs/SESSION-2026-12-15-notes.md)
- [療程行事曆 Session 交接](docs/SESSION-2026-12-15.md)
- [0.2 Session 交接](docs/SESSION-2026-11-09.md)
- [前次交接與網址歷史](docs/SESSION-2026-11-08.md)
- [版本紀錄](CHANGELOG.md)
- [AI Agent 規則與通用 Skill](AGENTS.md)
