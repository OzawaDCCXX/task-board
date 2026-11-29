import { useState, type FormEvent } from "react";
import { supabase } from "../lib/supabase";

export default function Login() {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<{ text: string; error?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const res =
      mode === "in"
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({
            email,
            password,
            options: { emailRedirectTo: window.location.origin + window.location.pathname },
          });
    setBusy(false);
    if (res.error) setMsg({ text: res.error.message, error: true });
    else if (mode === "up" && !res.data.session)
      setMsg({ text: "確認メールを送りました。メール内のリンクを開いてからログインしてください。" });
  }

  return (
    <form className="login" onSubmit={submit}>
      <h1>バカロク作戦ボード</h1>
      <p>{mode === "in" ? "ログインしてください。" : "アカウントを作成します。"}</p>
      <label className="field">
        <span>メールアドレス</span>
        <input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <label className="field">
        <span>パスワード（8文字以上）</span>
        <input id="password" type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
      </label>
      <button className="btn primary" type="submit" disabled={busy}>
        {mode === "in" ? "ログイン" : "アカウント作成"}
      </button>
      <button className="btn link" type="button" onClick={() => setMode(mode === "in" ? "up" : "in")}>
        {mode === "in" ? "初めての方はアカウント作成" : "ログインに戻る"}
      </button>
      {msg && <div className={msg.error ? "notice error" : "notice"}>{msg.text}</div>}
    </form>
  );
}
