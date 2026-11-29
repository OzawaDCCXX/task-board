import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { configured, supabase } from "./lib/supabase";
import Login from "./components/Login";
import Board from "./components/Board";

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);

  useEffect(() => {
    if (!configured) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  if (!configured) {
    return (
      <div className="login">
        <h1>設定が必要です</h1>
        <p>.env.example を .env にコピーし、Supabase の URL と Publishable key を設定してください。</p>
      </div>
    );
  }
  if (session === undefined) return null;
  return session ? <Board session={session} /> : <Login />;
}
