import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { NotesBoard } from "../src/NotesView";
import { newEntry, parseBackup } from "../src/model";
import {
  filterNotes,
  fromTaipeiInput,
  incidentLog,
  noteLabel,
  removeNote,
  saveNote,
  toTaipeiInput,
  validateNotes,
  type NoteContent,
  type SiteNote,
} from "../src/notes";
import {
  load,
  loadNotes,
  save,
  updateNotes,
  watchNotes,
} from "../src/storage";

// 全部為合成資料。
const task: NoteContent = {
  section: "maintenance",
  title: "行事曆字太小",
  body: "手機上看不清楚",
  status: "待處理",
  category: "Bug",
};
const incident: NoteContent = {
  section: "incidents",
  title: "發布流程中斷",
  body: "Error: 測試逾時",
  status: "處理中",
  source: "GitHub Pages",
  occurredAt: "2026-12-15T01:30:00.000Z",
};
const both = () => saveNote(saveNote([], task, "frank"), incident, "frank");

describe("筆記規則", () => {
  it("編號取最大值加一，刪掉中間的不撞號；更新保留編號與登錄者", () => {
    const notes = both();
    expect(notes.map((n) => n.id)).toEqual(["NOTE-0002", "NOTE-0001"]);
    const rest = removeNote(notes, notes[1]);
    const added = saveNote(rest, task, "frank");
    expect(added[0].id).toBe("NOTE-0003");
    const edited = saveNote(
      added,
      { ...task, status: "已完成" },
      "amber",
      added[0],
    );
    expect(edited).toHaveLength(2);
    expect(edited[0]).toMatchObject({
      id: "NOTE-0003",
      author: "frank",
      status: "已完成",
    });
    expect(Date.parse(edited[0].updatedAt)).toBeGreaterThan(
      Date.parse(added[0].updatedAt),
    );
  });
  it("畫面編號用 #1，不補零", () => {
    expect(["NOTE-0001", "NOTE-0012", "NOTE-12345"].map(noteLabel)).toEqual([
      "#1",
      "#12",
      "#12345",
    ]);
  });
  it("拒絕覆蓋或刪除已被改過的紀錄，也拒絕空白內容", () => {
    const first = saveNote([], task, "frank");
    const second = saveNote(first, task, "frank", first[0]);
    expect(() => saveNote(second, task, "frank", first[0])).toThrow("重新開啟");
    expect(() => removeNote(second, first[0])).toThrow("重新開啟");
    expect(() => saveNote([], task, "frank", first[0])).toThrow("重新開啟");
    expect(() => saveNote([], { ...task, title: "  " }, "frank")).toThrow(
      "完整",
    );
    expect(() => saveNote([], { ...incident, source: "" }, "frank")).toThrow(
      "完整",
    );
  });
  it("兩個子頁籤分開，可依類型、狀態與文字篩選", () => {
    const notes = both();
    const titles = (filter: Parameters<typeof filterNotes>[1]) =>
      filterNotes(notes, filter).map((n) => n.title);
    expect(titles({ section: "maintenance" })).toEqual([task.title]);
    expect(titles({ section: "incidents" })).toEqual([incident.title]);
    expect(titles({ section: "maintenance", category: "功能" })).toEqual([]);
    expect(titles({ section: "maintenance", status: "待處理" })).toEqual([
      task.title,
    ]);
    expect(titles({ section: "incidents", query: " github " })).toEqual([
      incident.title,
    ]);
    expect(titles({ section: "incidents", query: "看不清楚" })).toEqual([]);
  });
  it("異常紀錄依發生時間排序，不是更新時間", () => {
    const late = saveNote([], incident, "frank");
    const notes = saveNote(
      late,
      { ...incident, title: "較早", occurredAt: "2026-12-01T00:00:00.000Z" },
      "frank",
    );
    expect(
      filterNotes(notes, { section: "incidents" }).map((n) => n.title),
    ).toEqual([incident.title, "較早"]);
  });
  it("發生時間固定用台北時間，跨日正確", () => {
    expect(toTaipeiInput("2026-12-14T16:30:00.000Z")).toBe("2026-12-15T00:30");
    expect(fromTaipeiInput("2026-12-15T00:30")).toBe(
      "2026-12-14T16:30:00.000Z",
    );
    expect(() => fromTaipeiInput("")).toThrow("發生時間");
  });
  it("匯出的 log 含時間、流程、狀態、登錄者與內容", () => {
    const note = saveNote([], incident, "frank")[0];
    if (note.section !== "incidents") throw new Error("類別錯誤");
    expect(incidentLog(note)).toBe(
      "發布流程中斷\n發生時間 2026-12-15 09:30（台北時間）\n流程 GitHub Pages\n狀態 處理中\n登錄者 frank\n\nError: 測試逾時",
    );
  });
});

