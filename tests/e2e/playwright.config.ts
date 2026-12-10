import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: ".",
  workers: 1,
  use: { baseURL: "http://127.0.0.1:3104", permissions: ["clipboard-read", "clipboard-write"] },
  projects: [
    { name: "390px", use: { browserName: "chromium", viewport: { width: 390, height: 844 } } },
    { name: "1320px", use: { browserName: "chromium", viewport: { width: 1320, height: 900 } } },
  ],
  webServer: {
    command: "npm run start -w web -- --port 3104",
    cwd: new URL("../../", import.meta.url).pathname,
    url: "http://127.0.0.1:3104",
  },
});
