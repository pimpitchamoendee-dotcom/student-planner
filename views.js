// ส่วนสร้างหน้าตาแต่ละหน้า (คืนค่าเป็น HTML) ข้อความจากผู้ใช้ผ่าน esc() ทุกครั้ง
import {
  esc, TYPES, TYPE_KEYS, PRIORITIES, SUBJECT_COLORS, NO_SUBJECT_COLOR, safeColor,
  TH_MONTHS, TH_DAYS_SHORT, dateKey, addDays, todayKey, daysFromToday, relDayLabel, dueInfo, thDateLong
} from "./util.js";

const CHECK_SVG =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

const byDue = (a, b) => a.dueAt.localeCompare(b.dueAt) || a.title.localeCompare(b.title);
const dayOf = (t) => t.dueAt.slice(0, 10);

export function subjectMap(s) {
  const m = {};
  s.subjects.forEach((x) => (m[x.id] = x));
  return m;
}

// ---------- แถวงาน ----------
export function taskRow(t, subject) {
  const info = dueInfo(t);
  const type = TYPES[t.type] || TYPES.other;
  const prio = t.priority === "high" ? '<span class="prio high">สำคัญสูง</span>' : t.priority === "low" ? '<span class="prio low">สำคัญต่ำ</span>' : "";
  return `
    <div class="task${t.done ? " done" : ""}" data-action="edit-task" data-id="${esc(t.id)}" tabindex="0">
      <button class="check${t.done ? " on" : ""}" type="button" data-action="toggle-task" data-id="${esc(t.id)}"
        aria-label="${t.done ? "ทำเครื่องหมายว่ายังไม่เสร็จ" : "ทำเครื่องหมายว่าเสร็จแล้ว"}">${CHECK_SVG}</button>
      <div class="task-main">
        <div class="task-title">${esc(t.title)}</div>
        <div class="task-meta">
          ${subject ? `<span class="chip subj" style="--c:${safeColor(subject.color)}">${esc(subject.name)}</span>` : ""}
          <span class="chip" style="--c:${type.color}">${type.emoji} ${type.label}</span>
          <span class="due ${info.cls}">${esc(info.text)}</span>
          ${prio}
        </div>
      </div>
    </div>`;
}

const taskList = (list, subj) => `<div class="tasks">${list.map((t) => taskRow(t, subj[t.subjectId])).join("")}</div>`;

// ---------- สถานะโหลด / ผิดพลาด ----------
export const loadingView = () =>
  '<div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div>';

export const errorView = (msg) => `
  <section class="card empty">
    <div class="big-emoji">😵</div>
    <h2>โหลดข้อมูลไม่สำเร็จ</h2>
    <p>${esc(msg)}</p><br>
    <button class="btn primary" type="button" data-action="retry">ลองอีกครั้ง</button>
  </section>`;

