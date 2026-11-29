import { useMemo, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { dayInfo, fromDay, toDay, todayStr } from "../lib/dates";
import type { Issue, Project } from "../types";

interface Props {
  issues: Issue[];
  projects: Project[];
  onOpen: (issue: Issue) => void;
  onReschedule: (issue: Issue, start: string, due: string) => void;
}

type Zoom = "day" | "week";
const WIDTH: Record<Zoom, number> = { day: 32, week: 12 };
const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];

interface Drag {
  id: string;
  mode: "move" | "start" | "end";
  originX: number;
  s: number;
  e: number;
  moved: boolean;
}

/** 課題の表示範囲（開始日だけ・期限だけの課題は1日分として扱う） */
function span(i: Issue): [number, number] | null {
  const s = i.start_date ? toDay(i.start_date) : null;
  const e = i.due_date ? toDay(i.due_date) : null;
  if (s == null && e == null) return null;
  return [s ?? e!, e ?? s!];
}

export default function Gantt({ issues, projects, onOpen, onReschedule }: Props) {
  const [zoom, setZoom] = useState<Zoom>(() => (localStorage.getItem("tb.zoom") as Zoom) || "day");
  const [drag, setDrag] = useState<Drag | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const today = toDay(todayStr());
  const w = WIDTH[zoom];

  const groups = useMemo(
    () =>
      projects
        .map((p) => ({
          project: p,
          rows: issues
            .filter((i) => i.project_id === p.id)
            .sort((a, b) => {
              const sa = span(a)?.[0] ?? Infinity, sb = span(b)?.[0] ?? Infinity;
              return sa - sb || a.number - b.number;
            }),
        }))
        .filter((g) => g.rows.length),
    [issues, projects],
  );

  const [from, to] = useMemo(() => {
    let lo = today - 7, hi = today + 35;
    for (const i of issues) {
      const r = span(i);
      if (r) { lo = Math.min(lo, r[0] - 3); hi = Math.max(hi, r[1] + 7); }
    }
    const start = lo - dayInfo(lo).wd + 1; // 月曜はじまり
    return [start, hi];
  }, [issues, today]);

  const days = useMemo(() => Array.from({ length: to - from + 1 }, (_, k) => from + k), [from, to]);
  const months = useMemo(() => {
    const out: { label: string; start: number; len: number }[] = [];
    for (const n of days) {
      const { y, m } = dayInfo(n);
      const label = `${y}年${m}月`;
      const last = out[out.length - 1];
      if (last?.label === label) last.len++;
      else out.push({ label, start: n, len: 1 });
    }
    return out;
  }, [days]);

  function setZoomKeep(z: Zoom) {
    setZoom(z);
    localStorage.setItem("tb.zoom", z);
  }

  function beginDrag(e: RPointerEvent, issue: Issue, mode: Drag["mode"]) {
    const r = span(issue);
    if (!r) return;
    e.stopPropagation();
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    const d = { id: issue.id, mode, originX: e.clientX, s: r[0], e: r[1], moved: false };
    dragRef.current = d;
    setDrag(d);
  }

  function onMove(e: RPointerEvent, issue: Issue) {
    const d = dragRef.current;
    if (!d || d.id !== issue.id) return;
    const r = span(issue)!;
    const delta = Math.round((e.clientX - d.originX) / w);
    let s = r[0], en = r[1];
    if (d.mode === "move") { s += delta; en += delta; }
    else if (d.mode === "start") s = Math.min(r[0] + delta, r[1]);
    else en = Math.max(r[1] + delta, r[0]);
    const next = { ...d, s, e: en, moved: d.moved || delta !== 0 };
    dragRef.current = next;
    setDrag(next);
  }

  function endDrag(issue: Issue) {
    const d = dragRef.current;
    dragRef.current = null;
    setDrag(null);
    if (!d) return;
    if (!d.moved) { onOpen(issue); return; }
    const r = span(issue)!;
    if (d.s !== r[0] || d.e !== r[1]) onReschedule(issue, fromDay(d.s), fromDay(d.e));
  }

  if (!issues.length) {
    return <div className="empty">表示する課題がありません。開始日と期限を入れると横棒で表示されます。</div>;
  }

  const gridW = days.length * w;

  return (
    <div className="gantt-wrap">
      <div className="gantt-tools">
        <span>表示単位</span>
        <div className="seg" role="group" aria-label="表示単位">
          <button type="button" aria-pressed={zoom === "day"} onClick={() => setZoomKeep("day")}>日</button>
          <button type="button" aria-pressed={zoom === "week"} onClick={() => setZoomKeep("week")}>週</button>
        </div>
        <span className="hint">横棒をドラッグで日程を移動、両端のつまみで開始日・期限を変更できます。</span>
      </div>
      <div className="gantt" style={{ ["--dw" as string]: `${w}px` }}>
        <div className="g-head">
          <div className="g-side g-corner">課題</div>
          <div className="g-scale" style={{ width: gridW }}>
            <div className="g-months">
              {months.map((m) => (
                <div key={m.label} style={{ left: (m.start - from) * w, width: m.len * w }}>{m.label}</div>
              ))}
            </div>
            <div className="g-days">
              {days.map((n) => {
                const { d, wd } = dayInfo(n);
                const show = zoom === "day" || wd === 1;
                return (
                  <div key={n} className={`g-day${wd === 0 || wd === 6 ? " off" : ""}${n === today ? " today" : ""}`} style={{ left: (n - from) * w, width: w }}>
                    {show && (zoom === "day" ? <>{d}<small>{WEEKDAYS[wd]}</small></> : <span className="wk">{d}</span>)}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {groups.map(({ project, rows }) => (
          <div key={project.id} className="g-group">
            <div className="g-row g-grouprow">
              <div className="g-side"><span className="dot" style={{ background: project.color }} />{project.name}<span className="n">{rows.length}</span></div>
              <div className="g-track" style={{ width: gridW }} />
            </div>
            {rows.map((i) => {
              const r = span(i);
              const live = drag?.id === i.id ? [drag.s, drag.e] : r;
              const done = i.status === "done";
              const over = !done && i.due_date && toDay(i.due_date) < today;
              return (
                <div key={i.id} className="g-row">
                  <button type="button" className="g-side g-title" onClick={() => onOpen(i)} title={i.title}>
                    <span className="key">{project.key}-{i.number}</span>
                    <span className="t">{i.title}</span>
                  </button>
                  <div className="g-track" style={{ width: gridW }}>
                    {live ? (
                      <div
                        className={`g-bar${done ? " done" : ""}${over ? " over" : ""}${drag?.id === i.id ? " dragging" : ""}`}
                        style={{ left: (live[0] - from) * w, width: (live[1] - live[0] + 1) * w, background: project.color }}
                        onPointerDown={(e) => beginDrag(e, i, "move")}
                        onPointerMove={(e) => onMove(e, i)}
                        onPointerUp={() => endDrag(i)}
                        onPointerCancel={() => { dragRef.current = null; setDrag(null); }}
                        role="button"
                        tabIndex={0}
                        aria-label={`${i.title} ${fromDay(live[0])} から ${fromDay(live[1])}`}
                        onKeyDown={(e) => e.key === "Enter" && onOpen(i)}
                      >
                        <span className="h l" onPointerDown={(e) => beginDrag(e, i, "start")} />
                        <span className="lbl">{i.assignee || ""}</span>
                        <span className="h r" onPointerDown={(e) => beginDrag(e, i, "end")} />
                      </div>
                    ) : (
                      <span className="g-nodate">日付未設定</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ))}
        <div className="g-today" style={{ left: `calc(var(--side) + ${(today - from) * w + w / 2}px)` }} aria-hidden="true" />
      </div>
    </div>
  );
}
