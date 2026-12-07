const CACHE_NAME = "twd-ops-v3";
const APP_SHELL = [
  "./",
  "./index.html",
  "./admin_twd.html",
  "./atencion_twd.html",
  "./cuidadores_twd.html",
  "./paseadores_twd.html",
  "./traslados_twd.html",
  "./manifest.json",
  "./icon-192.png",
  "./icon-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.allSettled(
        APP_SHELL.map((url) => cache.add(new Request(url, { mode: url.startsWith("http") ? "no-cors" : "same-origin" })))
      );
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = req.url || "";
  if (url.includes("script.google.com") || url.includes("googleusercontent.com") || url.includes("onesignal.com")) return;

  if (req.mode === "navigate" || (req.headers.get("accept") || "").includes("text/html")) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
          return res;
        })
        .catch(() => caches.match(req).then((r) => r || caches.match("./index.html") || caches.match("./cuidadores_twd.html")))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => {
      const net = fetch(req).then((res) => {
        if (res && (res.status === 200 || res.type === "opaque")) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      }).catch(() => cached);
      return cached || net;
    })
  );
});

// ==================== WEB PUSH NOTIFICATIONS ====================
self.addEventListener("push", (event) => {
  let data = { title: "Veli · The Walking Dog", body: "Tienes una nueva alerta operativa.", url: "./cuidadores_twd.html" };
  try {
    if (event.data) {
      const parsed = event.data.json();
      data = Object.assign(data, parsed);
    }
  } catch (e) {
    if (event.data) data.body = event.data.text();
  }
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: "./icon-192.png",
      badge: "./icon-192.png",
      vibrate: [200, 100, 200],
      data: { url: data.url || "./cuidadores_twd.html" },
      tag: data.tag || "twd-alert"
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || "./cuidadores_twd.html";
  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if (client.url.includes("cuidadores_twd") || client.url.includes("paseadores_twd")) {
          return client.focus();
        }
      }
      return clients.openWindow(targetUrl);
    })
  );
});