// ---------- หน้าหลัก ----------
export function dashboardView(s, ctx) {
  const subj = subjectMap(s);
  const tk = todayKey();
  const open = s.tasks.filter((t) => !t.done).sort(byDue);
  const overdue = open.filter((t) => dayOf(t) < tk);
  const today = open.filter((t) => dayOf(t) === tk);
  const soon = open.filter((t) => {
    const d = daysFromToday(dayOf(t));
    return d >= 1 && d <= 7;
  });

  const msg = today.length
    ? `วันนี้มี ${today.length} งานที่ต้องส่ง`
    : overdue.length
      ? `มีงานเลยกำหนด ${overdue.length} งาน ลองจัดการก่อนนะ`
      : "วันนี้ไม่มีงานครบกำหนด 🎉";

  const section = (title, list, cls = "", more = "") =>
    list.length
      ? `<section class="card ${cls}"><h2>${title} <span class="count">${list.length}</span></h2>${taskList(list, subj)}${more}</section>`
      : "";

  const onboarding =
    !s.subjects.length && !s.tasks.length
      ? `<section class="card empty">
           <div class="big-emoji">🌱</div>
           <h2>เริ่มต้นใช้งาน</h2>
           <p>เริ่มจากเพิ่มรายวิชาที่เรียน แล้วค่อยเพิ่มงานและกำหนดส่ง</p><br>
           <button class="btn primary" type="button" data-action="new-subject">＋ เพิ่มรายวิชาแรก</button>
         </section>`
      : "";

  const subjects = s.subjects.length
    ? `<section class="card"><h2>รายวิชาของฉัน <span class="count">${s.subjects.length}</span></h2>
         <div class="chips">${s.subjects
           .map((sb) => {
             const n = open.filter((t) => t.subjectId === sb.id).length;
             return `<button class="chip subj big" type="button" style="--c:${safeColor(sb.color)}" data-action="view-subject-tasks" data-id="${esc(sb.id)}">${esc(sb.name)}${n ? ` · ค้าง ${n}` : ""}</button>`;
           })
           .join("")}</div></section>`
    : "";

  return `
    <section class="card hero">
      <h2>สวัสดี ${esc(ctx.name)} 👋</h2>
      <p>${thDateLong(tk)}</p>
      <p class="hero-msg">${msg}</p>
    </section>
    <section class="stats">
      <a class="stat s1" href="#tasks"><b>${open.length}</b><span>งานที่ค้างอยู่</span></a>
      <a class="stat s4" href="#tasks"><b>${today.length}</b><span>ครบกำหนดวันนี้</span></a>
      <a class="stat s3" href="#calendar"><b>${soon.length}</b><span>ภายใน 7 วัน</span></a>
      <a class="stat s2" href="#tasks"><b>${overdue.length}</b><span>เลยกำหนด</span></a>
    </section>
    ${onboarding}
    ${section("เลยกำหนดส่ง", overdue, "alert")}
    ${section("ครบกำหนดวันนี้", today)}
    ${section("ใกล้ถึงกำหนดส่ง (7 วันข้างหน้า)", soon.slice(0, 8), "", soon.length > 8 ? '<p class="more-link"><a href="#tasks">ดูงานทั้งหมด →</a></p>' : "")}
    ${!overdue.length && !today.length && !soon.length && (s.tasks.length || s.subjects.length) ? '<section class="card empty"><div class="big-emoji">☕</div><p>ยังไม่มีงานที่ใกล้ถึงกำหนด พักผ่อนได้เลย</p></section>' : ""}
    ${subjects}
    ${ctx.install}`;
}

// ---------- รายวิชา ----------
export function subjectsView(s) {
  const head = `<div class="page-head"><p class="muted">${s.subjects.length} รายวิชา</p>
    <button class="btn primary small" type="button" data-action="new-subject">＋ เพิ่มรายวิชา</button></div>`;
  if (!s.subjects.length) {
    return head + `<section class="card empty"><div class="big-emoji">📖</div><h2>ยังไม่มีรายวิชา</h2><p>กด "เพิ่มรายวิชา" เพื่อเริ่มต้น</p></section>`;
  }
  const cards = s.subjects
    .map((sb) => {
      const mine = s.tasks.filter((t) => t.subjectId === sb.id);
      const open = mine.filter((t) => !t.done).length;
      const sub = [sb.code, sb.teacher].filter(Boolean).map(esc).join(" · ");
      return `
        <article class="subject" style="--c:${safeColor(sb.color)}" data-action="edit-subject" data-id="${esc(sb.id)}" tabindex="0">
          <h3>${esc(sb.name)}</h3>
          <p class="sub">${sub || "&nbsp;"}</p>
          <div class="subject-stats">
            <span class="chip">ค้าง ${open}</span><span class="chip">เสร็จ ${mine.length - open}</span>
          </div>
          <button class="btn ghost small" type="button" data-action="view-subject-tasks" data-id="${esc(sb.id)}">ดูงานของวิชานี้</button>
        </article>`;
    })
    .join("");
  return head + `<div class="subjects">${cards}</div>`;
}

