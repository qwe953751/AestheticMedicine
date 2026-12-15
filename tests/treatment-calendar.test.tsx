import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import TreatmentCalendar from "../src/TreatmentCalendar";
import {
  calendarExport,
  calendarItems,
  isPlanned,
  newEntry,
  parseBackup,
  relativeDay,
  today,
  treatmentFromEvent,
  treatmentItems,
  treatmentVisits,
  upsertEntry,
  type Entry,
  type Kind,
} from "../src/model";

// 全部為合成資料。
const now = "2026-12-15";
const make = (
  kind: Kind,
  title: string,
  date: string,
  overrides: Partial<Entry> = {},
): Entry => ({ ...newEntry(kind), title, date, ...overrides });
const titles = (entries: Entry[]) => entries.map((e) => e.title);

describe("已做過與已排定", () => {
  it("今天算已做過，明天起才是已排定；日程不受影響", () => {
    expect(isPlanned(make("treatment", "A", "2026-12-14"), now)).toBe(false);
    expect(isPlanned(make("treatment", "A", now), now)).toBe(false);
    expect(isPlanned(make("treatment", "A", "2026-12-16"), now)).toBe(true);
    expect(isPlanned(make("event", "A", "2026-12-16"), now)).toBe(false);
  });
  it("距今天數跨年仍正確", () => {
    expect(relativeDay("2026-12-11", now)).toBe("4 天前");
    expect(relativeDay(now, now)).toBe("今天");
    expect(relativeDay("2027-01-15", now)).toBe("31 天後");
  });
  it("依日期編號，與輸入順序無關；同日依時間", () => {
    const list = [
      make("treatment", "第三", "2026-07-03", { fields: { time: "19:00" } }),
      make("event", "回診", "2026-01-01"),
      make("treatment", "第一", "2026-04-17"),
      make("treatment", "第二", "2026-07-03", { fields: { time: "10:00" } }),
    ];
    expect(treatmentVisits(list).map((v) => [v.number, v.entry.title])).toEqual(
      [
        [1, "第一"],
        [2, "第二"],
        [3, "第三"],
      ],
    );
  });
  it("項目次數不含已排定，忽略全半形與空白，但不合併不同名稱", () => {
    const list = [
      make("treatment", "CO2+雷射", "2026-01-01"),
      make("treatment", "ＣＯ２＋ 雷射", "2026-02-01"),
      make("treatment", "雷射", "2026-03-01"),
      make("treatment", "雷射", "2027-01-01"),
    ];
    expect(treatmentItems(list, now).map((i) => [i.title, i.count])).toEqual([
      ["ＣＯ２＋ 雷射", 2],
      ["雷射", 1],
    ]);
  });
});

