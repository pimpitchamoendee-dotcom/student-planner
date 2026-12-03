// ตัวเชื่อมกับระบบหลังบ้าน (Google Apps Script)
import { API_URL } from "./config.js";

export class ApiError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

const MESSAGES = {
  unauthorized: "เซสชันหมดอายุ กรุณาออกจากระบบแล้วเข้าสู่ระบบใหม่",
  email_not_verified: "ยังไม่ได้ยืนยันอีเมล",
  not_found: "ไม่พบข้อมูลนี้ (อาจถูกลบไปแล้ว)",
  invalid_input: "ข้อมูลไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง",
  limit_reached: "จำนวนข้อมูลเต็มขีดจำกัดแล้ว",
  not_setup: "ระบบหลังบ้านยังไม่พร้อม (ยังไม่ได้รันฟังก์ชัน setup ใน Apps Script)",
  network: "เชื่อมต่อระบบหลังบ้านไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่",
  server_error: "ระบบหลังบ้านขัดข้อง กรุณาลองใหม่อีกครั้ง"
};
export const errMsg = (e) => MESSAGES[e && e.code] || MESSAGES.server_error;

// ฟังก์ชันขอบัตรประจำตัว (ID token) จะถูกตั้งจาก app.js
let getToken = async () => {
  throw new ApiError("unauthorized");
};
export const setTokenGetter = (fn) => {
  getToken = fn;
};

async function send(token, action, data) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 30000);
  try {
    // ใช้ text/plain เพื่อให้เป็น "คำขอแบบง่าย" ไม่ต้องผ่าน CORS preflight (Apps Script ไม่รองรับ)
    const res = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ token, action, data }),
      signal: ctrl.signal
    });
    return await res.json();
  } catch (e) {
    throw new ApiError("network");
  } finally {
    clearTimeout(timer);
  }
}

export async function api(action, data = {}) {
  let res = await send(await getToken(false), action, data);
  if (!res.ok && res.error === "unauthorized") {
    // บัตรอาจหมดอายุ ขอใบใหม่แล้วลองอีกครั้งเดียว
    res = await send(await getToken(true), action, data);
  }
  if (!res.ok) throw new ApiError(res.error || "server_error");
  return res.data;
}
