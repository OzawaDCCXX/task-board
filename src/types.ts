export type Status = "todo" | "doing" | "review" | "done";

export interface Project {
  id: string;
  key: string;
  name: string;
  color: string;
  sort_order: number;
}

export interface Issue {
  id: string;
  project_id: string;
  number: number;
  title: string;
  description: string;
  status: Status;
  priority: 1 | 2 | 3 | 4;
  assignee: string;
  start_date: string | null;
  due_date: string | null;
  labels: string[];
  created_at: string;
  updated_at: string;
}

export type IssueDraft = Omit<Issue, "id" | "number" | "created_at" | "updated_at">;

export const STATUSES: { id: Status; name: string }[] = [
  { id: "todo", name: "未着手" },
  { id: "doing", name: "進行中" },
  { id: "review", name: "確認待ち" },
  { id: "done", name: "完了" },
];

export const PRIORITIES = [
  { id: 1, name: "最高" },
  { id: 2, name: "高" },
  { id: 3, name: "中" },
  { id: 4, name: "低" },
] as const;
