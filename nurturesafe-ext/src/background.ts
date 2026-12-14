/* Service worker — analysis is client-side in the content script. Kept for lifecycle + sharing. */
chrome.runtime.onInstalled.addListener(async () => {
  const { installedAt } = await chrome.storage.local.get("installedAt");
  if (!installedAt) await chrome.storage.local.set({ installedAt: Date.now(), checks: 0 });
});

/* Focus an already-open WhatsApp Web tab (reusing the user's session) so they land on their chat
 * list and paste the copied card; open one only if none exists. Needs the web.whatsapp.com host
 * permission to see/focus that tab. */
chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type !== "openWhatsApp") return;
  (async () => {
    try {
      const newChat = (tabId: number, delay: number) =>
        setTimeout(() => { void chrome.tabs.sendMessage(tabId, { type: "waNewChat" }).catch(() => {}); }, delay);
      const tabs = await chrome.tabs.query({ url: "*://web.whatsapp.com/*" });
      const tab = tabs[0];
      if (tab?.id != null) {
        await chrome.tabs.update(tab.id, { active: true });
        if (tab.windowId != null) await chrome.windows.update(tab.windowId, { focused: true });
        newChat(tab.id, 350);
      } else {
        const created = await chrome.tabs.create({ url: "https://web.whatsapp.com/" });
        if (created.id != null) {
          // wait for WhatsApp Web to load before opening its New-chat picker
          const id = created.id;
          const onDone = (tid: number, info: chrome.tabs.TabChangeInfo) => {
            if (tid === id && info.status === "complete") {
              chrome.tabs.onUpdated.removeListener(onDone);
              newChat(id, 1800);
            }
          };
          chrome.tabs.onUpdated.addListener(onDone);
        }
      }
      sendResponse({ ok: true });
    } catch {
      sendResponse({ ok: false });
    }
  })();
  return true; // keep the message channel open for the async reply
});
