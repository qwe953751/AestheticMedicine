import { useState } from "react";
import {
  ArrowDownToLine,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  Paperclip,
  Plus,
  Sparkles,
} from "lucide-react";
import Empty from "./Empty";
import {
  calendarItems,
  displayDate,
  isPlanned,
  itemKey,
  labels,
  monthDays,
  relativeDay,
  shiftMonth,
  today,
  treatmentItems,
  treatmentVisits,
  type Entry,
  type Kind,
  type Visit,
} from "./model";

export type CalendarView = "cards" | "calendar";
const linkedKinds = ["photo", "journal", "report"] as const;

export function TreatmentCard({
  visit: { entry, number },
  entries,
  onShow,
}: {
  visit: Visit;
  entries: Entry[];
  onShow: (entry: Entry) => void;
}) {
  const planned = isPlanned(entry);
  const weekday = new Date(entry.date + "T12:00:00Z").toLocaleDateString(
    "zh-TW",
    { weekday: "narrow", timeZone: "UTC" },
  );
  const linked = linkedKinds
    .map((kind) => ({
      kind,
      count: entries.filter(
        (e) => e.kind === kind && e.treatmentId === entry.id,
      ).length,
    }))
    .filter((l) => l.count);
  return (
    <button
      className={`treatment-card panel ${planned ? "planned" : ""}`}
      onClick={() => onShow(entry)}
    >
      <span className="treatment-top">
        <span>第 {number} 次</span>
        <span className={`treatment-pill ${planned ? "planned" : ""}`}>
          {planned ? "已排定 · " : ""}
          {relativeDay(entry.date)}
        </span>
      </span>
      <strong>{entry.title}</strong>
      <span className="treatment-sub">{entry.fields.area}</span>
      <span className="treatment-when">
        {entry.date.replaceAll("-", "/")}（{weekday}） {entry.fields.time}
      </span>
      <span className="treatment-sub">
        {[
          entry.fields.clinic,
          ...linked.map((l) => `${labels[l.kind]} ${l.count}`),
        ]
          .filter(Boolean)
          .join(" · ")}
      </span>
      <span
        className={`treatment-files ${entry.attachments.length ? "has-files" : ""}`}
      >
        <Paperclip size={13} aria-hidden="true" />
        {entry.attachments.length
          ? `${entry.attachments.length} 個附件`
          : "沒有附件"}
      </span>
    </button>
  );
}