describe("筆記儲存與備份", () => {
  it("重新開啟仍在；失敗的變更不寫入；與療程紀錄互不影響", async () => {
    expect(await loadNotes()).toEqual([]);
    const entry = { ...newEntry("journal"), title: "測試日誌" };
    const saved = await updateNotes((n) => saveNote(n, task, "frank"));
    const { revision } = await load();
    await save([entry], revision);
    expect(await loadNotes()).toEqual(saved);
    expect((await load()).entries).toEqual([entry]);
    await expect(
      updateNotes(() => {
        throw new Error("紀錄已變更");
      }),
    ).rejects.toThrow("紀錄已變更");
    expect(await loadNotes()).toEqual(saved);
  });
  it("兩個分頁同時新增，兩筆都保留且編號不同", async () => {
    await updateNotes(() => []);
    await Promise.all([
      updateNotes((n) => saveNote(n, task, "frank")),
      updateNotes((n) => saveNote(n, incident, "frank")),
    ]);
    expect((await loadNotes()).map((n) => n.id).sort()).toEqual([
      "NOTE-0001",
      "NOTE-0002",
    ]);
  });
  it("寫入後通知其他分頁，匯入備份也會通知", async () => {
    let stop = () => {};
    const changed = new Promise<void>((resolve) => {
      stop = watchNotes(resolve);
    });
    await updateNotes(() => both());
    await changed;
    stop();
  });
  const backup = (extra: object) =>
    JSON.stringify({ app: "skin-journal", version: 1, entries: [], ...extra });
  it("備份往返保留筆記；舊備份沒有筆記時不更動現有筆記", () => {
    const notes = both();
    expect(parseBackup(backup({ notes })).notes).toEqual(notes);
    expect(parseBackup(backup({ notes: [] })).notes).toEqual([]);
    expect(parseBackup(backup({})).notes).toBeNull();
  });
  it("拒絕損毀或編號重複的筆記，並去掉不認得的欄位", () => {
    const [note] = saveNote([], task, "frank");
    expect(() => parseBackup(backup({ notes: "x" }))).toThrow("筆記格式");
    expect(() => validateNotes([note, note])).toThrow("編號重複");
    for (const broken of [
      null,
      { ...note, status: "未知" },
      { ...note, category: "其他" },
      { ...note, id: "../x" },
      { ...note, section: "incidents" },
    ])
      expect(() => validateNotes([broken])).toThrow("不完整");
    expect(validateNotes([{ ...note, extra: 1 }])).toEqual([note]);
  });
});

describe("筆記畫面", () => {
  const render = (notes: SiteNote[], section?: "maintenance" | "incidents") =>
    renderToStaticMarkup(
      <NotesBoard
        notes={notes}
        initialSection={section}
        dirty={{ current: false }}
        onSave={async () => {}}
        onRemove={async () => {}}
      />,
    );
  it("網站維護可依類型與狀態篩選，只列這個子頁籤的筆記", () => {
    const html = render(both());
    for (const text of [
      "網站維護",
      "異常紀錄",
      "新增筆記",
      'aria-label="類型"',
      "待驗證",
      "#1",
      task.title,
      "1 / 1 筆",
    ])
      expect(html).toContain(text);
    expect(html).not.toContain(incident.title);
    expect(html).not.toContain("NOTE-");
  });
  it("異常紀錄顯示流程與台北時間，沒有類型篩選", () => {
    const html = render(both(), "incidents");
    expect(html).toContain("新增異常紀錄");
    expect(html).toContain("GitHub Pages");
    expect(html).toContain("12/15 09:30");
    expect(html).not.toContain('aria-label="類型"');
    expect(html).not.toContain(task.title);
  });
  it("沒有紀錄時說明目前是空的", () => {
    expect(render([])).toContain("目前沒有紀錄。");
  });
});
