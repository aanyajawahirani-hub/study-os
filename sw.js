self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (event) { event.waitUntil(self.clients.claim()); });
self.addEventListener("push", function (event) {
  const fallback = { title: "StudyOS", body: "Time to lock in.", url: "/app/" };
  let data = fallback;
  try { data = Object.assign({}, fallback, event.data.json()); } catch (_) {}
  event.waitUntil(self.registration.showNotification(data.title, {
    body: data.body, icon: "/icon.svg", badge: "/icon.svg", data: { url: data.url },
  }));
});
self.addEventListener("notificationclick", function (event) {
  event.notification.close();
  event.waitUntil((async function () {
    let target = "/app/";
    try {
      const requested = new URL((event.notification.data && event.notification.data.url) || "/app/", self.location.origin);
      if (requested.origin === self.location.origin) target = requested.pathname + requested.search + requested.hash;
    } catch (_) {}
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of windows) {
      if ("focus" in client) {
        if ("navigate" in client) await client.navigate(target);
        return client.focus();
      }
    }
    return self.clients.openWindow(target);
  })());
});