export default function TreatmentCalendar({
  entries,
  view,
  month,
  selectedDate,
  onView,
  onSelect,
  onMonth,
  onAdd,
  onShow,
  onToggleEvent,
  onExport,
}: {
  entries: Entry[];
  view: CalendarView;
  month: string;
  selectedDate: string;
  onView: (view: CalendarView) => void;
  /** 選日並切到該月。 */
  onSelect: (date: string) => void;
  onMonth: (month: string) => void;
  onAdd: (kind: Kind, date?: string) => void;
  onShow: (entry: Entry) => void;
  onToggleEvent: (entry: Entry) => void;
  onExport: () => void;
}) {
  const [filter, setFilter] = useState("all");
  const options = treatmentItems(entries);
  // 篩選中的項目被改名或刪除時回到全部，不留下空畫面。
  const active = options.some((o) => o.key === filter) ? filter : "all";
  const matches = (e: Entry) =>
    active === "all" || (e.kind === "treatment" && itemKey(e.title) === active);
  const visits = treatmentVisits(entries);
  const visible = visits.filter((v) => matches(v.entry));
  const planned = visible.filter((v) => isPlanned(v.entry));
  const done = visible.filter((v) => !isPlanned(v.entry)).reverse();
  const allItems = calendarItems(entries);
  const items = allItems.filter(matches);
  const dayItems = items.filter((e) => e.date === selectedDate);
  const months = [...new Set(visible.map((v) => v.entry.date.slice(0, 7)))];
  const choose = (key: string) => {
    setFilter(key);
    if (key === "all") return;
    const hits = visits.filter((v) => itemKey(v.entry.title) === key);
    if (!hits.some((v) => v.entry.date === selectedDate))
      onSelect(hits[hits.length - 1].entry.date);
  };
  const cardGrid = (list: Visit[]) => (
    <div className="treatment-grid">
      {list.map((visit) => (
        <TreatmentCard
          key={visit.entry.id}
          visit={visit}
          entries={entries}
          onShow={onShow}
        />
      ))}
    </div>
  );
  return (
    <>
      <div className="list-toolbar treatment-toolbar">
        <div className="filter-tabs" role="group" aria-label="依療程項目篩選">
          {options.length > 0 && (
            <button
              className={active === "all" ? "selected" : ""}
              aria-pressed={active === "all"}
              onClick={() => choose("all")}
            >
              全部
            </button>
          )}
          {options.map((o) => (
            <button
              key={o.key}
              className={active === o.key ? "selected" : ""}
              aria-pressed={active === o.key}
              onClick={() => choose(o.key)}
            >
              {o.title} {o.count}
            </button>
          ))}
        </div>
        <div className="view-switch" role="group" aria-label="顯示方式">
          <button
            aria-pressed={view === "cards"}
            onClick={() => onView("cards")}
          >
            <LayoutGrid size={15} />
            卡片
          </button>
          <button
            aria-pressed={view === "calendar"}
            onClick={() => onView("calendar")}
          >
            <CalendarDays size={15} />
            行事曆
          </button>
        </div>
      </div>
      {view === "cards" &&
        (visible.length ? (
          <>
            {planned.length > 0 && (
              <section className="treatment-section">
                <h2>
                  接下來 <small>{planned.length} 次已排定</small>
                </h2>
                {cardGrid(planned)}
              </section>
            )}
            <section className="treatment-section">
              <h2>
                已做過 <small>{done.length} 次，由新到舊</small>
              </h2>
              {done.length ? (
                cardGrid(done)
              ) : (
                <p className="muted">療程日期到了，就會出現在這裡。</p>
              )}
            </section>
          </>
        ) : (
          <section className="panel">
            <Empty
              title="把做過的療程，一次次留下來"
              text="新增療程後，會同時出現在卡片與行事曆。"
              action="新增療程"
              onAction={() => onAdd("treatment")}
            />
          </section>
        ))}
      {view === "calendar" && (
        <div className="calendar-layout">
          <section className="panel calendar-panel">
            <div className="panel-heading">
              <div className="month-title">
                <h3>
                  {month.split("-")[0]} 年 {Number(month.split("-")[1])} 月
                </h3>
                <button
                  className="text-button"
                  onClick={() => onSelect(today())}
                >
                  今天
                </button>
              </div>
              <div className="month-nav">
                <button
                  className="icon-button"
                  aria-label="上個月"
                  disabled={month <= "1900-01"}
                  onClick={() => onMonth(shiftMonth(month, -1))}
                >
                  <ChevronLeft size={18} />
                </button>
                <button
                  className="icon-button"
                  aria-label="下個月"
                  disabled={month >= "2200-12"}
                  onClick={() => onMonth(shiftMonth(month, 1))}
                >
                  <ChevronRight size={18} />
                </button>
              </div>
            </div>
            {months.length > 0 && (
              <div
                className="month-jump"
                role="group"
                aria-label="有療程的月份"
              >
                <span>有療程的月份</span>
                {months.map((m) => (
                  <button
                    key={m}
                    aria-pressed={m === month}
                    onClick={() =>
                      onSelect(
                        visible.find((v) => v.entry.date.startsWith(m))!.entry
                          .date,
                      )
                    }
                  >
                    {m.slice(0, 4) === today().slice(0, 4)
                      ? ""
                      : `${m.slice(0, 4)} 年 `}
                    {Number(m.slice(5))} 月
                  </button>
                ))}
              </div>
            )}
            <div className="calendar-grid">
              {["一", "二", "三", "四", "五", "六", "日"].map((d) => (
                <div key={d} className="weekday">
                  {d}
                </div>
              ))}
              {monthDays(month).map((date, i) => {
                const onDay = date ? items.filter((e) => e.date === date) : [];
                return (
                  <button
                    className={`calendar-day ${date === today() ? "is-today" : ""} ${date === selectedDate ? "selected" : ""}`}
                    disabled={!date}
                    key={date || `blank-${i}`}
                    aria-label={
                      date
                        ? [date, ...onDay.map((e) => e.title)].join("，")
                        : "空白"
                    }
                    aria-pressed={date === selectedDate}
                    onClick={() => onSelect(date)}
                  >
                    {date && (
                      <>
                        <span>{Number(date.slice(8))}</span>
                        <div className="day-events">
                          {onDay.slice(0, 2).map((e) => (
                            <span
                              key={e.id}
                              className={
                                e.kind === "treatment"
                                  ? `treatment ${isPlanned(e) ? "planned" : ""}`
                                  : e.fields.completed === "true"
                                    ? "done"
                                    : ""
                              }
                            >
                              {e.title}
                            </span>
                          ))}
                          {onDay.length > 2 && (
                            <small>還有 {onDay.length - 2} 項</small>
                          )}
                        </div>
                      </>
                    )}
                  </button>
                );
              })}
            </div>
            <div className="calendar-legend">
              <span>
                <i className="treatment" />
                做過的療程
              </span>
              <span>
                <i className="planned" />
                已排定療程
              </span>
              <span>
                <i />
                待追蹤日程
              </span>
              <span>
                <i className="done" />
                已完成日程
              </span>
              <span>時間皆為台北時間</span>
            </div>
          </section>
          <section className="panel date-agenda">
            <div className="panel-heading">
              <div>
                <span className="eyebrow">SELECTED DAY</span>
                <h3>{displayDate(selectedDate)}</h3>
              </div>
              <button
                className="icon-button"
                onClick={() => onAdd("event", selectedDate)}
                aria-label="在所選日期新增日程"
              >
                <Plus size={19} />
              </button>
            </div>
            {dayItems.length ? (
              <div className="agenda-list">
                {dayItems.map((e) =>
                  e.kind === "treatment" ? (
                    <div key={e.id} className="agenda-item">
                      <span
                        className={`agenda-mark ${isPlanned(e) ? "planned" : ""}`}
                      >
                        <Sparkles size={13} />
                      </span>
                      <button onClick={() => onShow(e)}>
                        <small>
                          {[
                            e.fields.time,
                            isPlanned(e) ? "已排定療程" : "做過的療程",
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </small>
                        <strong>{e.title}</strong>
                        <span>
                          {[e.fields.area, e.fields.clinic]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      </button>
                    </div>
                  ) : (
                    <div
                      key={e.id}
                      className={`agenda-item ${e.fields.completed === "true" ? "completed" : ""}`}
                    >
                      <button
                        className="complete-button"
                        aria-label={`${e.fields.completed === "true" ? "取消完成" : "完成"} ${e.title}`}
                        onClick={() => onToggleEvent(e)}
                      >
                        {e.fields.completed === "true" && <Check size={13} />}
                      </button>
                      <button onClick={() => onShow(e)}>
                        <small>
                          {e.fields.time || "全天"} · {e.fields.type || "日程"}
                        </small>
                        <strong>{e.title}</strong>
                        <span>{e.fields.location}</span>
                      </button>
                    </div>
                  ),
                )}
              </div>
            ) : (
              <Empty
                title="這一天，留點空白也很好"
                text="有需要追蹤的事，再慢慢安排。"
                icon="calendar"
                action="新增日程"
                onAction={() => onAdd("event", selectedDate)}
              />
            )}
            <div className="calendar-export">
              <button
                className="text-button"
                disabled={!allItems.length}
                onClick={onExport}
              >
                <ArrowDownToLine size={16} />
                匯出療程與日程 .ics
              </button>
              <p>
                可手動加入手機或電腦行事曆。療程只帶名稱、時間與地點，不含備註、費用及醫囑。網站不會主動發送通知。
              </p>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