describe("療程與行事曆同步", () => {
  it("療程直接出現在行事曆，改日期與刪除都跟著變", () => {
    const t = make("treatment", "療程", "2026-12-11");
    expect(calendarItems([t])).toEqual([t]);
    const moved = upsertEntry([t], { ...t, date: "2026-12-12" });
    expect(calendarItems(moved).map((e) => e.date)).toEqual(["2026-12-12"]);
    expect(calendarItems(moved.filter((e) => e.id !== t.id))).toEqual([]);
  });
  it("由日程建立療程後只顯示一筆，療程改期也不會跑出舊日程", () => {
    const event = make("event", "雷射", "2026-12-11", {
      notes: "備註",
      fields: {
        type: "療程",
        time: "19:00",
        location: "測試地址",
        completed: "true",
      },
    });
    const draft = treatmentFromEvent(event);
    expect(draft).toMatchObject({
      kind: "treatment",
      title: "雷射",
      date: "2026-12-11",
      notes: "備註",
      fields: { time: "19:00", location: "測試地址" },
    });
    const saved = upsertEntry([event], draft, event.id);
    expect(saved).toHaveLength(2);
    expect(calendarItems(saved)).toEqual([draft]);
    const moved = upsertEntry(saved, { ...draft, date: "2026-12-18" });
    expect(calendarItems(moved).map((e) => [e.kind, e.date])).toEqual([
      ["treatment", "2026-12-18"],
    ]);
  });
  it("關聯到前次療程的下一次療程日程與回診不會被隱藏", () => {
    const t = make("treatment", "前次", "2026-12-11");
    const next = make("event", "下次療程", "2027-01-15", {
      treatmentId: t.id,
      fields: { type: "療程" },
    });
    const visit = make("event", "同日回診", "2026-12-11", {
      treatmentId: t.id,
      fields: { type: "回診" },
    });
    expect(titles(calendarItems([next, visit, t])).sort()).toEqual(
      ["下次療程", "前次", "同日回診"].sort(),
    );
    const moved = upsertEntry([next, visit, t], { ...t, date: "2026-12-12" });
    expect(moved.find((e) => e.id === next.id)?.date).toBe("2027-01-15");
    expect(moved.find((e) => e.id === visit.id)?.date).toBe("2026-12-11");
  });
  it("ICS 包含療程與地點，但不帶備註、費用與醫囑", () => {
    const t = make("treatment", "雷射", "2026-12-11", {
      notes: "私人備註",
      fields: {
        time: "19:00",
        clinic: "測試診所",
        location: "測試地址",
        cost: "98765",
        instructions: "私人醫囑",
      },
    });
    const out = calendarExport([t]).replace(/\r\n /g, "");
    expect(out).toContain("SUMMARY:雷射");
    expect(out).toContain("DTSTART:20261211T110000Z");
    expect(out).toContain("LOCATION:測試診所 測試地址");
    for (const hidden of ["私人備註", "98765", "私人醫囑"])
      expect(out).not.toContain(hidden);
  });
  it("療程的時間與地點可備份還原，錯誤時間會拒絕", () => {
    const backup = (time: string) =>
      JSON.stringify({
        app: "skin-journal",
        version: 1,
        entries: [
          make("treatment", "雷射", "2026-12-11", {
            fields: { time, location: "測試地址" },
          }),
        ],
      });
    expect(parseBackup(backup("19:00")).entries[0].fields).toEqual({
      time: "19:00",
      location: "測試地址",
    });
    expect(() => parseBackup(backup("25:00"))).toThrow("時間");
  });
});

describe("療程行事曆畫面", () => {
  const date = today();
  const nextYear = `${Number(date.slice(0, 4)) + 1}-01-15`;
  const done = make("treatment", "合成雷射", date, {
    fields: { area: "T 字部位", clinic: "測試診所", time: "19:00" },
  });
  const entries = [
    done,
    make("treatment", "合成排定", nextYear),
    make("photo", "合成照片", date, { treatmentId: done.id }),
    make("event", "合成回診", date, { fields: { type: "回診" } }),
  ];
  const render = (view: "cards" | "calendar", list = entries) =>
    renderToStaticMarkup(
      <TreatmentCalendar
        entries={list}
        view={view}
        month={date.slice(0, 7)}
        selectedDate={date}
        onView={() => {}}
        onSelect={() => {}}
        onMonth={() => {}}
        onAdd={() => {}}
        onShow={() => {}}
        onToggleEvent={() => {}}
        onExport={() => {}}
      />,
    );
  it("卡片分成接下來與已做過，並列出關聯數量；回診不做成卡片", () => {
    const html = render("cards");
    expect(html.indexOf("接下來")).toBeLessThan(html.indexOf("已做過"));
    expect(html).toContain("T 字部位");
    expect(html).toContain("測試診所 · 照片 1");
    expect(html).toContain("已排定 · ");
    expect(html).not.toContain("合成回診");
  });
  it("卡片標示療程本身的附件數，沒有附件也會寫明", () => {
    const file = {
      id: "file-1",
      name: "合成.png",
      type: "image/png",
      size: 1,
      data: "",
    };
    const html = render("cards", [
      { ...done, attachments: [file, { ...file, id: "file-2" }] },
    ]);
    expect(html).toContain("2 個附件");
    expect(html).not.toContain("沒有附件");
    // 關聯照片紀錄的檔案不算進療程本身的附件。
    expect(render("cards", [done])).toContain("沒有附件");
  });
  it("行事曆同一天列出療程與回診", () => {
    const html = render("calendar");
    expect(html).toContain(`aria-label="${date}，合成回診，合成雷射"`);
    expect(html).toContain("做過的療程");
  });
  it("沒有療程時提供新增入口", () => {
    expect(render("cards", [])).toContain("新增療程");
  });
});