// ---------- งาน ----------
export function tasksView(s) {
  const f = s.filters;
  const subj = subjectMap(s);
  const cnt = { open: s.tasks.filter((t) => !t.done).length, done: s.tasks.filter((t) => t.done).length, all: s.tasks.length };
  const list = s.tasks
    .filter((t) => (!f.subject || t.subjectId === f.subject) && (!f.type || t.type === f.type))
    .filter((t) => f.status === "all" || (f.status === "done") === t.done)
    .sort(byDue);
  if (f.status === "done") list.reverse();

  const tabs = [["open", "ค้างอยู่"], ["done", "เสร็จแล้ว"], ["all", "ทั้งหมด"]]
    .map(([k, label]) => `<button type="button" class="${f.status === k ? "on" : ""}" data-action="set-status" data-value="${k}">${label} ${cnt[k]}</button>`)
    .join("");

  const toolbar = `
    <div class="page-head">
      <div class="seg">${tabs}</div>
      <button class="btn primary small" type="button" data-action="new-task">＋ เพิ่มงาน</button>
    </div>
    <div class="toolbar">
      <select data-filter="subject" aria-label="กรองตามรายวิชา">
        <option value="">ทุกวิชา</option>
        ${s.subjects.map((x) => `<option value="${esc(x.id)}"${f.subject === x.id ? " selected" : ""}>${esc(x.name)}</option>`).join("")}
      </select>
      <select data-filter="type" aria-label="กรองตามประเภทงาน">
        <option value="">ทุกประเภท</option>
        ${TYPE_KEYS.map((k) => `<option value="${k}"${f.type === k ? " selected" : ""}>${TYPES[k].emoji} ${TYPES[k].label}</option>`).join("")}
      </select>
    </div>`;

  if (!list.length) {
    const text = !s.tasks.length ? "ยังไม่มีงาน กด \"เพิ่มงาน\" เพื่อเริ่มต้น" : f.status === "open" ? "ไม่มีงานค้างในตัวกรองนี้ 🎉" : "ไม่พบงานตามตัวกรองนี้";
    return toolbar + `<section class="card empty"><div class="big-emoji">✅</div><p>${text}</p></section>`;
  }

  const groups = [];
  list.forEach((t) => {
    const k = dayOf(t);
    const last = groups[groups.length - 1];
    if (last && last.key === k) last.items.push(t);
    else groups.push({ key: k, items: [t] });
  });
  const html = groups
    .map((g) => {
      const late = f.status !== "done" && daysFromToday(g.key) < 0 && g.items.some((t) => !t.done);
      return `<section class="group"><h3 class="group-title${late ? " overdue" : ""}">${late ? "เลยกำหนด · " : ""}${esc(relDayLabel(g.key))}</h3>${taskList(g.items, subj)}</section>`;
    })
    .join("");
  return toolbar + html;
}

