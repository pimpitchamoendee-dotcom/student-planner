// ===== Student Planner : app.js =====
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getAuth, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword,
  signOut, sendEmailVerification, sendPasswordResetEmail, updateProfile
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { firebaseConfig } from "./firebase-config.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
auth.languageCode = "th"; // อีเมลที่ Firebase ส่งจะเป็นภาษาไทย

// ---------- ตัวช่วยเล็ก ๆ ----------
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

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

// ---------- ไอคอน (SVG) ----------
const ICONS = {
  home: '<path d="M3 11l9-8 9 8v9a2 2 0 0 1-2 2h-4v-6H9v6H5a2 2 0 0 1-2-2z"/>',
  book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
  tasks: '<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="3"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5M21 12H9"/>'
};
const icon = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[n]}</svg>`;

// ---------- หน้าต่าง ๆ ในแอป ----------
const NAV = [
  { key: "dashboard", label: "หน้าหลัก", icon: "home" },
  { key: "subjects", label: "รายวิชา", icon: "book" },
  { key: "tasks", label: "งาน", icon: "tasks" },
  { key: "calendar", label: "ปฏิทิน", icon: "calendar" },
  { key: "settings", label: "โปรไฟล์", icon: "user" }
];

let deferredInstall = null;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredInstall = e;
  if (location.hash.slice(1) === "dashboard" || !location.hash) route();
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

const PAGES = {
  dashboard() {
    const user = auth.currentUser;
    const name = esc(user.displayName || user.email.split("@")[0]);
    return `
      <section class="card hero"><h2>สวัสดี ${name} 👋</h2><p>ยินดีต้อนรับสู่ Student Planner</p></section>
      <section class="stats">
        <div class="stat s1"><b>0</b><span>งานทั้งหมด</span></div>
        <div class="stat s2"><b>0</b><span>ครบกำหนดวันนี้</span></div>
        <div class="stat s3"><b>0</b><span>ใกล้ถึงกำหนด</span></div>
        <div class="stat s4"><b>0</b><span>รายวิชา</span></div>
      </section>
      ${installCard()}
      <section class="card"><h2>งานที่ใกล้ถึงกำหนดส่ง</h2><p>ยังไม่มีข้อมูล (จะเชื่อมกับ Google Sheets ในขั้นถัดไป)</p></section>`;
  },
  subjects() { return placeholder("📖", "รายวิชา", "ส่วนเพิ่ม/แก้ไข/ลบรายวิชา จะมาในขั้นที่ 4"); },
  tasks() { return placeholder("✅", "งาน", "ส่วนจัดการงานและกำหนดส่ง จะมาในขั้นที่ 4"); },
  calendar() { return placeholder("🗓️", "ปฏิทิน", "ปฏิทินรายเดือน จะมาในขั้นที่ 4"); },
  settings() {
    const u = auth.currentUser;
    return `
      <section class="card">
        <h2>ข้อมูลสมาชิก</h2>
        <div class="row"><span>ชื่อ</span><span>${esc(u.displayName || "-")}</span></div>
        <div class="row"><span>อีเมล</span><span>${esc(u.email)}</span></div>
        <div class="row"><span>สถานะอีเมล</span><span>${u.emailVerified ? "ยืนยันแล้ว ✅" : "ยังไม่ยืนยัน"}</span></div>
      </section>
      ${installCard()}
      <button class="btn danger" id="settings-logout" type="button">ออกจากระบบ</button>`;
  }
};
const TITLES = { dashboard: "หน้าหลัก", subjects: "รายวิชา", tasks: "งาน", calendar: "ปฏิทิน", settings: "โปรไฟล์" };

function placeholder(emoji, title, text) {
  return `<section class="card placeholder"><div class="big-emoji">${emoji}</div><h2>${title}</h2><p>${text}</p></section>`;
}

function buildNav() {
  const html = NAV.map((n) => `<a class="nav-item" href="#${n.key}" data-key="${n.key}"><span class="ico">${icon(n.icon)}</span><span>${n.label}</span></a>`).join("");
  $("#side-nav").innerHTML = html;
  $("#bottom-nav").innerHTML = html;
  $$("[data-icon]").forEach((el) => (el.innerHTML = icon(el.dataset.icon)));
}

function route() {
  if (!auth.currentUser || $("#app-view").hidden) return;
  let key = location.hash.slice(1);
  if (!PAGES[key]) key = "dashboard";
  $("#page-title").textContent = TITLES[key];
  $("#page").innerHTML = PAGES[key]();
  $$(".nav-item[data-key]").forEach((a) => a.classList.toggle("active", a.dataset.key === key));
  window.scrollTo(0, 0);

  $("#install-btn")?.addEventListener("click", async () => {
    deferredInstall.prompt();
    await deferredInstall.userChoice;
    deferredInstall = null;
    route();
  });
  $("#settings-logout")?.addEventListener("click", () => signOut(auth));
}
window.addEventListener("hashchange", route);

// ---------- สลับหน้าจอหลัก ----------
function show(view) {
  $("#splash").hidden = true;
  $("#auth-view").hidden = view !== "auth";
  $("#verify-view").hidden = view !== "verify";
  $("#app-view").hidden = view !== "app";
}

function showForUser(user) {
  if (!user) return show("auth");
  if (!user.emailVerified) {
    $("#verify-email").textContent = user.email;
    setMsg($("#verify-msg"), "");
    return show("verify");
  }
  const initial = (user.displayName || user.email || "?").trim().charAt(0).toUpperCase();
  $("#top-avatar").textContent = initial;
  show("app");
  route();
}

onAuthStateChanged(auth, showForUser);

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
