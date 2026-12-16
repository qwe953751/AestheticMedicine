// 網站筆記：比照 Outfit 的「網站維護」與「異常紀錄」，只存在此瀏覽器。
export const NOTE_STATUSES = ["待處理", "處理中", "待確認", "已完成"] as const;
export const NOTE_CATEGORIES = ["功能", "Bug", "待驗證"] as const;
export type NoteStatus = (typeof NOTE_STATUSES)[number];
export type NoteCategory = (typeof NOTE_CATEGORIES)[number];
export type NoteContent = {
  title: string;
  body: string;
  status: NoteStatus;
} & (
  | { section: "maintenance"; category: NoteCategory }
  | { section: "incidents"; source: string; occurredAt: string }
);
export type SiteNote = NoteContent & {
  id: string;
  author: string;
  updatedAt: string;
};
export type NoteSection = SiteNote["section"];
export const MAX_TITLE = 100;
export const MAX_BODY = 30000;
const MAX_NOTES = 5000;

const isText = (value: unknown, max: number): value is string =>
  typeof value === "string" && value.trim() !== "" && value.length <= max;
const isTime = (value: unknown): value is string =>
  typeof value === "string" &&
  value.length <= 40 &&
  Number.isFinite(Date.parse(value));

/** 只取認得的欄位；格式不符時回傳 null。 */
function readNote(value: unknown): SiteNote | null {
  if (!value || typeof value !== "object") return null;
  const n = value as Record<string, unknown>;
  if (
    !isText(n.id, 20) ||
    !/^NOTE-\d+$/.test(n.id) ||
    !isText(n.title, MAX_TITLE) ||
    !isText(n.body, MAX_BODY) ||
    !isText(n.author, 320) ||
    !isTime(n.updatedAt) ||
    !NOTE_STATUSES.includes(n.status as NoteStatus)
  )
    return null;
  const common = {
    id: n.id,
    title: n.title,
    body: n.body,
    status: n.status as NoteStatus,
    author: n.author,
    updatedAt: n.updatedAt,
  };
  if (
    n.section === "maintenance" &&
    NOTE_CATEGORIES.includes(n.category as NoteCategory)
  )
    return {
      ...common,
      section: n.section,
      category: n.category as NoteCategory,
    };
  if (
    n.section === "incidents" &&
    isText(n.source, MAX_TITLE) &&
    isTime(n.occurredAt)
  )
    return {
      ...common,
      section: n.section,
      source: n.source,
      occurredAt: n.occurredAt,
    };
  return null;
}

export function validateNotes(input: unknown): SiteNote[] {
  if (!Array.isArray(input) || input.length > MAX_NOTES)
    throw new Error("筆記格式錯誤，最多可匯入 5,000 筆。");
  const notes = input.map(readNote);
  if (
    !notes.every((n) => n !== null) ||
    new Set(notes.map((n) => n.id)).size !== notes.length
  )
    throw new Error("筆記欄位不完整或編號重複，請使用本網站匯出的備份。");
  return notes;
}

function nextId(notes: SiteNote[]) {
  const max = Math.max(0, ...notes.map((n) => Number(n.id.slice(5))));
  return `NOTE-${String(max + 1).padStart(4, "0")}`;
}

/**
 * 畫面上的編號，例如 #1。儲存與備份仍用 NOTE-0001，
 * 既有筆記不必轉換，開著舊版頁面的分頁也不會產生重複編號。
 */
export const noteLabel = (id: string) => `#${Number(id.slice(5))}`;

/** 新增或更新一筆；開啟後已被其他分頁改過就拒絕，不覆蓋較新的內容。 */
export function saveNote(
  notes: SiteNote[],
  content: NoteContent,
  author: string,
  previous?: SiteNote,
): SiteNote[] {
  const current = previous && notes.find((n) => n.id === previous.id);
  if (previous && current?.updatedAt !== previous.updatedAt)
    throw new Error("紀錄已變更，請重新開啟後再編輯。");
  const note = readNote({
    ...content,
    id: current?.id ?? nextId(notes),
    author: current?.author ?? author,
    updatedAt: new Date(
      Math.max(Date.now(), current ? Date.parse(current.updatedAt) + 1 : 0),
    ).toISOString(),
  });
  if (!note) throw new Error("請填寫完整紀錄。");
  return [note, ...notes.filter((n) => n.id !== note.id)];
}

export function removeNote(notes: SiteNote[], note: SiteNote): SiteNote[] {
  if (notes.find((n) => n.id === note.id)?.updatedAt !== note.updatedAt)
    throw new Error("紀錄已變更，請重新開啟後再刪除。");
  return notes.filter((n) => n.id !== note.id);
}

/** 異常紀錄看發生時間，網站維護看更新時間。 */
export const noteTime = (note: SiteNote) =>
  note.section === "incidents" ? note.occurredAt : note.updatedAt;

export function filterNotes(
  notes: SiteNote[],
  {
    section,
    category = "",
    status = "",
    query = "",
  }: {
    section: NoteSection;
    category?: NoteCategory | "";
    status?: NoteStatus | "";
    query?: string;
  },
) {
  const needle = query.trim().toLocaleLowerCase();
  return notes
    .filter(
      (n) =>
        n.section === section &&
        (!category ||
          (n.section === "maintenance" && n.category === category)) &&
        (!status || n.status === status) &&
        [n.title, n.body, n.section === "incidents" ? n.source : ""].some(
          (text) => text.toLocaleLowerCase().includes(needle),
        ),
    )
    .sort((a, b) => Date.parse(noteTime(b)) - Date.parse(noteTime(a)));
}

/** datetime-local 欄位一律以台北時間解讀。 */
export const toTaipeiInput = (iso?: string) =>
  new Date((iso ? Date.parse(iso) : Date.now()) + 8 * 3600000)
    .toISOString()
    .slice(0, 16);
export function fromTaipeiInput(value: string) {
  const time = Date.parse(value.slice(0, 16) + ":00+08:00");
  if (!Number.isFinite(time)) throw new Error("請填寫正確的發生時間。");
  return new Date(time).toISOString();
}

export function incidentLog(note: SiteNote & { section: "incidents" }) {
  return [
    note.title,
    `發生時間 ${toTaipeiInput(note.occurredAt).replace("T", " ")}（台北時間）`,
    `流程 ${note.source}`,
    `狀態 ${note.status}`,
    `登錄者 ${note.author}`,
    "",
    note.body,
  ].join("\n");
}
