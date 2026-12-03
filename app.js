// ===== Student Planner : app.js =====
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getAuth, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword,
  signOut, sendEmailVerification, sendPasswordResetEmail, updateProfile
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { firebaseConfig } from "./firebase-config.js";
import { $, $$, todayKey, parseKey } from "./util.js";
import { api, setTokenGetter, errMsg, ApiError } from "./api.js";
import { toast, openModal, confirmDialog } from "./ui.js";
import * as V from "./views.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
auth.languageCode = "th"; // อีเมลที่ Firebase ส่งจะเป็นภาษาไทย

setTokenGetter(async (force) => {
  if (!auth.currentUser) throw new ApiError("unauthorized");
  return auth.currentUser.getIdToken(force);
});

// ---------- ข้อความ error ของหน้า Auth ----------
const ERRORS = {
  "auth/invalid-email": "รูปแบบอีเมลไม่ถูกต้อง",
  "auth/missing-password": "กรุณากรอกรหัสผ่าน",
  "auth/user-not-found": "ไม่พบบัญชีนี้ในระบบ",
  "auth/wrong-password": "รหัสผ่านไม่ถูกต้อง",
  "auth/invalid-credential": "อีเมลหรือรหัสผ่านไม่ถูกต้อง",
  "auth/email-already-in-use": "อีเมลนี้ถูกใช้สมัครไปแล้ว",
  "auth/weak-password": "รหัสผ่านสั้นเกินไป (อย่างน้อย 8 ตัวอักษร)",
  "auth/too-many-requests": "ลองหลายครั้งเกินไป กรุณารอสักครู่แล้วลองใหม่",
  "auth/network-request-failed": "เชื่อมต่ออินเทอร์เน็ตไม่ได้ ลองใหม่อีกครั้ง"
};
const errText = (e) => ERRORS[e.code] || "เกิดข้อผิดพลาด กรุณาลองใหม่ (" + (e.code || e.message) + ")";

function setMsg(el, text, type = "error") {
  if (!text) { el.hidden = true; return; }
  el.hidden = false;
  el.textContent = text;
  el.className = "msg " + type;
}

async function withBusy(btn, fn) {
  btn.disabled = true;
  try { await fn(); } finally { btn.disabled = false; }
}