// ---------- ปฏิทิน ----------
export function calendarView(s) {
  const { y, m, selected, colorBy } = s.cal;
  const subj = subjectMap(s);
  const byDay = {};
  s.tasks.forEach((t) => {
    const k = dayOf(t);
    if (!byDay[k]) byDay[k] = [];
    byDay[k].push(t);
  });
  Object.values(byDay).forEach((l) => l.sort(byDue));

  const colorOf = (t) =>
    colorBy === "type" ? (TYPES[t.type] || TYPES.other).color : subj[t.subjectId] ? safeColor(subj[t.subjectId].color) : NO_SUBJECT_COLOR;

  const first = new Date(y, m, 1);
  const weeks = Math.ceil((first.getDay() + new Date(y, m + 1, 0).getDate()) / 7);
  const start = addDays(first, -first.getDay());
  const tk = todayKey();

  let cells = "";
  for (let i = 0; i < weeks * 7; i++) {
    const d = addDays(start, i);
    const k = dateKey(d);
    const list = byDay[k] || [];
    const pills = list.slice(0, 3).map((t) => `<span class="ev${t.done ? " done" : ""}" style="--c:${colorOf(t)}">${esc(t.title)}</span>`).join("");
    const more = list.length > 3 ? `<span class="more">+${list.length - 3}</span>` : "";
    const open = list.filter((t) => !t.done).length;
    cells += `<button type="button" class="day${d.getMonth() !== m ? " out" : ""}${k === tk ? " today" : ""}${k === selected ? " sel" : ""}"
      data-action="cal-select" data-date="${k}" aria-label="${esc(thDateLong(k))} มี ${list.length} งาน${open ? ` ค้าง ${open}` : ""}">
      <span class="num">${d.getDate()}</span><span class="evs">${pills}${more}</span></button>`;
  }

  const legend =
    colorBy === "type"
      ? TYPE_KEYS.map((k) => `<span class="legend"><i style="background:${TYPES[k].color}"></i>${TYPES[k].label}</span>`).join("")
      : s.subjects.map((x) => `<span class="legend"><i style="background:${safeColor(x.color)}"></i>${esc(x.name)}</span>`).join("") +
        (s.tasks.some((t) => !subj[t.subjectId]) ? `<span class="legend"><i style="background:${NO_SUBJECT_COLOR}"></i>ไม่ระบุวิชา</span>` : "");

  const sel = byDay[selected] || [];
  return `
    <section class="card">
      <div class="cal-head">
        <button class="icon-btn" type="button" data-action="cal-prev" aria-label="เดือนก่อนหน้า">‹</button>
        <div class="cal-title">${TH_MONTHS[m]} ${y + 543}</div>
        <button class="icon-btn" type="button" data-action="cal-next" aria-label="เดือนถัดไป">›</button>
      </div>
      <div class="page-head cal-tools">
        <button class="btn ghost small" type="button" data-action="cal-today">วันนี้</button>
        <div class="seg" aria-label="แสดงสีตาม">
          <button type="button" class="${colorBy === "subject" ? "on" : ""}" data-action="cal-colorby" data-value="subject">สีตามรายวิชา</button>
          <button type="button" class="${colorBy === "type" ? "on" : ""}" data-action="cal-colorby" data-value="type">สีตามประเภท</button>
        </div>
      </div>
      <div class="cal-grid">
        ${TH_DAYS_SHORT.map((d) => `<div class="cal-dow">${d}</div>`).join("")}
        ${cells}
      </div>
      <div class="legends">${legend}</div>
    </section>
    <section class="card">
      <div class="page-head"><h2>${esc(thDateLong(selected))}</h2>
        <button class="btn primary small" type="button" data-action="new-task" data-date="${selected}">＋ เพิ่มงาน</button></div>
      ${sel.length ? taskList(sel, subj) : '<p class="muted">ไม่มีงานในวันนี้</p>'}
    </section>`;
}

// ---------- โปรไฟล์ ----------
export function settingsView(ctx) {
  return `
    <section class="card">
      <h2>ข้อมูลสมาชิก</h2>
      <div class="row"><span>ชื่อ</span><span>${esc(ctx.name || "-")}</span></div>
      <div class="row"><span>อีเมล</span><span>${esc(ctx.email)}</span></div>
      <div class="row"><span>สถานะอีเมล</span><span>${ctx.verified ? "ยืนยันแล้ว ✅" : "ยังไม่ยืนยัน"}</span></div>
    </section>
    ${ctx.install}
    <button class="btn danger" id="settings-logout" type="button">ออกจากระบบ</button>`;
}

// ---------- ฟอร์ม (ในหน้าต่างป๊อปอัป) ----------
const actions = (editing) => `
  <p class="msg error" data-form-msg hidden></p>
  <div class="form-actions">
    ${editing ? '<button type="button" class="btn danger" data-act="delete">ลบ</button>' : ""}
    <span class="grow"></span>
    <button type="button" class="btn ghost" data-close>ยกเลิก</button>
    <button type="submit" class="btn primary">บันทึก</button>
  </div>`;

