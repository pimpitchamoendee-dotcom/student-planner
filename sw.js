// Service Worker: ทำให้เปิดแอปได้เร็วและติดตั้งลงหน้าจอโฮมได้
// เปลี่ยนเลขเวอร์ชันนี้ทุกครั้งที่แก้ไฟล์ เพื่อให้มือถือโหลดไฟล์ใหม่
const CACHE = "student-planner-v3";
const SHELL = ["./", "./index.html", "./style.css", "./app.js", "./firebase-config.js", "./config.js", "./util.js", "./api.js", "./ui.js", "./views.js", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

// ไฟล์ของเราเอง: ลองโหลดจากเน็ตก่อน ถ้าไม่มีเน็ตค่อยใช้ของที่เก็บไว้
self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return; // ปล่อยคำขอไป Firebase/Google ตามปกติ

  e.respondWith(
    fetch(req)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy));
        return res;
      })
      .catch(() => caches.match(req).then((r) => r || caches.match("./index.html")))
  );
});
