/* Service worker — analysis is client-side in the content script. Kept for lifecycle. */
chrome.runtime.onInstalled.addListener(async () => {
  const { installedAt } = await chrome.storage.local.get("installedAt");
  if (!installedAt) await chrome.storage.local.set({ installedAt: Date.now(), checks: 0 });
});
