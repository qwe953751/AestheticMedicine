import { useCallback, useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import {
  accountName,
  listMembers,
  roleLabels,
  statusLabels,
  updateMember,
  type Member,
  type Role,
  type Status,
} from "./access";
import { displayDate } from "./model";

const taipeiDay = (value: string) =>
  displayDate(
    new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Taipei" }).format(
      new Date(value),
    ),
    true,
  );

export function MemberRow({
  member,
  self,
  busy,
  onChange,
}: {
  member: Member;
  self: boolean;
  busy: boolean;
  onChange: (role: Role, status: Status) => void;
}) {
  const { role, status } = member;
  return (
    <li className="member-row">
      <span className="avatar" aria-hidden="true">
        {member.display_name.slice(0, 1).toUpperCase()}
      </span>
      <div className="member-main">
        <strong>
          {member.display_name}
          {self && "（你）"}
        </strong>
        <span>帳號 {accountName(member.email)}</span>
        <span>
          {member.records} 筆紀錄 ·{" "}
          {member.last_saved_at
            ? `最近儲存 ${taipeiDay(member.last_saved_at)}`
            : "尚未儲存過"}
        </span>
      </div>
      <div className="member-tags">
        <span className={`member-pill ${role}`}>{roleLabels[role]}</span>
        <span className={`member-pill ${status}`}>{statusLabels[status]}</span>
      </div>
      <div className="member-actions">
        {self ? (
          <small>自己的權限不能自行變更</small>
        ) : (
          <>
            {status !== "active" && (
              <button
                className="button primary"
                disabled={busy}
                onClick={() => onChange("member", "active")}
              >
                {status === "pending" ? "核准" : "恢復使用"}
              </button>
            )}
            {status === "active" && (
              <button
                className="button secondary"
                disabled={busy}
                onClick={() =>
                  onChange(role === "owner" ? "member" : "owner", "active")
                }
              >
                {role === "owner" ? "改為一般使用者" : "設為最高權限"}
              </button>
            )}
            {status !== "disabled" && (
              <button
                className="button secondary"
                disabled={busy}
                onClick={() => onChange("member", "disabled")}
              >
                {status === "pending" ? "拒絕" : "停用"}
              </button>
            )}
          </>
        )}
      </div>
    </li>
  );
}

export default function Members({ userId }: { userId: string }) {
  const [members, setMembers] = useState<Member[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const reload = useCallback(async () => {
    setError("");
    try {
      setMembers(await listMembers());
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);
  useEffect(() => void reload(), [reload]);
  const change = async (member: Member, role: Role, status: Status) => {
    const name = member.display_name;
    const question =
      status === "disabled"
        ? `停用「${name}」？對方會立刻無法讀寫雲端資料，已有的紀錄會保留。`
        : role === "owner"
          ? `把「${name}」設為最高權限？對方將可以管理所有帳號，包含停用你的帳號。`
          : "";
    if (question && !window.confirm(question)) return;
    setBusy(true);
    try {
      await updateMember(member, role, status);
      await reload();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const count = (status: Status) =>
    members?.filter((m) => m.status === status).length || 0;
  return (
    <>
      <section className="panel members-panel">
        <div className="panel-heading">
          <div>
            <h3>所有帳號</h3>
            {members && (
              <p>
                {(["pending", "active", "disabled"] as const)
                  .map((s) => `${statusLabels[s]} ${count(s)}`)
                  .join(" · ")}
              </p>
            )}
          </div>
          <button
            className="text-button"
            disabled={busy}
            onClick={() => void reload()}
          >
            重新載入
          </button>
        </div>
        {error && (
          <p role="alert" className="error-box">
            {error}
          </p>
        )}
        {members ? (
          <ul className="member-list">
            {members.map((m) => (
              <MemberRow
                key={m.user_id}
                member={m}
                self={m.user_id === userId}
                busy={busy}
                onChange={(role, status) => void change(m, role, status)}
              />
            ))}
          </ul>
        ) : (
          !error && <p className="muted">正在讀取帳號…</p>
        )}
      </section>
      <section className="panel members-panel">
        <div className="panel-heading">
          <h3>各權限能做什麼</h3>
          <ShieldCheck size={20} aria-hidden="true" />
        </div>
        <dl className="role-guide">
          <dt>最高權限</dt>
          <dd>
            管理所有帳號，並使用自己的紀錄。只看得到別人的紀錄筆數，看不到療程內容、照片與報告。
          </dd>
          <dt>一般使用者</dt>
          <dd>只能讀寫自己的紀錄與附件，看不到其他帳號。</dd>
          <dt>待核准</dt>
          <dd>新帳號第一次登入肌序時會出現在這裡，由你核准。</dd>
          <dt>已停用</dt>
          <dd>立刻無法讀寫雲端資料，紀錄會保留，恢復使用後即可再讀取。</dd>
        </dl>
      </section>
    </>
  );
}
