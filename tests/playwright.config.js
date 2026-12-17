import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: ".", timeout: 45000, retries: 1, workers: 2, reporter: "list",
  use: { baseURL: "http://127.0.0.1:8133", locale: "fr-FR", timezoneId: "Europe/Paris", reducedMotion: "reduce", serviceWorkers: "block", 
    // toute sortie vers internet est coupée : le robot ne peut pas toucher aux vraies données
    launchOptions: { args: ["--proxy-server=http://127.0.0.1:9"], ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}) } },
  projects: [
    { name: "telephone", use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
    { name: "ordinateur", use: { viewport: { width: 1280, height: 850 } } },
  ],
  webServer: { command: "python3 -m http.server 8133 --bind 127.0.0.1 --directory ..", url: "http://127.0.0.1:8133/index.html", reuseExistingServer: true, stderr: "ignore" },
});
