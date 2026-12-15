# Session：筆記

日期：2026-12-15（Asia/Taipei）。使用者授權實作、更新文件、commit、push 與網站發布。

## 需求

比照 [Outfit](https://github.com/qwe953751/Outfit)（參考 commit `6939686`）加入筆記功能，「網站維護」與「異常紀錄」兩個子頁籤一樣導入。

規格見 [SPEC](SPEC.md) 的「筆記」，資料流見 [ARCHITECTURE](ARCHITECTURE.md)。

## 已完成

- 新增 `src/notes.ts`（格式與規則）與 `src/NotesView.tsx`（畫面），主導覽加入「筆記」。
- `src/storage.ts` 新增 `loadNotes`、`updateNotes`、`watchNotes`。沿用原本的 IndexedDB，不升級版本。
- JSON 備份加入筆記。`parseBackup` 改回傳 `{entries, notes}`，`notes` 為 `null` 表示備份沒有筆記。

## 決策

- 保存範圍照 Outfit：只在此瀏覽器、帳號共用、納入備份。沒有放進雲端紀錄，因為舊版頁面讀到不認得的類別會同步失敗，而使用者要求的是比照 Outfit。
- 與 Outfit 不同之處列在 SPEC。

## 驗證證據

- 58 項 Vitest 測試通過、1 項略過；TypeScript／Vite 建置與 `git diff --check` 通過。
- 本機瀏覽器實測新增、編輯、刪除、篩選、搜尋、重新整理後保留、匯出 log、備份往返、舊備份匯入、損毀備份拒絕、另一分頁先改時拒絕覆蓋，以及未儲存提醒。
- 1440、1024、900 與 390 寬度無水平溢出，沒有 console 錯誤。測試資料已清除。

## 限制與接手事項

- 登入狀態下的登錄者名稱與手機實機尚未驗證。
- 筆記不跨裝置同步。要移到另一台裝置只能用備份，而匯入備份也會取代該資料區的紀錄。若要同步，需先決定放進 `journal_states` 或另建資料表。