export function subjectForm(sb) {
  const v = sb || { name: "", code: "", teacher: "", note: "", color: SUBJECT_COLORS[0] };
  const color = safeColor(v.color);
  const colors = SUBJECT_COLORS.includes(color) ? SUBJECT_COLORS : [color, ...SUBJECT_COLORS];
  return `
    <form id="subject-form" class="form" novalidate>
      <label>ชื่อวิชา
        <input name="name" maxlength="100" required value="${esc(v.name)}" placeholder="เช่น คณิตศาสตร์">
      </label>
      <div class="grid2">
        <label>รหัสวิชา<input name="code" maxlength="30" value="${esc(v.code)}" placeholder="เช่น MA101"></label>
        <label>ผู้สอน<input name="teacher" maxlength="100" value="${esc(v.teacher)}" placeholder="เช่น อ.สมชาย"></label>
      </div>
      <fieldset class="field"><legend>สีประจำวิชา</legend>
        <div class="swatches">${colors
          .map((c) => `<label class="swatch" style="--c:${c}"><input type="radio" name="color" value="${c}"${c === color ? " checked" : ""} aria-label="สี ${c}"><span></span></label>`)
          .join("")}</div>
      </fieldset>
      <label>รายละเอียดเพิ่มเติม
        <textarea name="note" rows="3" maxlength="1000" placeholder="เช่น ห้องเรียน เวลาเรียน ช่องทางติดต่อ">${esc(v.note)}</textarea>
      </label>
      ${actions(!!sb)}
    </form>`;
}

export function taskForm(s, task, presetDate) {
  const t = task || { title: "", subjectId: "", type: "homework", priority: "medium", note: "", dueAt: `${presetDate || todayKey()}T23:59`, done: false };
  return `
    <form id="task-form" class="form" novalidate>
      <label>ชื่องาน
        <input name="title" maxlength="150" required value="${esc(t.title)}" placeholder="เช่น การบ้านบทที่ 3">
      </label>
      <div class="grid2">
        <label>รายวิชา
          <select name="subjectId">
            <option value="">— ไม่ระบุวิชา —</option>
            ${s.subjects.map((x) => `<option value="${esc(x.id)}"${t.subjectId === x.id ? " selected" : ""}>${esc(x.name)}</option>`).join("")}
          </select>
        </label>
        <label>ประเภทงาน
          <select name="type">
            ${TYPE_KEYS.map((k) => `<option value="${k}"${t.type === k ? " selected" : ""}>${TYPES[k].emoji} ${TYPES[k].label}</option>`).join("")}
          </select>
        </label>
      </div>
      ${!s.subjects.length ? '<p class="hint">ยังไม่มีรายวิชา เพิ่มได้ที่เมนู "รายวิชา" (งานนี้จะบันทึกแบบไม่ระบุวิชาได้)</p>' : ""}
      <div class="grid2 keep">
        <label>วันที่ส่ง<input type="date" name="date" required value="${esc(t.dueAt.slice(0, 10))}"></label>
        <label>เวลา<input type="time" name="time" required value="${esc(t.dueAt.slice(11, 16))}"></label>
      </div>
      <fieldset class="field"><legend>ความสำคัญ</legend>
        <div class="seg-radio">${["low", "medium", "high"]
          .map((p) => `<label><input type="radio" name="priority" value="${p}"${t.priority === p ? " checked" : ""}><span>${PRIORITIES[p]}</span></label>`)
          .join("")}</div>
      </fieldset>
      <label>รายละเอียดงาน
        <textarea name="note" rows="3" maxlength="2000" placeholder="เช่น หน้าที่ต้องทำ ลิงก์ที่เกี่ยวข้อง">${esc(t.note)}</textarea>
      </label>
      ${task ? `<label class="checkline"><input type="checkbox" name="done"${t.done ? " checked" : ""}> ทำเสร็จแล้ว</label>` : ""}
      ${actions(!!task)}
    </form>`;
}
