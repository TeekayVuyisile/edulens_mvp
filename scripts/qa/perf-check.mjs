// Performance on a slow phone: loads key pages of the production build with
// Lighthouse's mobile throttling (Slow 4G: 150 ms round trip, 1.6 Mbps down,
// 750 kbps up, and a 4× slower CPU) and an empty cache, then a second time
// with the cache warm.
//
// It isn't part of either npm project; run it from a scratch folder:
//   1. npm i playwright@1.55.0 && npx playwright install chromium
//   2. backend:  npm run seed:demo -- --reset
//                PORT=5055 DEMO_LOGIN=true RATE_LIMIT_MAX=5000 npm start
//      frontend: VITE_API_URL= npx vite build
//                API_PROXY_TARGET=http://127.0.0.1:5055 npx vite preview --port 5289
//   3. BASE_URL=http://localhost:5289 node <repo>/scripts/qa/perf-check.mjs
//
// The API runs locally, so the times show the app itself; on the free hosting a
// sleeping API adds up to a minute to the first request (the app says so).

import { chromium } from 'playwright';

const BASE = process.env.BASE_URL || 'http://localhost:5289';

const token = async (account) => {
  const res = await fetch(`${BASE}/api/auth/demo-login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ account }),
  });
  return (await res.json()).data.token;
};

const PAGES = [
  { name: 'Sign-in page', path: '/login', ready: { role: 'heading', name: 'Sign in' } },
  { name: 'Teacher dashboard', path: '/dashboard', account: 'teacher', ready: { role: 'heading', name: /Good (morning|afternoon|evening)/ } },
  { name: 'Teacher marks entry', path: 'assessment', account: 'teacher', ready: { role: 'heading', name: 'Reading for meaning' } },
  { name: 'Parent child progress', path: 'child', account: 'parent', ready: { role: 'heading', name: /Amahle/ } },
];

const browser = await chromium.launch();
const rows = [];

for (const spec of PAGES) {
  const auth = spec.account ? await token(spec.account) : null;
  let path = spec.path;
  if (path === 'assessment') {
    const res = await fetch(`${BASE}/api/teacher/assessments?search=Reading for meaning`, { headers: { Authorization: `Bearer ${auth}` } });
    const list = (await res.json()).data.assessments;
    path = `/teacher/assessments/${list.find((a) => a.assessment_name === 'Reading for meaning').assessment_id}`;
  } else if (path === 'child') {
    const res = await fetch(`${BASE}/api/parent/children`, { headers: { Authorization: `Bearer ${auth}` } });
    path = `/parent/children/${(await res.json()).data.children.find((c) => c.first_name === 'Amahle').learner_id}`;
  }

  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true });
  if (auth) await context.addInitScript((t) => localStorage.setItem('token', t), auth);
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 150,
    downloadThroughput: (1.6 * 1024 * 1024) / 8,
    uploadThroughput: (750 * 1024) / 8,
  });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });

  for (const visit of ['cold', 'warm']) {
    let bytes = 0;
    const onResponse = (r) => r.request().resourceType() !== 'fetch' && r.request().resourceType() !== 'xhr' && r.body().then((b) => (bytes += b.length), () => {});
    page.on('response', onResponse);
    const start = Date.now();
    await page.goto(`${BASE}${path}`, { waitUntil: 'commit' });
    await page.getByRole(spec.ready.role, { name: spec.ready.name }).first().waitFor({ timeout: 60000 });
    const ready = Date.now() - start;
    await page.waitForLoadState('networkidle');
    const paint = await page.evaluate(
      () =>
        new Promise((resolve) => {
          const fcp = performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? null;
          let lcp = null;
          new PerformanceObserver((list) => {
            lcp = list.getEntries().at(-1).startTime;
          }).observe({ type: 'largest-contentful-paint', buffered: true });
          setTimeout(() => resolve({ fcp, lcp }), 200);
        })
    );
    page.off('response', onResponse);
    rows.push({
      page: spec.name,
      visit,
      'first paint (s)': (paint.fcp / 1000).toFixed(1),
      'largest paint (s)': paint.lcp ? (paint.lcp / 1000).toFixed(1) : '-',
      'usable (s)': (ready / 1000).toFixed(1),
      'files, uncompressed (KB)': Math.round(bytes / 1024),
    });
  }
  await context.close();
}

await browser.close();
console.table(rows);
