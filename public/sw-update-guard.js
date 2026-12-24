// Imported by the generated Workbox worker. Activation is never requested by
// background checks. Only a user's explicit confirmation can send this message.
self.addEventListener("message", (event) => {
  // The generated prompt worker also accepts the generic Workbox message;
  // disable that shortcut so all explicit activations pass through this guard.
  if (event.data?.type === "SKIP_WAITING") {
    event.stopImmediatePropagation();
    return;
  }
  if (event.data?.type !== "IDD_APPLY_UPDATE" || !event.ports?.[0]) return;
  const reply = event.ports[0];
  event.waitUntil(
    (async () => {
      try {
        const scope = new URL(self.registration.scope);
        const clients = (
          await self.clients.matchAll({
            type: "window",
            includeUncontrolled: true,
          })
        ).filter((client) => {
          const url = new URL(client.url);
          return (
            url.origin === scope.origin &&
            url.pathname.startsWith(scope.pathname)
          );
        });
        if (
          !event.source?.id ||
          !clients.some((client) => client.id === event.source.id)
        ) {
          reply.postMessage({ ok: false, reason: "source" });
          return;
        }
        if (clients.some((client) => client.id !== event.source.id)) {
          reply.postMessage({ ok: false, reason: "other-tabs" });
          return;
        }
        // Workbox only prunes its old precache on activation, not installation.
        // Refuse activation while another tab may still be running old chunks.
        await self.skipWaiting();
        reply.postMessage({ ok: true });
      } catch {
        reply.postMessage({ ok: false, reason: "worker-error" });
      } finally {
        reply.close();
      }
    })(),
  );
});
