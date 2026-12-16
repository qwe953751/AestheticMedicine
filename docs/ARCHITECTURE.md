# 架構與資料格式（0.2）

## 網站與顯示邊界

React／TypeScript／Vite 靜態產出由組織 GitHub Pages 提供。唯一正式網址為 `https://frank-aestheticmedicine.github.io/`，base 與 favicon 使用根目錄。`site-access.ts` 限制正式版只在該 HTTPS 根路徑、無 query 且非 iframe 時載入 App；舊來源與 view 入口、404 皆為無腳本的空白頁。Supabase 驗證回傳使用根網址及 implicit hash，無需 query 頁面例外。

## 資料分區

- 未登入：`storage.ts` 使用 IndexedDB `skin-journal-v1` → `journal` → key `data`。完整 `{revision,entries}` 含附件 data URL，與前版備份相容。
- 已登入：`cloud.ts` 讀寫 Supabase 專案 PersionProjects `nnypwnvxpktylkptdnzu`（與 Outfit 共用）。資料表 `public.journal_states` 每位使用者一列，primary key `user_id`、revision、entries JSONB、updated_at。
- 雲端 JSON 只含紀錄 metadata，附件使用 `{id,name,type,size,path}`；原始位元組位於私人 `journal-files` bucket，路徑為 `<auth.uid()>/<SHA-256>`。載入以使用者 JWT 下載，校驗 hash 後還原 data URL，供現有 UI 與完整備份使用。
- 筆記：不分登入狀態，都存在同一個 IndexedDB object store 的 key `notes`，與紀錄的 key `data` 分開寫入，不上傳雲端。
- 雲端附件只在記憶體快取；不將雲端資料灌進未登入的本機 IndexedDB。登出清除記憶體快取。
- 登入不自動合併本機資料；使用者按明確上傳按鈕後，`merge.ts` 合併未重複的紀錄，重複 ID 不同內容則拒絕，完整資料再做一次驗證。

## 認證與授權

Auth 和 Outfit 共用，以網域區分：肌序是「帳號@skinjournal.local」，Outfit 是「帳號@outfit.local」，同名也是不同帳號。`access.ts` 的 `loginEmail` 負責接上網域，輸入完整 email 時照原樣。前端 publishable key 可公開，絕不使用 service role。網站不提供註冊，也不更動共用專案的登入設定。

### 角色與狀態

`public.skin_members` 每個用過肌序的帳號一列：`role` 為 `owner`（最高權限）或 `member`，`status` 為 `pending`、`active` 或 `disabled`。沒有任何 API 角色能直接讀寫這張表，只能經過三個函式：

| 函式 | 呼叫者 | 行為 |
| --- | --- | --- |
| `skin_my_access()` | 已登入 | 回傳自己的角色與狀態；第一次呼叫時建立待核准的一列 |
| `skin_list_members()` | 使用中的 owner | 帳號、角色、狀態、紀錄筆數與最近儲存時間，不含內容 |
| `skin_update_member(target,new_role,new_status)` | 使用中的 owner | 變更別人的角色與狀態。不能改自己，所以至少保留一位 owner |

public 的函式是 security invoker，實際檢查在不對外的 `skin_private` schema 內以 security definer 執行。`skin_private.grant_owner` 只供資料庫管理者設定第一位 owner。沒有在共用的 `auth.users` 加觸發器，其他專案的帳號不會自動加入。

`App.tsx` 每次讀取雲端前先呼叫 `skin_my_access()`，所以核准、停用與改角色在開頁、回到前景或 30 秒內反映到畫面。畫面隱藏只是提示，限制由 RLS 執行。

RLS 要求 `(select auth.uid()) = user_id` 而且 `skin_private.is_active()`，資料表授權只有 authenticated 的 select／insert／update；沒有 anon 權限。Storage select／insert／delete policies 同時檢查 bucket、使用者路徑與帳號狀態；bucket 非公開，附件不產生永久公開連結。檔案不可覆寫，變更內容取得新 hash。

`save_journal(expected_revision,new_entries)` 為 security invoker，固定空 search_path，確認 uid 後以單次 insert 或 conditional update 比對 revision，版本不一致回 `PT409`／HTTP 409。授權不使用 user_metadata。SQL metadata 限 2 MiB、5,000 筆；原始附件 50 MiB MIME 白名單在 bucket 限制，維持私人存取與既有 hash 路徑。前端單檔驗證同步限制 50 MiB，data URL 附件總量維持 100 MiB、JSON 匯入上限 110 MiB。大型附件解碼使用預先配置的 Uint8Array 避免 iterable 產生巨量暫存；單次網路請求 timeout 120 秒。

移除紀錄不立即回收已無參照的私人物件，以免並行裝置／失敗保存誤刪共用 hash。後端垃圾回收仍待實作；資料表不再引用的檔案仍私人，不能聲稱立即實體刪除。

## 同步與錯誤

App 於登入帳號切換時清空畫面資料並讀取對應區。讀取或上傳失敗保留錯誤，不退回本機。保存成功才更新畫面；寫入前以 auth.getUser 驗證目前帳號，並在回應後檢查帳號沒有切換。