// ---------- ไอคอนเมนู ----------
const ICONS = {
  home: '<path d="M3 11l9-8 9 8v9a2 2 0 0 1-2 2h-4v-6H9v6H5a2 2 0 0 1-2-2z"/>',
  book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
  tasks: '<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="3"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5M21 12H9"/>'
};
const icon = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[n]}</svg>`;

const NAV = [
  { key: "dashboard", label: "หน้าหลัก", icon: "home" },
  { key: "subjects", label: "รายวิชา", icon: "book" },
  { key: "tasks", label: "งาน", icon: "tasks" },
  { key: "calendar", label: "ปฏิทิน", icon: "calendar" },
  { key: "settings", label: "โปรไฟล์", icon: "user" }
];
const TITLES = { dashboard: "หน้าหลัก", subjects: "รายวิชา", tasks: "งาน", calendar: "ปฏิทิน", settings: "โปรไฟล์" };

// ---------- ข้อมูลที่แอปถืออยู่ ----------
const now = new Date();
const loadPref = (k, def) => { try { return localStorage.getItem("sp_" + k) || def; } catch { return def; } };
const savePref = (k, v) => { try { localStorage.setItem("sp_" + k, v); } catch { /* ไม่เป็นไร */ } };

const state = {
  uid: null, loaded: false, loading: false, error: null, lastLoad: 0,
  user: null, subjects: [], tasks: [],
  filters: { status: "open", subject: "", type: "" },
  cal: { y: now.getFullYear(), m: now.getMonth(), selected: todayKey(), colorBy: loadPref("calColor", "subject") === "type" ? "type" : "subject" }
};

// เก็บสำเนาไว้ในเครื่องให้เปิดแอปแล้วเห็นข้อมูลเร็ว (ล้างทิ้งเมื่อออกจากระบบ)
const cacheKey = (uid) => "sp_cache_v1_" + uid;
function saveCache() {
  try {
    if (state.uid) localStorage.setItem(cacheKey(state.uid), JSON.stringify({ user: state.user, subjects: state.subjects, tasks: state.tasks }));
  } catch { /* ไม่เป็นไร */ }
}
function loadCache(uid) {
  try { return JSON.parse(localStorage.getItem(cacheKey(uid)) || "null"); } catch { return null; }
}
function clearAllCache() {
  try { Object.keys(localStorage).filter((k) => k.startsWith("sp_cache_")).forEach((k) => localStorage.removeItem(k)); } catch { /* ไม่เป็นไร */ }
}
function resetState() {
  Object.assign(state, { uid: null, loaded: false, loading: false, error: null, user: null, subjects: [], tasks: [] });
  state.filters = { status: "open", subject: "", type: "" };
}

const displayName = () => (state.user && state.user.name) || (auth.currentUser && (auth.currentUser.displayName || auth.currentUser.email.split("@")[0])) || "";

// ---------- ติดตั้งลงหน้าจอโฮม ----------
let deferredInstall = null;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredInstall = e;
  const key = location.hash.slice(1);
  if (key === "dashboard" || key === "settings" || !key) route(true);
});
const isStandalone = () => window.matchMedia("(display-mode: standalone)").matches || navigator.standalone;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent);

function installCard() {
  if (isStandalone()) return "";
  if (deferredInstall) {
    return `<div class="card"><h2>📱 ติดตั้งเป็นแอปบนหน้าจอโฮม</h2><p>เปิดใช้งานได้เร็วเหมือนแอปจริง</p><br><button class="btn primary" id="install-btn" type="button">ติดตั้งแอป</button></div>`;
  }
  if (isIOS()) {
    return `<div class="card"><h2>📱 เพิ่มลงหน้าจอโฮม (iPhone/iPad)</h2><p>แตะปุ่มแชร์ (สี่เหลี่ยมมีลูกศรขึ้น) ใน Safari แล้วเลือก <b>"เพิ่มไปยังหน้าจอโฮม"</b></p></div>`;
  }
  return "";
}

// ---------- วาดหน้า ----------
function currentKey() {
  const k = location.hash.slice(1);
  return TITLES[k] ? k : "dashboard";
}

function pageHTML(key) {
  if (key === "settings") {
    const u = auth.currentUser;
    return V.settingsView({ name: displayName(), email: u.email, verified: u.emailVerified, install: installCard() });
  }
  if (!state.loaded) return state.error ? V.errorView(state.error) : V.loadingView();
  if (state.filters.subject && !state.subjects.some((s) => s.id === state.filters.subject)) state.filters.subject = "";
  switch (key) {
    case "subjects": return V.subjectsView(state);
    case "tasks": return V.tasksView(state);
    case "calendar": return V.calendarView(state);
    default: return V.dashboardView(state, { name: displayName(), install: installCard() });
  }
}

function buildNav() {
  const html = NAV.map((n) => `<a class="nav-item" href="#${n.key}" data-key="${n.key}"><span class="ico">${icon(n.icon)}</span><span>${n.label}</span></a>`).join("");
  $("#side-nav").innerHTML = html;
  $("#bottom-nav").innerHTML = html;
  $$("[data-icon]").forEach((el) => (el.innerHTML = icon(el.dataset.icon)));
}

function route(keepScroll = false) {
  if (!auth.currentUser || $("#app-view").hidden) return;
  const key = currentKey();
  const y = window.scrollY;
  $("#page-title").textContent = TITLES[key];
  $("#page").innerHTML = pageHTML(key);
  $$(".nav-item[data-key]").forEach((a) => a.classList.toggle("active", a.dataset.key === key));
  $("#fab").hidden = !["dashboard", "tasks", "calendar"].includes(key);
  window.scrollTo(0, keepScroll ? y : 0);

  $("#install-btn")?.addEventListener("click", async () => {
    deferredInstall.prompt();
    await deferredInstall.userChoice;
    deferredInstall = null;
    route(true);
  });
  $("#settings-logout")?.addEventListener("click", () => signOut(auth));
}
window.addEventListener("hashchange", () => route());

// ---------- โหลดข้อมูลจากหลังบ้าน ----------
async function refresh() {
  if (state.loading) return;
  state.loading = true;
  if (!state.loaded) { state.error = null; route(true); }
  try {
    const d = await api("bootstrap");
    state.user = d.user;
    state.subjects = d.subjects;
    state.tasks = d.tasks;
    state.loaded = true;
    state.error = null;
    state.lastLoad = Date.now();
    saveCache();
    updateAvatar();
  } catch (e) {
    if (!state.loaded) state.error = errMsg(e);
    else toast(errMsg(e), "error");
  } finally {
    state.loading = false;
    route(true);
  }
}

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && state.uid && state.loaded && Date.now() - state.lastLoad > 120000) refresh();
});

function updateAvatar() {
  // ข้ามสระหน้า (เ แ โ ใ ไ) ให้ไอคอนขึ้นเป็นพยัญชนะตัวแรกของชื่อ
  const name = (displayName() || "?").trim().replace(/^[เแโใไ]+/, "");
  $("#top-avatar").textContent = (name.charAt(0) || "?").toUpperCase();
}

// ---------- สลับหน้าจอหลัก ----------
function show(view) {
  $("#splash").hidden = true;
  $("#auth-view").hidden = view !== "auth";
  $("#verify-view").hidden = view !== "verify";
  $("#app-view").hidden = view !== "app";
}

function showForUser(user) {
  if (!user) {
    resetState();
    clearAllCache();
    return show("auth");
  }
  if (!user.emailVerified) {
    $("#verify-email").textContent = user.email;
    setMsg($("#verify-msg"), "");
    return show("verify");
  }
  if (state.uid !== user.uid) {
    resetState();
    state.uid = user.uid;
    const c = loadCache(user.uid);
    if (c && Array.isArray(c.subjects) && Array.isArray(c.tasks)) Object.assign(state, { user: c.user, subjects: c.subjects, tasks: c.tasks, loaded: true });
  }
  updateAvatar();
  show("app");
  route();
  refresh();
}
onAuthStateChanged(auth, showForUser);

// ---------- การกระทำ (คลิกปุ่มต่าง ๆ) ----------
function upsertLocal(list, item) {
  const i = list.findIndex((x) => x.id === item.id);
  if (i >= 0) list[i] = item; else list.push(item);
}

async function toggleTask(id) {
  const t = state.tasks.find((x) => x.id === id);
  if (!t) return;
  const next = !t.done;
  t.done = next;
  saveCache();
  route(true);
  try {
    await api("task.done", { id, done: next });
  } catch (e) {
    const again = state.tasks.find((x) => x.id === id);
    if (again) again.done = !next;
    saveCache();
    route(true);
    toast(errMsg(e), "error");
  }
}

function formBusy(form, busy) {
  const b = form.querySelector("[type=submit]");
  b.disabled = busy;
  b.textContent = busy ? "กำลังบันทึก..." : "บันทึก";
}
function formError(form, text) {
  const el = form.querySelector("[data-form-msg]");
  el.textContent = text;
  el.hidden = !text;
}

function openSubjectModal(sb) {
  const m = openModal({ title: sb ? "แก้ไขรายวิชา" : "เพิ่มรายวิชา", body: V.subjectForm(sb) });
  const form = $("#subject-form", m.el);

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    if (!String(fd.get("name")).trim()) return formError(form, "กรุณากรอกชื่อวิชา");
    formBusy(form, true);
    formError(form, "");
    try {
      const d = await api("subject.save", {
        id: sb ? sb.id : undefined,
        name: fd.get("name"), code: fd.get("code"), teacher: fd.get("teacher"), note: fd.get("note"), color: fd.get("color")
      });
      upsertLocal(state.subjects, d.subject);
      saveCache();
      m.close();
      route(true);
      toast(sb ? "แก้ไขรายวิชาแล้ว" : "เพิ่มรายวิชาแล้ว");
    } catch (err) {
      formError(form, errMsg(err));
    } finally {
      formBusy(form, false);
    }
  });

  form.querySelector('[data-act="delete"]')?.addEventListener("click", async () => {
    const n = state.tasks.filter((t) => t.subjectId === sb.id).length;
    const ok = await confirmDialog({
      title: "ลบรายวิชา?",
      message: n ? `ลบ "${sb.name}" จะลบงานในวิชานี้อีก ${n} งานด้วย และกู้คืนไม่ได้` : `ลบ "${sb.name}" ใช่หรือไม่`,
      okText: "ลบ", danger: true
    });
    if (!ok) return;
    try {
      await api("subject.delete", { id: sb.id });
      state.subjects = state.subjects.filter((x) => x.id !== sb.id);
      state.tasks = state.tasks.filter((t) => t.subjectId !== sb.id);
      saveCache();
      m.close();
      route(true);
      toast("ลบรายวิชาแล้ว");
    } catch (err) {
      formError(form, errMsg(err));
    }
  });
}

function openTaskModal(task, presetDate) {
  const m = openModal({ title: task ? "แก้ไขงาน" : "เพิ่มงานใหม่", body: V.taskForm(state, task, presetDate) });
  const form = $("#task-form", m.el);

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    if (!String(fd.get("title")).trim()) return formError(form, "กรุณากรอกชื่องาน");
    if (!fd.get("date") || !fd.get("time")) return formError(form, "กรุณาเลือกวันที่และเวลาส่ง");
    formBusy(form, true);
    formError(form, "");
    try {
      const d = await api("task.save", {
        id: task ? task.id : undefined,
        subjectId: fd.get("subjectId"), title: fd.get("title"), type: fd.get("type"),
        dueAt: `${fd.get("date")}T${fd.get("time")}`, priority: fd.get("priority"), note: fd.get("note"),
        done: task ? !!form.elements.done.checked : false
      });
      upsertLocal(state.tasks, d.task);
      saveCache();
      m.close();
      route(true);
      toast(task ? "แก้ไขงานแล้ว" : "เพิ่มงานแล้ว");
    } catch (err) {
      formError(form, errMsg(err));
    } finally {
      formBusy(form, false);
    }
  });

  form.querySelector('[data-act="delete"]')?.addEventListener("click", async () => {
    const ok = await confirmDialog({ title: "ลบงานนี้?", message: `ลบ "${task.title}" ใช่หรือไม่`, okText: "ลบ", danger: true });
    if (!ok) return;
    try {
      await api("task.delete", { id: task.id });
      state.tasks = state.tasks.filter((x) => x.id !== task.id);
      saveCache();
      m.close();
      route(true);
      toast("ลบงานแล้ว");
    } catch (err) {
      formError(form, errMsg(err));
    }
  });
}

function shiftMonth(delta) {
  const d = new Date(state.cal.y, state.cal.m + delta, 1);
  state.cal.y = d.getFullYear();
  state.cal.m = d.getMonth();
}

document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-action]");
  if (!el || !$("#app-view").contains(el)) return;
  const { action, id, date, value } = el.dataset;
  switch (action) {
    case "toggle-task": toggleTask(id); break;
    case "edit-task": { const t = state.tasks.find((x) => x.id === id); if (t) openTaskModal(t); break; }
    case "new-task": openTaskModal(null, date || (currentKey() === "calendar" ? state.cal.selected : todayKey())); break;
    case "new-subject": openSubjectModal(null); break;
    case "edit-subject": { const s = state.subjects.find((x) => x.id === id); if (s) openSubjectModal(s); break; }
    case "view-subject-tasks":
      state.filters = { status: "open", subject: id, type: "" };
      if (currentKey() === "tasks") route(); else location.hash = "#tasks";
      break;
    case "set-status": state.filters.status = value; route(true); break;
    case "cal-prev": shiftMonth(-1); route(true); break;
    case "cal-next": shiftMonth(1); route(true); break;
    case "cal-today": {
      const t = new Date();
      Object.assign(state.cal, { y: t.getFullYear(), m: t.getMonth(), selected: todayKey() });
      route(true);
      break;
    }
    case "cal-select": {
      state.cal.selected = date;
      const d = parseKey(date);
      if (d.getMonth() !== state.cal.m || d.getFullYear() !== state.cal.y) { state.cal.y = d.getFullYear(); state.cal.m = d.getMonth(); }
      route(true);
      break;
    }
    case "cal-colorby": state.cal.colorBy = value; savePref("calColor", value); route(true); break;
    case "retry": refresh(); break;
  }
});

// กด Enter บนการ์ดที่โฟกัสอยู่ = เปิดดู/แก้ไข
document.addEventListener("keydown", (e) => {
  if (e.key !== "Enter") return;
  const el = e.target;
  if (el.matches && el.matches(".task[data-action], .subject[data-action]")) el.click();
});

document.addEventListener("change", (e) => {
  const f = e.target.dataset && e.target.dataset.filter;
  if (f && $("#app-view").contains(e.target)) { state.filters[f] = e.target.value; route(true); }
});

// ---------- ฟอร์มเข้าสู่ระบบ / สมัคร / รีเซ็ต ----------
function switchTab(name) {
  $$(".tab").forEach((t) => t.classList.toggle("active", t.dataset.tab === name));
  $$("[data-panel]").forEach((p) => (p.hidden = p.dataset.panel !== name));
  setMsg($("#auth-msg"), "");
}
$$("[data-tab]").forEach((b) => b.addEventListener("click", () => switchTab(b.dataset.tab)));

$("#login-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const f = e.target;
  withBusy(f.querySelector("button[type=submit]"), async () => {
    try {
      await signInWithEmailAndPassword(auth, f.email.value.trim(), f.password.value);
    } catch (err) { setMsg($("#auth-msg"), errText(err)); }
  });
});

$("#register-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const f = e.target;
  withBusy(f.querySelector("button[type=submit]"), async () => {
    try {
      const cred = await createUserWithEmailAndPassword(auth, f.email.value.trim(), f.password.value);
      await updateProfile(cred.user, { displayName: f.name.value.trim() });
      await sendEmailVerification(cred.user);
      f.reset();
    } catch (err) { setMsg($("#auth-msg"), errText(err)); }
  });
});

$("#reset-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const f = e.target;
  withBusy(f.querySelector("button[type=submit]"), async () => {
    try {
      await sendPasswordResetEmail(auth, f.email.value.trim());
      setMsg($("#auth-msg"), "ส่งลิงก์รีเซ็ตรหัสผ่านแล้ว กรุณาตรวจอีเมล (รวมถึงกล่องสแปม)", "ok");
    } catch (err) { setMsg($("#auth-msg"), errText(err)); }
  });
});

// ---------- หน้ายืนยันอีเมล ----------
$("#verify-check").addEventListener("click", (e) => {
  withBusy(e.target, async () => {
    await auth.currentUser.reload();
    if (auth.currentUser.emailVerified) showForUser(auth.currentUser);
    else setMsg($("#verify-msg"), "ยังไม่พบการยืนยัน ลองกดลิงก์ในอีเมลก่อนนะ");
  });
});
$("#verify-resend").addEventListener("click", (e) => {
  withBusy(e.target, async () => {
    try {
      await sendEmailVerification(auth.currentUser);
      setMsg($("#verify-msg"), "ส่งอีเมลยืนยันอีกครั้งแล้ว", "ok");
    } catch (err) { setMsg($("#verify-msg"), errText(err)); }
  });
});
$("#verify-logout").addEventListener("click", () => signOut(auth));
$("#side-logout").addEventListener("click", () => signOut(auth));

// ---------- สร้างเมนู + ลงทะเบียน Service Worker ----------
buildNav();
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
}
