// ตัวช่วยทั่วไป: ข้อความ วันที่ภาษาไทย ค่าคงที่ของประเภทงาน/สี
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const esc = (t) =>
  String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const pad = (n) => String(n).padStart(2, "0");

// ประเภทงาน 6 ประเภท (คีย์ต้องตรงกับ Code.gs)
export const TYPES = {
  homework:     { label: "การบ้าน",          emoji: "📝", color: "#7cc4ff" },
  project:      { label: "โครงงาน/โปรเจกต์",  emoji: "🧩", color: "#a99bff" },
  exam:         { label: "สอบ/ทดสอบ",        emoji: "✏️", color: "#ff8fbd" },
  report:       { label: "รายงาน",           emoji: "📄", color: "#6fd8aa" },
  presentation: { label: "นำเสนอผลงาน",      emoji: "🎤", color: "#ffbf73" },
  other:        { label: "งานอื่น ๆ",         emoji: "📌", color: "#bdb6e3" }
};
export const TYPE_KEYS = Object.keys(TYPES);
export const PRIORITIES = { low: "ต่ำ", medium: "กลาง", high: "สูง" };
export const SUBJECT_COLORS = ["#8b7cf6", "#f9a8d4", "#7cc4ff", "#6fd8aa", "#ffc27a", "#ff9f9f", "#b8a9ff", "#7de0e0"];
export const NO_SUBJECT_COLOR = "#bdb6e3";
export const safeColor = (c) => (/^#[0-9a-fA-F]{6}$/.test(c || "") ? c : "#8b7cf6");

export const TH_MONTHS = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"];
export const TH_MONTHS_SHORT = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
export const TH_DAYS = ["อาทิตย์", "จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์", "เสาร์"];
export const TH_DAYS_SHORT = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];

// ---------- วันที่ ----------
// dueAt เก็บเป็นข้อความ "YYYY-MM-DDTHH:mm" (เวลาท้องถิ่น) ส่วน dateKey คือ "YYYY-MM-DD"
export const dateKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseKey = (k) => {
  const [y, m, d] = k.split("-").map(Number);
  return new Date(y, m - 1, d);
};
export const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const todayKey = () => dateKey(new Date());
export const daysFromToday = (key) => Math.round((parseKey(key) - parseKey(todayKey())) / 86400000);

export function relDayLabel(key) {
  const diff = daysFromToday(key);
  if (diff === 0) return "วันนี้";
  if (diff === 1) return "พรุ่งนี้";
  if (diff === -1) return "เมื่อวาน";
  const d = parseKey(key);
  const yr = d.getFullYear() !== new Date().getFullYear() ? " " + (d.getFullYear() + 543) : "";
  return `${TH_DAYS_SHORT[d.getDay()]} ${d.getDate()} ${TH_MONTHS_SHORT[d.getMonth()]}${yr}`;
}

export function dueInfo(task) {
  const key = task.dueAt.slice(0, 10);
  const time = task.dueAt.slice(11, 16);
  const diff = daysFromToday(key);
  let cls = "";
  if (!task.done) cls = diff < 0 ? "overdue" : diff === 0 ? "today" : diff <= 3 ? "soon" : "";
  const late = !task.done && diff < 0 ? `เลยมา ${-diff} วัน · ` : "";
  return { cls, text: `${late}${relDayLabel(key)} ${time} น.` };
}

export function thDateLong(key) {
  const d = parseKey(key);
  return `วัน${TH_DAYS[d.getDay()]}ที่ ${d.getDate()} ${TH_MONTHS[d.getMonth()]} ${d.getFullYear() + 543}`;
}
