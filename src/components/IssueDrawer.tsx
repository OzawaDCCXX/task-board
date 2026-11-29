import { useEffect, useRef, useState, type FormEvent } from "react";
import { PRIORITIES, STATUSES, type Issue, type IssueDraft, type Project } from "../types";

interface Props {
  issue: Issue | null;
  projects: Project[];
  defaultProjectId: string;
  assignees: string[];
  onSave: (draft: IssueDraft) => void;
  onDelete: () => void;
  onClose: () => void;
}

export default function IssueDrawer({ issue, projects, defaultProjectId, assignees, onSave, onDelete, onClose }: Props) {
  const [title, setTitle] = useState(issue?.title ?? "");
  const [projectId, setProjectId] = useState(issue?.project_id ?? defaultProjectId);
  const [status, setStatus] = useState(issue?.status ?? "todo");
  const [priority, setPriority] = useState<number>(issue?.priority ?? 3);
  const [assignee, setAssignee] = useState(issue?.assignee ?? "");
  const [start, setStart] = useState(issue?.start_date ?? "");
  const [due, setDue] = useState(issue?.due_date ?? "");
  const [labels, setLabels] = useState((issue?.labels ?? []).join(", "));
  const [description, setDescription] = useState(issue?.description ?? "");
  const [confirming, setConfirming] = useState(false);
  const [dateError, setDateError] = useState("");
  const titleRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    titleRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const project = projects.find((p) => p.id === issue?.project_id);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    if (start && due && start > due) {
      setDateError("開始日は期限より前にしてください。");
      return;
    }
    onSave({
      title: title.trim(),
      project_id: projectId,
      status,
      priority: priority as IssueDraft["priority"],
      assignee: assignee.trim(),
      start_date: start || null,
      due_date: due || null,
      labels: labels.split(/[,、]/).map((s) => s.trim()).filter(Boolean).slice(0, 8),
      description,
    });
  }

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="panel" onSubmit={submit} autoComplete="off">
        <h3>{issue ? `${project?.key}-${issue.number} を編集` : "新しい課題"}</h3>
        <label className="field">
          <span>タイトル</span>
          <input id="f-title" ref={titleRef} className="title-input" required maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="例: ショート動画を週3本投稿する" />
        </label>
        <div className="grid2">
          <label className="field">
            <span>プロジェクト</span>
            <select id="f-project" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
              {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          <label className="field">
            <span>ステータス</span>
            <select id="f-status" value={status} onChange={(e) => setStatus(e.target.value as Issue["status"])}>
              {STATUSES.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
          <label className="field">
            <span>優先度</span>
            <select id="f-priority" value={priority} onChange={(e) => setPriority(Number(e.target.value))}>
              {PRIORITIES.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          <label className="field">
            <span>担当者</span>
            <input id="f-assignee" list="assignees" maxLength={40} value={assignee} onChange={(e) => setAssignee(e.target.value)} />
            <datalist id="assignees">{assignees.map((a) => <option key={a} value={a} />)}</datalist>
          </label>
          <label className="field">
            <span>開始日</span>
            <input id="f-start" type="date" value={start} onChange={(e) => { setStart(e.target.value); setDateError(""); }} />
          </label>
          <label className="field">
            <span>期限</span>
            <input id="f-due" type="date" value={due} onChange={(e) => { setDue(e.target.value); setDateError(""); }} />
          </label>
          <label className="field span2">
            <span>ラベル（カンマ区切り）</span>
            <input id="f-labels" maxLength={120} value={labels} onChange={(e) => setLabels(e.target.value)} placeholder="SNS, 企画" />
          </label>
        </div>
        {dateError && <div className="notice error">{dateError}</div>}
        <label className="field">
          <span>説明</span>
          <textarea id="f-desc" maxLength={10000} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="背景、完了の条件、参考リンクなど" />
        </label>
        {issue && <div className="stamp">最終更新 {new Date(issue.updated_at).toLocaleString("ja-JP")}</div>}
        <div className="actions">
          <button className="btn primary" type="submit">保存</button>
          <button className="btn" type="button" onClick={onClose}>閉じる</button>
          <div className="spacer" />
          {issue && <button className="btn danger" type="button" onClick={() => setConfirming(true)}>削除</button>}
        </div>
        {confirming && (
          <div className="confirm">
            この課題を削除しますか？元に戻せません。
            <button className="btn danger" type="button" onClick={onDelete}>削除する</button>
            <button className="btn" type="button" onClick={() => setConfirming(false)}>やめる</button>
          </div>
        )}
      </form>
    </div>
  );
}
