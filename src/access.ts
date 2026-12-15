import { cloud } from "./cloud";

export type Role = "owner" | "member";
export type Status = "pending" | "active" | "disabled";
export type Access = { name: string; role: Role; status: Status };
export type Member = {
  user_id: string;
  email: string;
  display_name: string;
  role: Role;
  status: Status;
  created_at: string;
  records: number;
  last_saved_at: string | null;
};
export const roleLabels: Record<Role, string> = {
  owner: "最高權限",
  member: "一般使用者",
};
export const statusLabels: Record<Status, string> = {
  pending: "待核准",
  active: "使用中",
  disabled: "已停用",
};

/** 帳號存在，但還不能使用雲端資料。 */
export class AccessError extends Error {
  constructor(status: Status) {
    super(
      status === "disabled"
        ? "這個帳號已停用，雲端紀錄仍保留。請聯絡最高權限使用者。"
        : "帳號已建立，等待最高權限使用者核准後即可使用。",
    );
  }
}

// Supabase Auth 需要 email，所以帳號後面接肌序專用的固定網域。
// 資料庫和 Outfit 共用，網域不同才能各有各的帳號與密碼。
const accountDomain = "@skinjournal.local";
export const loginEmail = (account: string) => {
  const text = account.trim();
  return text.includes("@") ? text : text + accountDomain;
};
export const accountName = (email: string) =>
  email.endsWith(accountDomain) ? email.slice(0, -accountDomain.length) : email;

export function cloudMessage(message: string) {
  if (/invalid login credentials/i.test(message)) return "帳號或密碼不正確。";
  return /failed to fetch|fetch failed|networkerror|load failed/i.test(message)
    ? "連不到雲端服務。請確認網路，或稍後再試。"
    : message;
}

// 畫面依這裡的結果顯示或隱藏；真正的限制在資料庫的 RLS 與函式。
// 帳號第一次登入肌序時，後端會建立一筆待核准的申請。
export async function loadAccess(): Promise<Access> {
  const { data, error } = await cloud.rpc("skin_my_access").maybeSingle<{
    display_name: string;
    role: Role;
    status: Status;
  }>();
  if (error)
    throw new Error(`讀取帳號權限失敗：${cloudMessage(error.message)}`);
  return data
    ? { name: data.display_name, role: data.role, status: data.status }
    : { name: "", role: "member", status: "pending" };
}
export async function listMembers(): Promise<Member[]> {
  const { data, error } = await cloud.rpc("skin_list_members");
  if (error)
    throw new Error(
      error.code === "42501"
        ? "只有最高權限使用者可以管理帳號。"
        : `讀取使用者失敗：${cloudMessage(error.message)}`,
    );
  return data as Member[];
}
export async function updateMember(
  member: Pick<Member, "user_id">,
  role: Role,
  status: Status,
) {
  const { error } = await cloud.rpc("skin_update_member", {
    target: member.user_id,
    new_role: role,
    new_status: status,
  });
  if (!error) return;
  throw new Error(
    error.code === "42501"
      ? "只有最高權限使用者可以管理帳號。"
      : error.code === "PT403"
        ? "不能變更自己的權限。"
        : `更新失敗：${cloudMessage(error.message)}`,
  );
}
