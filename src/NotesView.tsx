import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type RefObject,
} from "react";
import {
  ArrowDownToLine,
  ClipboardList,
  FilePlus2,
  Search,
  X,
} from "lucide-react";
import { download } from "./model";
import {
  filterNotes,
  fromTaipeiInput,
  incidentLog,
  MAX_BODY,
  MAX_TITLE,
  NOTE_CATEGORIES,
  NOTE_STATUSES,
  noteLabel,
  noteTime,
  removeNote,
  saveNote,
  toTaipeiInput,
  type NoteCategory,
  type NoteContent,
  type NoteSection,
  type NoteStatus,
  type SiteNote,
} from "./notes";
import { loadNotes, updateNotes, watchNotes } from "./storage";

const sections: Record<NoteSection, string> = {
  maintenance: "網站維護",
  incidents: "異常紀錄",
};
const statusStyles: Record<NoteStatus, string> = {
  待處理: "todo",
  處理中: "doing",
  待確認: "review",
  已完成: "done",
};
const shortTime = (iso: string) =>
  toTaipeiInput(iso).slice(5).replace("-", "/").replace("T", " ");
// 與 styles.css 的雙欄斷點相同；較窄時編輯區排在清單下方。
const twoColumns = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(min-width: 1001px)").matches;

type Actions = {
  onSave: (content: NoteContent, previous?: SiteNote) => Promise<void>;
  onRemove: (note: SiteNote) => Promise<void>;
  /** 編輯區有尚未儲存的內容；離開頁面前由 App 一併確認。 */
  dirty: RefObject<boolean>;
};

function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T | "";
  options: readonly T[];
  onChange: (value: T | "") => void;
}) {
  return (
    <div role="group" aria-label={label} className="note-choice">
      <span>{label}</span>
      {(["", ...options] as (T | "")[]).map((option) => (
        <button
          key={option || "all"}
          type="button"
          aria-pressed={value === option}
          onClick={() => onChange(option)}
        >
          {option || "全部"}
        </button>
      ))}
    </div>
  );
}