開啟頁面、前景 focus／visibility、每 30 秒讀取更新；有編輯／檢視／備份確認視窗或正在儲存時不自動取代。revision 只接受較新版本。RPC 拒絕跨裝置舊寫入；本機 IndexedDB transaction 也檢查 revision。BroadcastChannel 僅作同瀏覽器提示，不是跨裝置同步來源。

## 預覽

`AttachmentPreview.tsx` 使用 PDF.js 與同站 worker；只有開啟 PDF 才 lazy load。顯示文件全部頁面，canvas 按可見區載入、離開後釋放，支援縮放、密碼解鎖（僅當次）及讀取錯誤。照片預覽直接顯示原圖。預覽 dialog 可疊於編輯視窗，關閉後保留表單。

選檔成功顯示附件縮圖／預覽按鈕；讀取期間禁止保存。照片不可空附件，報告至少有附件、來源連結或手動指標。單檔仍驗證 MIME、檔頭、大小；React 文字渲染不使用 raw HTML。PDF 不是 iframe，沒有開放嵌入網站的例外，也不執行 PDF 內的 JavaScript。

## 療程行事曆

`TreatmentCalendar.tsx` 呈現卡片與行事曆兩種檢視，規則集中在 `model.ts`：`isPlanned` 以台北日期判斷已排定，`treatmentVisits` 編號，`treatmentItems` 計算項目次數，`calendarItems` 合併療程與日程並去除重複，`upsertEntry` 讓由日程建立的療程與原日程日期一致。行事曆、總覽的近期安排與 ICS 匯出都使用 `calendarItems`，沒有另存的同步資料。

療程的 `fields` 新增 `time` 與 `location`。紀錄是 JSONB，所以不需要 migration；前端驗證會拒絕不認識的欄位，舊版頁面需重新整理才能讀取。

## 筆記

`notes.ts` 定義格式與規則，`NotesView.tsx` 呈現「網站維護」與「異常紀錄」，`storage.ts` 的 `loadNotes`／`updateNotes` 讀寫。沿用 `skin-journal-v1` 版本 1 的 object store，不需要升級資料庫版本；舊版頁面只寫 `data`，不會動到筆記。

`updateNotes` 在同一個 readwrite 交易內讀取最新內容、套用變更再寫回，因此兩個分頁同時新增不會互相覆蓋。編輯與刪除以 `updatedAt` 比對，開啟後已被改過就拒絕。寫入後用 BroadcastChannel `skin-journal-notes` 通知其他分頁重讀，與紀錄使用的 `skin-journal` 分開。

```ts
type SiteNote = {
  id: string; // NOTE-0001，取現有最大值加一；畫面以 noteLabel 顯示成 #1
  title: string; body: string; author: string; updatedAt: string;
  status: '待處理'|'處理中'|'待確認'|'已完成';
} & (
  | { section: 'maintenance'; category: '功能'|'Bug'|'待驗證' }
  | { section: 'incidents'; source: string; occurredAt: string }
);
```

`App.tsx` 以 `isOwner`（角色 owner 且狀態 active，來自 `skin_my_access`）決定是否顯示筆記頁、匯出筆記與還原筆記。筆記不在雲端，沒有 RLS 可以擋，所以這只是畫面限制，不是資料隔離。

Outfit 以網址 `?notesTab=` 直接開啟子頁籤；本站正式版有 query 就顯示空白，所以沒有導入。

## 備份格式

```ts
type Entry = {
  id: string; kind: 'treatment'|'photo'|'journal'|'report'|'routine'|'event';
  title: string; date: string; notes: string; treatmentId: string;
  fields: Record<string,string>;
  attachments: {id:string;name:string;type:string;size:number;data:string}[];
  metrics: {name:string;value:string;unit:string;scale:string}[];
  createdAt:string; updatedAt:string;
};
// exported envelope: {app:'skin-journal',version:1,exportedAt,entries,notes?: SiteNote[]}
```

匯出前畫面資料已還原附件，所以完整 JSON 在本機與雲端皆可還原。登入時匯入取代當前帳號，未登入時取代本機；須確認、先通過格式／關聯／附件驗證，再單次保存，不會自動合併。備份有 `notes` 時，紀錄保存成功後再取代此瀏覽器的筆記；沒有 `notes` 的舊備份不更動筆記。

## 驗證與部署

`npm test`：模型、本機 transaction、筆記規則與備份往返、帳號權限、入口限制、雲端傳輸／hash／衝突／合併單元測試。`tests/sql/cloud-rls.sql` 與 `tests/sql/member-access.sql` 在實際資料庫確認授權並 rollback；`verify-cloud-live.mjs` 使用獨立合成登入連線驗證私檔 round trip、跨帳號與匿名拒絕，完成後清理檔案、登出並移除測試使用者。

資料庫 migrations 已在 2026-12-15 全部套用到 PersionProjects，當時沒有寫入 Supabase 的 migration 紀錄表，以本 repo 的檔案為準；Pages CI 僅發佈前端，不會自動對任意資料庫套 migration。未變更 Investment 資料庫。所有機密、私人照片及測試密碼都不進 Git。
