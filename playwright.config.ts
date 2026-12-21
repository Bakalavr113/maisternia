import { defineConfig } from '@playwright/test'; import fs from 'node:fs';
// Без завантаженого Chromium беремо системний Chrome, якщо він є (CI ставить свій).
const chrome = process.env.PW_CHROME || (!process.env.CI && fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined);
// Екрани перевіряємо на зібраному файлі dist/index.html: саме його отримує власник.
export default defineConfig({ testDir: 'tests/e2e', timeout: 60000, retries: process.env.CI ? 1 : 0, reporter: process.env.CI ? 'github' : 'list', outputDir: '.test-out/e2e',
  use: { launchOptions: { executablePath: chrome, args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] }, viewport: { width: 1340, height: 1000 } } });
