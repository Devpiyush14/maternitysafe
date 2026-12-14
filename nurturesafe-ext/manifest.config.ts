import { defineManifest } from "@crxjs/vite-plugin";
import pkg from "./package.json";

export default defineManifest({
  manifest_version: 3,
  name: "NurtureSafe — Pregnancy-Safe Ingredient Check",
  version: pkg.version,
  description:
    "Gentle, instant pregnancy & nursing ingredient safety checks on any product page. Works offline. Not medical advice.",
  icons: {
    "16": "public/icons/icon16.png",
    "32": "public/icons/icon32.png",
    "48": "public/icons/icon48.png",
    "128": "public/icons/icon128.png",
  },
  action: {
    default_popup: "index.html",
    default_title: "NurtureSafe",
    default_icon: {
      "16": "public/icons/icon16.png",
      "32": "public/icons/icon32.png",
      "48": "public/icons/icon48.png",
      "128": "public/icons/icon128.png",
    },
  },
  permissions: ["activeTab", "storage"],
  // Only to find & focus an already-open WhatsApp Web tab for sharing (no broad "tabs" permission).
  host_permissions: ["*://web.whatsapp.com/*"],
  background: {
    service_worker: "src/background.ts",
    type: "module",
  },
  content_scripts: [
    {
      matches: ["http://*/*", "https://*/*"],
      js: ["src/content/content.ts"],
      run_at: "document_idle",
    },
  ],
});
