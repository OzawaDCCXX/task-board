import { useCallback, useEffect, useMemo, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";
import { dueState } from "../lib/dates";
import { PRIORITIES, STATUSES, type Issue, type IssueDraft, type Project, type Status } from "../types";
import IssueCard from "./IssueCard";
import IssueDrawer from "./IssueDrawer";
import Gantt from "./Gantt";

const ALL = "ALL";

export default function Board({ session }: { session: Session }) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<string>(() => localStorage.getItem("tb.project") ?? ALL);
  const [q, setQ] = useState("");
  const [who, setWho] = useState("");
  const [pri, setPri] = useState("");
  const [overOnly, setOverOnly] = useState(false);
  const [editing, setEditing] = useState<Issue | null | undefined>(undefined); // undefined=閉, null=新規
  const [dropCol, setDropCol] = useState<Status | null>(null);
  const [view, setView] = useState<"board" | "gantt">(() => (localStorage.getItem("tb.view") === "gantt" ? "gantt" : "board"));
  const closeDrawer = useCallback(() => setEditing(undefined), []);

  const load = useCallback(async () => {
    const [p, i] = await Promise.all([
      supabase.from("projects").select("id,key,name,color,sort_order").order("sort_order"),
      supabase.from("issues").select("*").order("updated_at", { ascending: false }),
    ]);
    if (p.error || i.error) setError((p.error ?? i.error)!.message);
    else {
      setProjects(p.data as Project[]);
      setIssues(i.data as Issue[]);
      setError("");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
    const ch = supabase
      .channel("issues")
      .on("postgres_changes", { event: "*", schema: "public", table: "issues" }, () => load())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [load]);

  const projectById = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);
  const assignees = useMemo(() => [...new Set(issues.map((i) => i.assignee).filter(Boolean))].sort(), [issues]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return issues.filter((i) => {
      if (tab !== ALL && i.project_id !== tab) return false;
      if (who && i.assignee !== who) return false;
      if (pri && String(i.priority) !== pri) return false;
      if (overOnly && dueState(i.due_date, i.status === "done") !== "over") return false;
      if (needle) {
        const key = `${projectById.get(i.project_id)?.key}-${i.number}`;
        const hay = [key, i.title, i.labels.join(" "), i.assignee].join(" ").toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  }, [issues, tab, who, pri, overOnly, q, projectById]);

  function selectTab(id: string) {
    setTab(id);
    localStorage.setItem("tb.project", id);
  }

  async function save(draft: IssueDraft) {
    const cur = editing;
    setEditing(undefined);
    const res = cur
      ? await supabase.from("issues").update(draft).eq("id", cur.id)
      : await supabase.from("issues").insert(draft);
    if (res.error) setError(`保存できませんでした: ${res.error.message}`);
    load();
  }

  async function remove() {
    const cur = editing;
    setEditing(undefined);
    if (!cur) return;
    const res = await supabase.from("issues").delete().eq("id", cur.id);
    if (res.error) setError(`削除できませんでした: ${res.error.message}`);
    load();
  }

  function selectView(v: "board" | "gantt") {
    setView(v);
    localStorage.setItem("tb.view", v);
  }

  async function reschedule(issue: Issue, start_date: string, due_date: string) {
    setIssues((list) => list.map((i) => (i.id === issue.id ? { ...i, start_date, due_date } : i)));
    const res = await supabase.from("issues").update({ start_date, due_date }).eq("id", issue.id);
    if (res.error) { setError(`日程を更新できませんでした: ${res.error.message}`); load(); }
  }

  async function move(id: string, status: Status) {
    setIssues((list) => list.map((i) => (i.id === id ? { ...i, status } : i)));
    const res = await supabase.from("issues").update({ status }).eq("id", id);
    if (res.error) { setError(`更新できませんでした: ${res.error.message}`); load(); }
  }

  const openCount = (pid?: string) => issues.filter((i) => i.status !== "done" && (!pid || i.project_id === pid)).length;
  const sortFn = (a: Issue, b: Issue) =>
    a.priority - b.priority || (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999") || b.updated_at.localeCompare(a.updated_at);
  const defaultProjectId = tab !== ALL ? tab : projects[0]?.id ?? "";

  return (
    <>
      <header className="top">
        <div className="wrap top-inner">
          <h1>バカロク作戦ボード<small>{loading ? "読み込み中…" : session.user.email}</small></h1>
          <div className="spacer" />
          <input className="search" type="search" placeholder="課題を検索（キー・タイトル・ラベル）" aria-label="検索" value={q} onChange={(e) => setQ(e.target.value)} />
          <button className="btn primary" type="button" disabled={!projects.length} onClick={() => setEditing(null)}>＋ 課題を作成</button>
          <button className="btn link" type="button" onClick={() => supabase.auth.signOut()}>ログアウト</button>
        </div>
        <nav className="wrap tabs" role="tablist" aria-label="プロジェクト">
          <button type="button" role="tab" className="tab" aria-selected={tab === ALL} onClick={() => selectTab(ALL)}>
            すべて <span className="n">{openCount()}</span>
          </button>
          {projects.map((p) => (
            <button key={p.id} type="button" role="tab" className="tab" aria-selected={tab === p.id} onClick={() => selectTab(p.id)}>
              <span className="dot" style={{ background: p.color }} />
              {p.name} <span className="n">{openCount(p.id)}</span>
            </button>
          ))}
        </nav>
      </header>

      <main className="wrap">
        <div className="filters">
          <div className="seg" role="group" aria-label="表示切替">
            <button type="button" aria-pressed={view === "board"} onClick={() => selectView("board")}>ボード</button>
            <button type="button" aria-pressed={view === "gantt"} onClick={() => selectView("gantt")}>ガント</button>
          </div>
          <label>担当
            <select value={who} onChange={(e) => setWho(e.target.value)}>
              <option value="">すべて</option>
              {assignees.map((a) => <option key={a} value={a}>{a}</option>)}
            </select>
          </label>
          <label>優先度
            <select value={pri} onChange={(e) => setPri(e.target.value)}>
              <option value="">すべて</option>
              {PRIORITIES.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          <label><input type="checkbox" checked={overOnly} onChange={(e) => setOverOnly(e.target.checked)} /> 期限切れのみ</label>
          <div className="stats">
            <span>表示中 <b>{filtered.length}</b></span>
            <span>完了 <b>{filtered.filter((i) => i.status === "done").length}</b></span>
            <span className="over">期限切れ <b>{filtered.filter((i) => dueState(i.due_date, i.status === "done") === "over").length}</b></span>
          </div>
        </div>
        {error && <div className="notice error">{error}</div>}

        {view === "gantt" ? (
          <Gantt issues={filtered} projects={projects} onOpen={(i) => setEditing(i)} onReschedule={reschedule} />
        ) : (
        <div className="board-scroll">
          <div className="board">
            {STATUSES.map((s) => {
              const items = filtered.filter((i) => i.status === s.id).sort(sortFn);
              return (
                <section
                  key={s.id}
                  className={`col${dropCol === s.id ? " drop" : ""}`}
                  onDragOver={(e) => { e.preventDefault(); setDropCol(s.id); }}
                  onDragLeave={() => setDropCol(null)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDropCol(null);
                    const id = e.dataTransfer.getData("text/plain");
                    const it = issues.find((i) => i.id === id);
                    if (it && it.status !== s.id) move(id, s.id);
                  }}
                >
                  <h2>{s.name}<span>{items.length}</span></h2>
                  {!items.length && <div className="empty">{issues.length ? "課題はありません" : "右上の「課題を作成」から追加できます"}</div>}
                  {items.map((i) => (
                    <IssueCard key={i.id} issue={i} project={projectById.get(i.project_id)} onOpen={() => setEditing(i)} />
                  ))}
                </section>
              );
            })}
          </div>
        </div>
        )}
      </main>

      {editing !== undefined && (
        <IssueDrawer
          issue={editing}
          projects={projects}
          defaultProjectId={defaultProjectId}
          assignees={assignees}
          onSave={save}
          onDelete={remove}
          onClose={closeDrawer}
        />
      )}
    </>
  );
}
