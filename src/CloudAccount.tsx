import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import {
  accountName,
  cloudMessage,
  loginEmail,
  roleLabels,
  statusLabels,
  type Access,
} from "./access";
import { clearCloudMemory, cloud } from "./cloud";
export function useAccount() {
  const [user, setUser] = useState<User | null>(null);
  const [resolved, setResolved] = useState(false);
  useEffect(() => {
    let live = true;
    cloud.auth
      .getSession()
      .then(({ data }) => {
        if (live) {
          setUser(data.session?.user || null);
          setResolved(true);
        }
      })
      .catch(() => {
        if (live) {
          setUser(null);
          setResolved(true);
        }
      });
    const {
      data: { subscription },
    } = cloud.auth.onAuthStateChange((_event, session) => {
      if (live) {
        setUser(session?.user || null);
        setResolved(true);
        if (!session) clearCloudMemory();
      }
    });
    return () => {
      live = false;
      subscription.unsubscribe();
    };
  }, []);
  return { user, resolved };
}
export default function CloudAccount({
  user,
  access,
  busy,
  onRefresh,
  onMigrate,
}: {
  user: User | null;
  access: Access | null;
  busy: boolean;
  onRefresh: () => void;
  onMigrate: () => Promise<void>;
}) {
  const [account, setAccount] = useState("");
  const [password, setPassword] = useState("");
  const [waiting, setWaiting] = useState(false);
  const [message, setMessage] = useState("");
  async function submit() {
    setWaiting(true);
    setMessage("");
    try {
      const { error } = await cloud.auth.signInWithPassword({
        email: loginEmail(account),
        password,
      });
      if (error) throw error;
      setPassword("");
    } catch (e) {
      setMessage(cloudMessage((e as Error).message));
    } finally {
      setWaiting(false);
    }
  }
  return (
    <section className="panel settings-panel cloud-account">
      <h3>登入與跨裝置同步</h3>
      {user ? (
        <>
          <p>
            目前帳號：{accountName(user.email || "")}
            <br />
            {access && (
              <>
                權限：{roleLabels[access.role]} · {statusLabels[access.status]}
                <br />
              </>
            )}
            紀錄與附件儲存在私人雲端空間。同帳號登入手機、電腦即可讀取；開啟頁面或回到前景時自動檢查更新。
          </p>
          <div className="cloud-actions">
            <button
              className="button secondary"
              disabled={busy || waiting}
              onClick={onRefresh}
            >
              重新載入雲端
            </button>
            <button
              className="button secondary"
              disabled={busy || waiting || access?.status !== "active"}
              onClick={async () => {
                setWaiting(true);
                try {
                  await onMigrate();
                  setMessage("本機資料已加入雲端。");
                } catch (e) {
                  setMessage((e as Error).message);
                } finally {
                  setWaiting(false);
                }
              }}
            >
              將此瀏覽器舊資料加入雲端
            </button>
            <button
              className="text-button"
              disabled={busy || waiting}
              onClick={async () => {
                setWaiting(true);
                const { error } = await cloud.auth.signOut();
                setWaiting(false);
                if (error) setMessage(error.message);
              }}
            >
              登出
            </button>
          </div>
          <p className="small-text">
            匯入舊資料時，若同一筆 ID
            的內容與雲端不同，會停止並請你先匯出備份；不會靜默覆蓋。
          </p>
        </>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <p>
            輸入肌序的帳號與密碼。登入後才會上傳雲端；未登入的紀錄仍僅存在此瀏覽器。新帳號要先由最高權限使用者核准。
          </p>
          <label className="field">
            <span>帳號</span>
            <input
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              required
              value={account}
              onChange={(e) => setAccount(e.target.value)}
            />
          </label>
          <label className="field">
            <span>密碼</span>
            <input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          <div className="cloud-actions">
            <button className="button primary" disabled={waiting || busy}>
              {waiting ? "處理中…" : "登入"}
            </button>
          </div>
        </form>
      )}
      {message && (
        <p className="notice" role="status">
          {message}
        </p>
      )}
    </section>
  );
}