function NoteEditor({
  section,
  note,
  onSave,
  onRemove,
  dirty,
  onClose,
}: Actions & {
  section: NoteSection;
  note?: SiteNote;
  onClose: (notice?: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const incident = note?.section === "incidents" ? note : undefined;
  const maintenance = note?.section === "maintenance" ? note : undefined;
  useEffect(() => {
    const listener = (e: BeforeUnloadEvent) => {
      if (dirty.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", listener);
    return () => {
      window.removeEventListener("beforeunload", listener);
      dirty.current = false;
    };
  }, [dirty]);
  const run = async (action: () => Promise<void>, done: string) => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await action();
      dirty.current = false;
      onClose(done);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const get = (name: string) => String(values.get(name) ?? "").trim();
    void run(async () => {
      const common = {
        title: get("title"),
        body: get("body"),
        status: get("status") as NoteStatus,
      };
      await onSave(
        section === "maintenance"
          ? { ...common, section, category: get("category") as NoteCategory }
          : {
              ...common,
              section,
              source: get("source"),
              occurredAt: fromTaipeiInput(get("occurredAt")),
            },
        note,
      );
    }, "已儲存紀錄");
  };
  return (
    <form onSubmit={submit} onChange={() => (dirty.current = true)}>
      <header className="note-panel-head">
        <h3>
          {note
            ? "編輯紀錄"
            : section === "maintenance"
              ? "新增筆記"
              : "新增異常紀錄"}
          {note && (
            <small>
              {noteLabel(note.id)} · {note.author}
            </small>
          )}
        </h3>
        <button
          type="button"
          className="icon-button"
          aria-label="關閉編輯"
          disabled={busy}
          onClick={() => onClose()}
        >
          <X size={18} />
        </button>
      </header>
      <fieldset disabled={busy} className="note-form">
        <label className="field full">
          <span>標題</span>
          <input
            name="title"
            required
            maxLength={MAX_TITLE}
            defaultValue={note?.title}
            placeholder={
              section === "maintenance"
                ? "例如：手機版上傳照片驗收"
                : "例如：發布流程中斷"
            }
          />
        </label>
        {section === "incidents" && (
          <>
            <label className="field">
              <span>流程／來源</span>
              <input
                name="source"
                required
                maxLength={MAX_TITLE}
                defaultValue={incident?.source}
                placeholder="例如：GitHub Pages 發布"
              />
            </label>
            <label className="field">
              <span>發生時間（台北時間）</span>
              <input
                name="occurredAt"
                type="datetime-local"
                required
                min="1900-01-01T00:00"
                max="2200-12-31T23:59"
                defaultValue={toTaipeiInput(incident?.occurredAt)}
              />
            </label>
          </>
        )}
        {section === "maintenance" && (
          <label className="field">
            <span>類型</span>
            <select
              name="category"
              defaultValue={maintenance?.category ?? NOTE_CATEGORIES[0]}
            >
              {NOTE_CATEGORIES.map((category) => (
                <option key={category}>{category}</option>
              ))}
            </select>
          </label>
        )}
        <label className="field">
          <span>狀態</span>
          <select name="status" defaultValue={note?.status ?? NOTE_STATUSES[0]}>
            {NOTE_STATUSES.map((status) => (
              <option key={status}>{status}</option>
            ))}
          </select>
        </label>
        <label className="field full">
          <span>{section === "maintenance" ? "內容" : "異常內容／Log"}</span>
          <textarea
            name="body"
            rows={9}
            required
            maxLength={MAX_BODY}
            defaultValue={note?.body}
            placeholder={
              section === "maintenance"
                ? "記下需求、重現步驟、驗收結果或下一步…"
                : "記下錯誤訊息、影響範圍與處理結果，或貼上 log…"
            }
          />
        </label>
        {error && (
          <p role="alert" className="error-box full">
            {error}
          </p>
        )}
        <div className="note-actions full">
          {incident && (
            <button
              type="button"
              className="button secondary"
              onClick={() =>
                download(
                  incidentLog(incident),
                  `異常紀錄${noteLabel(incident.id)}.log`,
                  "text/plain;charset=utf-8",
                )
              }
            >
              <ArrowDownToLine size={15} />
              匯出 log
            </button>
          )}
          {note && (
            <button
              type="button"
              className="text-button danger"
              onClick={() => {
                if (window.confirm(`刪除「${note.title}」？此動作無法復原。`))
                  void run(() => onRemove(note), "已刪除紀錄");
              }}
            >
              刪除紀錄
            </button>
          )}
          <button className="button primary">
            {busy ? "處理中…" : "儲存紀錄"}
          </button>
        </div>
      </fieldset>
    </form>
  );
}

export function NotesBoard({
  notes,
  initialSection = "maintenance",
  ...actions
}: Actions & { notes: SiteNote[]; initialSection?: NoteSection }) {
  const { dirty } = actions;
  const [section, setSection] = useState(initialSection);
  const [category, setCategory] = useState<NoteCategory | "">("");
  const [status, setStatus] = useState<NoteStatus | "">("");
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState("");
  // key 每次開啟都不同，確認捨棄後表單才會回到已儲存的內容。
  const [editor, setEditor] = useState<{ key: number; note?: SiteNote } | null>(
    () => {
      const note = filterNotes(notes, { section: initialSection })[0];
      return note && twoColumns() ? { key: 0, note } : null;
    },
  );
  const opened = useRef(0);
  const editorRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (editor && !twoColumns())
      editorRef.current?.scrollIntoView({ block: "start" });
  }, [editor]);
  const total = notes.filter((n) => n.section === section).length;
  const visible = filterNotes(notes, { section, category, status, query });
  const show = (next: { note?: SiteNote } | null, message = "") => {
    if (dirty.current && !window.confirm("尚有未儲存的內容，確定離開？"))
      return false;
    setEditor(next && { ...next, key: ++opened.current });
    setNotice(message);
    return true;
  };
  return (
    <div className="notes">
      <nav aria-label="筆記分類" className="note-tabs">
        {(Object.keys(sections) as NoteSection[]).map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={section === key}
            onClick={() => {
              if (key === section || !show(null)) return;
              setSection(key);
              setCategory("");
              setStatus("");
              setQuery("");
            }}
          >
            {sections[key]}
          </button>
        ))}
      </nav>
      <div className="note-heading">
        <h2>{sections[section]}</h2>
        <button
          type="button"
          className="button primary"
          onClick={() => show({})}
        >
          <FilePlus2 size={17} />
          {section === "maintenance" ? "新增筆記" : "新增異常紀錄"}
        </button>
      </div>
      <div className="note-filters">
        <div>
          {section === "maintenance" && (
            <Choice
              label="類型"
              value={category}
              options={NOTE_CATEGORIES}
              onChange={setCategory}
            />
          )}
          <Choice
            label="狀態"
            value={status}
            options={NOTE_STATUSES}
            onChange={setStatus}
          />
        </div>
        <label className="search">
          <Search size={16} />
          <input
            type="search"
            aria-label="搜尋紀錄"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              section === "maintenance"
                ? "搜尋標題或內容"
                : "搜尋標題、流程或 log"
            }
          />
        </label>
      </div>
      {notice && (
        <p className="notice" role="status">
          {notice}
        </p>
      )}
      <div className="note-columns">
        <section aria-label="紀錄清單" className="panel">
          <header className="note-panel-head">
            <h3>
              <ClipboardList size={17} strokeWidth={1.6} />
              {section === "maintenance" ? "筆記清單" : "異常清單"}
            </h3>
            <small>
              {visible.length} / {total} 筆
            </small>
          </header>
          {visible.length ? (
            <ul className="note-list">
              {visible.map((note) => (
                <li key={note.id}>
                  <button
                    type="button"
                    aria-pressed={editor?.note?.id === note.id}
                    onClick={() => show({ note })}
                  >
                    <span className="note-title">
                      <small>{noteLabel(note.id)}</small>
                      <strong>{note.title}</strong>
                    </span>
                    <span className="note-meta">
                      <span className="note-pill">
                        {note.section === "maintenance"
                          ? note.category
                          : note.source}
                      </span>
                      <span className={`note-pill ${statusStyles[note.status]}`}>
                        {note.status}
                      </span>
                      <time dateTime={noteTime(note)}>
                        {shortTime(noteTime(note))}
                      </time>
                    </span>
                    <span className="note-excerpt">{note.body}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="note-empty">
              {total ? "沒有符合篩選的紀錄。" : "目前沒有紀錄。"}
            </p>
          )}
        </section>
        {editor ? (
          <section
            ref={editorRef}
            aria-label="紀錄內容"
            className="panel note-editor"
          >
            <NoteEditor
              key={editor.key}
              {...actions}
              section={section}
              note={editor.note}
              onClose={(message) => show(null, message)}
            />
          </section>
        ) : (
          <p className="panel note-empty note-placeholder">
            選取紀錄即可查看與編輯。
          </p>
        )}
      </div>
    </div>
  );
}

export default function NotesView({
  author,
  dirty,
}: {
  author: string;
  dirty: RefObject<boolean>;
}) {
  const [notes, setNotes] = useState<SiteNote[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    const read = () =>
      loadNotes().then(
        (loaded) => {
          if (!live) return;
          setNotes(loaded);
          setError("");
        },
        (e) => {
          if (live) setError((e as Error).message);
        },
      );
    void read();
    const stop = watchNotes(() => void read());
    return () => {
      live = false;
      stop();
    };
  }, []);
  const update = async (change: (notes: SiteNote[]) => SiteNote[]) => {
    setNotes(await updateNotes(change));
  };
  if (!notes)
    return (
      <div
        className={error ? "error-box" : "notice"}
        role={error ? "alert" : "status"}
      >
        {error || "正在開啟筆記…"}
      </div>
    );
  return (
    <NotesBoard
      notes={notes}
      dirty={dirty}
      onSave={(content, previous) =>
        update((current) => saveNote(current, content, author, previous))
      }
      onRemove={(note) => update((current) => removeNote(current, note))}
    />
  );
}
