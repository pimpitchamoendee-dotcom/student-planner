// หน้าต่างป๊อปอัป ข้อความแจ้งเตือนสั้น ๆ และกล่องยืนยัน
import { esc } from "./util.js";

export function toast(msg, type = "ok") {
  let box = document.getElementById("toasts");
  if (!box) {
    box = document.createElement("div");
    box.id = "toasts";
    box.setAttribute("aria-live", "polite");
    document.body.appendChild(box);
  }
  const el = document.createElement("div");
  el.className = "toast " + type;
  el.textContent = msg;
  box.appendChild(el);
  setTimeout(() => el.remove(), type === "error" ? 5000 : 2600);
}

// ซ้อนได้หลายชั้น (เช่น กล่องยืนยันลบ ทับบนฟอร์ม)
const stack = [];

function syncBody() {
  document.body.classList.toggle("modal-open", stack.length > 0);
}

export function openModal({ title, body }) {
  const back = document.createElement("div");
  back.className = "modal-back";
  back.innerHTML = `
    <div class="modal" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="modal-head"><h2>${esc(title)}</h2><button class="icon-btn" type="button" data-close aria-label="ปิด">✕</button></div>
      <div class="modal-body">${body}</div>
    </div>`;
  const handle = { el: back, onClose: null };
  handle.close = () => {
    const i = stack.indexOf(handle);
    if (i < 0) return;
    stack.splice(i, 1);
    back.remove();
    syncBody();
    if (handle.onClose) handle.onClose();
  };
  back.addEventListener("mousedown", (e) => {
    if (e.target === back) handle.close();
  });
  back.addEventListener("click", (e) => {
    if (e.target.closest("[data-close]")) handle.close();
  });
  document.body.appendChild(back);
  stack.push(handle);
  syncBody();
  const first = back.querySelector("input:not([type=radio]):not([type=checkbox]), textarea, select");
  if (first && !matchMedia("(pointer: coarse)").matches) first.focus();
  return handle;
}

export function closeTopModal() {
  const top = stack[stack.length - 1];
  if (top) top.close();
  return !!top;
}

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && closeTopModal()) e.preventDefault();
});

export function confirmDialog({ title, message, okText = "ตกลง", danger = false }) {
  return new Promise((resolve) => {
    let answered = false;
    const m = openModal({
      title,
      body: `<p class="confirm-text">${esc(message)}</p>
        <div class="form-actions">
          <span class="grow"></span>
          <button class="btn ghost" type="button" data-close>ยกเลิก</button>
          <button class="btn ${danger ? "danger-solid" : "primary"}" type="button" data-ok>${esc(okText)}</button>
        </div>`
    });
    m.onClose = () => {
      if (!answered) resolve(false);
    };
    m.el.querySelector("[data-ok]").addEventListener("click", () => {
      answered = true;
      resolve(true);
      m.close();
    });
  });
}
