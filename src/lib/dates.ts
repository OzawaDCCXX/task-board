export function todayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** 期限の状態。完了済みや期限なしは空文字 */
export function dueState(due: string | null, done: boolean): "" | "over" | "soon" {
  if (!due || done) return "";
  const t = todayStr();
  if (due < t) return "over";
  const diff = (new Date(due).getTime() - new Date(t).getTime()) / 864e5;
  return diff <= 3 ? "soon" : "";
}

export function fmtDue(s: string): string {
  const [, m, d] = s.split("-");
  return `${Number(m)}/${Number(d)}`;
}

const DAY = 864e5;

/** "YYYY-MM-DD" を UTC 基準の通し日数に変換（タイムゾーンのずれを避ける） */
export function toDay(s: string): number {
  const [y, m, d] = s.split("-").map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / DAY);
}

export function fromDay(n: number): string {
  const d = new Date(n * DAY);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}

export function dayInfo(n: number) {
  const d = new Date(n * DAY);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), wd: d.getUTCDay() };
}
