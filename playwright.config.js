import { defineConfig, devices } from '@playwright/test';

// Testes de ponta a ponta: abrem a agenda num navegador de verdade e usam como uma pessoa usaria.
// O banco é simulado (e2e/supabase-falso.js), então os testes não precisam de internet nem de senha real.
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: 'http://127.0.0.1:4173',
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    launchOptions: process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {},
  },
  projects: [
    { name: 'computador', use: { ...devices['Desktop Chrome'] } },
    { name: 'celular', use: { ...devices['Pixel 7'] } },
    // iPhone com o motor do Safari (WebKit). Roda no GitHub; no computador, com WEBKIT=1.
    ...(process.env.CI || process.env.WEBKIT ? [{ name: 'iphone-safari', use: { ...devices['iPhone 13'] } }] : []),
  ],
  webServer: {
    command: 'node scripts/servidor.mjs',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: !process.env.CI,
  },
});
