# 肌序 Skin Journal 專案規則

功能、限制與部署見 [README](README.md)，架構見 [ARCHITECTURE](docs/ARCHITECTURE.md)。

## Skills

- **載入位置**：Claude Code 從 `.claude/skills/` 載入；Codex 與 Antigravity 從 `.agents/skills/` 載入。
- 兩處以一般檔案各保存同一套 16 個通用 skill（共 21 檔），做法與 `qwe953751/Outfit` 相同。來源為 `qwe953751/Investment` 的 `Skill/`（commit `bd43202e185a241c42f60b121e80cccf1667dc2a`）。
- 內容以 Investment 為準，不在這裡改。更新時從同一個來源 commit 替換兩處完整目錄（含腳本與範本，並保留執行權限），再更新上面的 commit。`tests/skills-contract.test.ts` 會檢查兩處一致、`SKILL.md` 的 frontmatter 與相對連結；skill 數量或檔案數改變時要一起改測試。
- Skill 附檔含 `node:test` 測試，所以 `vite.config.ts` 把 Vitest 限定在 `tests/`，不可移除，否則 `npm test` 失敗，網站也不會發布。

## 與通用 Skill 不同的地方

Skill 與本檔衝突時，以本檔為準。

| Skill | 本專案的做法 |
| --- | --- |
| `multi-agent-git-safety` | 推送 `main` 就會自動測試、建置並發布正式網站，沒有另外的發布步驟。推送前要把它當成發布來確認。 |
| `github-pages-static-publish` | 使用 `scripts/publish-pages.sh`，以一般 commit 發布到組織 repo `frank-AestheticMedicine/frank-aestheticmedicine.github.io` 的 `gh-pages`，保留歷史。不使用 skill 附的 orphan 發布腳本。網站沒有 `manifest.json`，核對版本時看該分支最新 commit 訊息中的來源 SHA；網站產出沒有變動時不會產生新 commit。 |
| `supabase-ops` | Migration 放在 `supabase/migrations/`，檔名用時間戳，只新增、不改已套用的檔案。CI 不會套用 migration。專案是獨立的 AestheticMedicine，不可動到 Investment 的專案。 |
| `project-handoff-docs` | 沿用現有文件：版本紀錄是 `CHANGELOG.md`，交接是 `docs/SESSION-*.md`，規格與待辦是 `docs/SPEC.md`，規劃與驗收在 `Doc/plan/`。不另建一套範本文件。 |
