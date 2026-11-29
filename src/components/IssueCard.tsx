import { PRIORITIES, type Issue, type Project } from "../types";
import { dueState, fmtDue } from "../lib/dates";

interface Props {
  issue: Issue;
  project?: Project;
  onOpen: () => void;
}

export default function IssueCard({ issue, project, onOpen }: Props) {
  const pri = PRIORITIES.find((p) => p.id === issue.priority);
  const due = dueState(issue.due_date, issue.status === "done");
  return (
    <button
      type="button"
      className="card"
      draggable
      onClick={onOpen}
      onDragStart={(e) => {
        e.dataTransfer.setData("text/plain", issue.id);
        e.currentTarget.classList.add("dragging");
      }}
      onDragEnd={(e) => e.currentTarget.classList.remove("dragging")}
    >
      <div className="meta">
        <span className="key">
          <span className="dot" style={{ background: project?.color }} />
          {project?.key}-{issue.number}
        </span>
        {pri && <span className={`pri p${pri.id}`}>{pri.name}</span>}
      </div>
      <div className="title">{issue.title}</div>
      {(issue.labels.length > 0 || issue.due_date || issue.assignee) && (
        <div className="meta">
          {issue.labels.slice(0, 3).map((l) => (
            <span key={l} className="label">{l}</span>
          ))}
          {issue.due_date && <span className={`due ${due}`}>期限 {fmtDue(issue.due_date)}</span>}
          {issue.assignee && <span className="who">{issue.assignee}</span>}
        </div>
      )}
    </button>
  );
}
