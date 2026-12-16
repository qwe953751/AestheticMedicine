# 肌序 Skin Journal 使用者流程圖 v0.2

2026-12-10 · 對應網站 v0.2，包含單檔 50 MB 更新。

從手機新增紀錄，到電腦以同一帳號查看原始照片與報告，都以目前登入狀態決定資料存放的位置。綠色是使用者操作，灰色是系統處理，橘色是需要判斷、確認或處理的情況。[專案計劃與驗收](AestheticMedicine_專案計劃與驗收_v0.2.md)

| 要做的事 | 流程 |
| --- | --- |
| 從首頁記錄或回顧 | [F01 日常使用總流程](#f01-日常使用總流程)、[F02 療程與膚況紀錄](#f02-療程與膚況紀錄) |
| 上傳照片或閱讀報告 | [F03 照片預覽與比較](#f03-照片預覽與比較)、[F04 原始報告閱讀與補傳](#f04-原始報告閱讀與補傳) |
| 用同一帳號跨裝置讀取 | [F05 登入與資料區切換](#f05-登入與資料區切換)、[F06 儲存同步與版本衝突](#f06-儲存同步與版本衝突) |
| 搬移或備份舊資料 | [F07 將本機紀錄加入雲端](#f07-將本機紀錄加入雲端)、[F08 備份與還原](#f08-備份與還原) |
| 整理醫囑和追蹤日程 | [F09 保養諮詢與行事曆](#f09-保養諮詢與行事曆) |
| 核對正式站 | [F10 發佈與唯一網站入口](#f10-發佈與唯一網站入口) |
| 記錄網站待辦或異常 | [F11 網站筆記](#f11-網站筆記) |

## F01 日常使用總流程

總覽顯示目前資料區的統計、最近紀錄與待追蹤日程。可從療程串起前後變化，也可單獨新增一筆紀錄。

```mermaid
flowchart TD
    A["開啟正式站根網址（F10）"]:::user --> B["判斷登入狀態並載入資料（F05）"]:::system
    B --> C["總覽顯示最近紀錄、統計與待追蹤日程"]:::system
    C --> D["記療程或今日膚況（F02）"]:::user
    C --> E["加照片、看原始報告（F03／F04）"]:::user
    C --> F["看醫囑、安排回診（F09）"]:::user
    C --> G["資料與設定（F05／F07／F08）"]:::user
    C --> I["記錄網站待辦或異常（F11）"]:::user
    D -.->|"可關聯同一療程"| E
    E -.->|"視需要安排追蹤"| F
    D -->|"新增或修改後儲存"| H["更新目前資料區（F06）"]:::system
    E -->|"新增或補傳"| H
    F -->|"保存保養或日程"| H
    H --> C
    classDef user fill:#E8F2EB,stroke:#246A60,color:#193A35
    classDef system fill:#EFF2F2,stroke:#96A9A0,color:#193A35
```

## F02 療程與膚況紀錄

療程可記錄部位、診所、醫師、費用與醫囑。膚況日誌可記錄當天感受、使用產品與備註。兩者都要填標題和日期。

```mermaid
flowchart TD
    A["新增療程／日誌，或開啟既有紀錄"]:::user --> B{"要執行的操作"}:::warn
    B -->|"新增或編輯"| C["填寫欄位，可為日誌選擇關聯療程"]:::user
    C --> D["按儲存紀錄"]:::user --> E{"資料有效且儲存成功？"}:::warn
    E -->|"否"| F["保留表單，提示欄位或儲存錯誤"]:::warn
    F --> C
    E -->|"是"| G["回到列表，可依類別和關鍵字查回"]:::system
    B -->|"刪除"| H{"確認刪除？"}:::warn
    H -->|"取消"| I["返回紀錄"]:::system
    H -->|"確認"| J["儲存刪除結果（F06）"]:::system
    J -->|"成功"| K["刪除該筆。若為療程，保留其他紀錄並解除關聯"]:::system
    J -->|"失敗"| L["提示錯誤，保留原紀錄"]:::warn
    K --> G
    classDef user fill:#E8F2EB,stroke:#246A60,color:#193A35
    classDef system fill:#EFF2F2,stroke:#96A9A0,color:#193A35
    classDef warn fill:#FFF1D8,stroke:#AF8438,color:#193A35
```

## F03 照片預覽與比較

照片追蹤接受 JPG、PNG、WebP。術前、術後、恢復期或日常都能記錄，可填拍攝角度並選擇關聯療程。

```mermaid
flowchart TD
    A["照片追蹤 → 新增照片或編輯紀錄"]:::user --> B["選取一張或多張照片"]:::user
    B --> C{"檔型、檔頭、大小與數量合格？"}:::warn
    C -->|"否"| D["顯示原因，重新選檔"]:::warn --> B
    C -->|"是"| E["顯示縮圖，可點開大圖"]:::system
    E --> F["填標題和日期，可補階段、角度及療程"]:::user
    F --> G["按儲存紀錄（F06）"]:::user
    G -->|"成功"| H["回到照片卡片，可重開原圖"]:::system
    H --> I["在照片比較選取左右兩張"]:::user
    I --> J["並排顯示日期、角度及有關聯時的距療程天數"]:::system
    classDef user fill:#E8F2EB,stroke:#246A60,color:#193A35
    classDef system fill:#EFF2F2,stroke:#96A9A0,color:#193A35
    classDef warn fill:#FFF1D8,stroke:#AF8438,color:#193A35
```

每檔上限 50 MB（52,428,800 bytes），每筆最多 12 個附件。日期、角度及療程天數供你對照拍攝條件。

## F04 原始報告閱讀與補傳

新增報告時，填標題與檢測日期，至少提供附件、來源連結或一個完整的手動指標。詳情直接顯示已有的原始附件。舊紀錄若缺原檔，可在詳情補傳並保存。

```mermaid
flowchart TD
    A["檢測報告 → 開啟一筆紀錄"]:::user --> B{"已有原始附件？"}:::warn
    B -->|"有"| C["顯示第一個附件，可切換其他附件"]:::system
    B -->|"沒有"| D["提示缺少原檔，有來源連結時可開啟"]:::warn
    D --> E["按上傳原始報告並閱讀，選 PDF 或圖片"]:::user
    E --> F{"驗證並儲存成功？（F06）"}:::warn
    F -->|"否"| G["顯示未儲存原因，可重選檔案"]:::warn --> E
    F -->|"是"| C
    C --> H{"附件類型"}:::warn
    H -->|"PDF"| I{"PDF 需要密碼？"}:::warn
    I -->|"需要"| M["輸入密碼解鎖這次預覽"]:::user
    I -->|"可直接讀取"| N["閱讀全部頁面，捲動或縮放"]:::user
    M -->|"解鎖成功"| N
    M -->|"密碼錯誤"| M
    H -->|"圖片"| J["看完整圖片，可放大閱讀"]:::user
    A -.->|"有手動指標或備註"| K["展開、檢查或下載手動摘要"]:::user
    classDef user fill:#E8F2EB,stroke:#246A60,color:#193A35
    classDef system fill:#EFF2F2,stroke:#96A9A0,color:#193A35
    classDef warn fill:#FFF1D8,stroke:#AF8438,color:#193A35
```

受密碼保護的 PDF 會在閱讀區要求當次解鎖。報告摘要使用手填指標與備註，與上方原始附件分開。有來源連結時，登入或密碼驗證由來源網站處理。

## F05 登入與資料區切換

未登入可以立即使用本機日誌。要讓手機與電腦看到同樣的資料，兩邊都用同一個肌序帳號登入。新帳號第一次登入時要先由最高權限使用者核准。

```mermaid
flowchart TD
    A["開站，檢查目前的登入狀態"]:::system --> B{"已有有效登入？"}:::warn
    B -->|"沒有"| C["載入此瀏覽器在正式網址的本機紀錄"]:::system
    B -->|"有"| E{"帳號狀態？"}:::warn
    C --> D["資料與設定 → 輸入帳號與密碼"]:::user
    D --> F["登入"]:::user
    F -->|"成功"| E
    E -->|"使用中"| G["載入目前帳號的私人紀錄與附件"]:::system
    E -->|"第一次登入或待核准"| K["顯示等待核准，核准後自動載入"]:::warn
    E -->|"已停用"| L["顯示已停用，雲端紀錄保留"]:::warn
    K -.-> M["最高權限使用者在使用者管理核准"]:::user --> E
    F -->|"失敗"| H["顯示登入錯誤，可修正後重試"]:::warn --> D
    G -->|"雲端讀取失敗"| I["顯示讀取錯誤，可重新載入雲端"]:::warn --> G
    G -->|"登出"| J["清除雲端附件快取，切回本機資料區"]:::system --> C
    classDef user fill:#E8F2EB,stroke:#246A60,color:#193A35
    classDef system fill:#EFF2F2,stroke:#96A9A0,color:#193A35
    classDef warn fill:#FFF1D8,stroke:#AF8438,color:#193A35
```

登入先載入雲端資料。要把先前在同一瀏覽器保存的舊紀錄一起帶上去，依 [F07](#f07-將本機紀錄加入雲端)操作。最高權限使用者可隨時停用帳號或變更角色，開著的頁面會在回到前景或 30 秒內更新。

## F06 儲存同步與版本衝突

一般表單按下「儲存紀錄」才保存。報告詳情的補傳會在選檔通過驗證後直接保存。兩個入口都沿用目前的本機或雲端資料區。

```mermaid
flowchart TD
    A["發出儲存請求"]:::user --> B{"完整資料通過驗證？"}:::warn
    B -->|"否"| E["提示原因，畫面保留既有紀錄"]:::warn
    B -->|"是"| C{"目前已登入？"}:::warn
    C -->|"否"| D["在 IndexedDB 交易內核對版本並寫入"]:::system
    C -->|"是"| F["確認帳號，按內容雜湊上傳私人附件"]:::system
    F -->|"失敗"| E
    F -->|"成功或附件已存在"| G["核對雲端版本，寫入紀錄與附件路徑"]:::system
    D -->|"寫入失敗"| E
    G -->|"寫入失敗"| E
    D -->|"成功"| H["更新清單，顯示已保存"]:::system
    G -->|"成功"| H
    E -.->|"遇版本衝突"| I["先留存未儲存的內容，再載入新版並重新修改"]:::user
    H -.->|"雲端資料"| J["第二台裝置用同帳號開站或重新整理"]:::user
    J --> K["載入該帳號的紀錄，讀取並核對原檔"]:::system
    classDef user fill:#E8F2EB,stroke:#246A60,color:#193A35
    classDef system fill:#EFF2F2,stroke:#96A9A0,color:#193A35
    classDef warn fill:#FFF1D8,stroke:#AF8438,color:#193A35
```

在沒有開著編輯、詳情或匯入確認視窗，且沒有正在儲存時，網站會在回到前景及每 30 秒檢查較新版本。雲端刪除紀錄會移除附件的有效參照，無參照的檔案仍留在私人儲存區，等待日後實作清理。

## F07 將本機紀錄加入雲端

在原來存有本機資料的瀏覽器開啟正式站並登入，才能在這個瀏覽器把舊資料加入目前帳號。

```mermaid
flowchart TD
    A["資料與設定 → 將此瀏覽器舊資料加入雲端"]:::user --> B{"瀏覽器有舊紀錄？"}:::warn
    B -->|"沒有"| C["提示此瀏覽器沒有舊紀錄"]:::system
    B -->|"有"| D{"核對目前帳號及筆數後確認？"}:::warn
    D -->|"取消"| E["返回設定頁"]:::system
    D -->|"確認"| F{"同 ID 的紀錄有不同內容？"}:::warn
    F -->|"有"| G["停止合併，請先各自備份並選定版本"]:::warn
    F -->|"沒有"| H["合併新增紀錄，相同內容只保留一筆"]:::system
    H --> I["按雲端版本儲存（F06）"]:::system
    I -->|"成功"| J["同帳號在另一台裝置可讀取，本機副本仍在原瀏覽器"]:::system
    I -->|"失敗"| K["顯示錯誤，依提示重試"]:::warn
    classDef user fill:#E8F2EB,stroke:#246A60,color:#193A35
    classDef system fill:#EFF2F2,stroke:#96A9A0,color:#193A35
    classDef warn fill:#FFF1D8,stroke:#AF8438,color:#193A35
```

## F08 備份與還原

「資料與設定」可匯出目前資料區的完整 JSON，包含所有附件。備份為未加密檔案。匯入用於全量取代，確認前可先下載目前資料的備份。

```mermaid
flowchart TD
    A["資料與設定"]:::user -->|"匯出"| B["下載含紀錄、關聯與附件的 JSON"]:::system
    A -->|"匯入"| C["選擇備份檔"]:::user
    C --> D{"版本、容量、欄位與關聯有效？"}:::warn
    D -->|"否"| E["顯示錯誤，保留目前資料"]:::warn
    D -->|"是"| F["列出目前筆數與備份各類筆數"]:::system
    F -.->|"可先匯出目前資料"| B
    F --> G{"確認取代目前資料區？"}:::warn
    G -->|"取消"| H["回到設定頁，保留目前資料"]:::system
    G -->|"確認"| I["以當前版本寫入完整備份（F06）"]:::system
    I -->|"成功"| J["依登入狀態更新雲端或本機紀錄"]:::system
    I -->|"失敗"| E
    classDef user fill:#E8F2EB,stroke:#246A60,color:#193A35
    classDef system fill:#EFF2F2,stroke:#96A9A0,color:#193A35
    classDef warn fill:#FFF1D8,stroke:#AF8438,color:#193A35
```

## F09 保養諮詢與行事曆

先記下日常保養、原始醫囑及想問醫師的問題，再自行選擇諮詢或追蹤的日期。

```mermaid
flowchart TD
    A["保養與諮詢"]:::user --> B["保存保養步驟，查看療程醫囑及固定提問清單"]:::user
    B --> C["按安排諮詢"]:::user
    K["新增療程，填日期與選填時間、地點"]:::user --> L["療程行事曆以卡片或月曆顯示同一筆療程"]:::system
    L --> I
    D["療程行事曆 → 行事曆 → 選日期 → 新增日程"]:::user --> E["填標題、日期、時間或全天，選填地點"]:::user
    C --> E
    E --> F["儲存日程（F06）"]:::user
    F -->|"成功"| G["月曆及當日清單顯示日程"]:::system
    G --> H["標為完成或恢復待追蹤"]:::user
    H --> G
    H -->|"類型為療程"| M["確認後帶入內容，建立療程紀錄"]:::user
    M --> L
    G --> I["匯出療程與日程 .ics"]:::user
    I --> J["手動匯入手機或電腦行事曆"]:::user
    classDef user fill:#E8F2EB,stroke:#246A60,color:#193A35
    classDef system fill:#EFF2F2,stroke:#96A9A0,color:#193A35
```

網站以台北時間保存日程。有時間的事件在 ICS 轉為 UTC，全天事件保留日期。完成狀態可在網站內切換。

## F10 發佈與唯一網站入口

GitHub Actions 將正式 build 發佈到獨立的組織 Pages。正式應用程式只在指定的 HTTPS 根網址直接開啟時顯示。

```mermaid
flowchart TD
    A["推送來源 main 或手動啟動部署"]:::user --> B["Actions 執行 npm ci、測試與正式建置"]:::system
    B -->|"失敗"| C["停止發佈，依工作紀錄修正"]:::warn
    B -->|"通過"| D["將 dist 發佈至組織網站的 gh-pages"]:::system
    D --> E["Pages 完成建置"]:::system
    E --> F["開啟網站入口"]:::user
    F --> G{"指定 HTTPS 根網址、無 query、直接開啟？"}:::warn
    G -->|"是"| H["載入肌序（F01）"]:::system
    G -->|"否"| I["顯示空白頁"]:::system
    classDef user fill:#E8F2EB,stroke:#246A60,color:#193A35
    classDef system fill:#EFF2F2,stroke:#96A9A0,color:#193A35
    classDef warn fill:#FFF1D8,stroke:#AF8438,color:#193A35
```

正式入口為 [frank-aestheticmedicine.github.io](https://frank-aestheticmedicine.github.io/)。舊的 `/AestheticMedicine/`、`/AestheticMedicine-view/` 與 404 頁面各自提供空白頁。

## F11 網站筆記

2026-12-15 新增。筆記存在目前的瀏覽器，只有使用中的最高權限帳號看得到，不會同步到雲端。換裝置時以備份移轉（F08）。

```mermaid
flowchart TD
    A["以最高權限帳號登入，開啟筆記"]:::user --> B{"選擇子頁籤"}:::warn
    B --> C["網站維護：依類型、狀態或文字找筆記"]:::user
    B --> D["異常紀錄：依狀態或文字找紀錄"]:::user
    C --> E["新增或點選一筆，編輯內容"]:::user
    D --> E
    D --> F["匯出單筆 log"]:::user
    E --> G["儲存或刪除"]:::user
    G --> H{"開啟後被其他分頁改過？"}:::warn
    H -->|"否"| I["更新清單，其他分頁同步顯示"]:::system
    H -->|"是"| J["保留輸入內容，提示重新開啟"]:::warn
    J --> E
    classDef user fill:#E8F2EB,stroke:#246A60,color:#193A35
    classDef system fill:#EFF2F2,stroke:#96A9A0,color:#193A35
    classDef warn fill:#FFF1D8,stroke:#AF8438,color:#193A35
```
