// Accessibility audit: runs axe-core (WCAG 2.0/2.1 A and AA rules) on every main
// page for each role, at desktop and phone widths, plus a few dialogs.
//
// It isn't part of either npm project; run it from a scratch folder:
//   1. npm i playwright@1.55.0 @axe-core/playwright@4.10.2 && npx playwright install chromium
//   2. backend:  npm run seed:demo -- --reset
//                PORT=5055 DEMO_LOGIN=true RATE_LIMIT_MAX=5000 npm start
//      frontend: VITE_API_URL= API_PROXY_TARGET=http://127.0.0.1:5055 npx vite --port 5288
//   3. node <repo>/scripts/qa/a11y-audit.mjs [out.json]
//      (BASE_URL defaults to http://localhost:5288; the super admin signs in with
//       SUPER_ADMIN_EMAIL / SUPER_ADMIN_PASSWORD, else the development account.)

import fs from 'node:fs';
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';

const BASE = process.env.BASE_URL || 'http://localhost:5288';
const OUT = process.argv[2];
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
const WIDTHS = [1366, 390];

const api = async (path, { token, method = 'GET', body } = {}) => {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${json.message}`);
  return json.data;
};

const demoToken = async (account) => (await api('/api/auth/demo-login', { method: 'POST', body: { account } })).token;
const superAdminToken = async () =>
  (
    await api('/api/auth/login', {
      method: 'POST',
      body: {
        email: process.env.SUPER_ADMIN_EMAIL || 'superadmin@edulens.com',
        password: process.env.SUPER_ADMIN_PASSWORD || 'Admin123!',
      },
    })
  ).token;

/** The pages to audit per role, with real ids from the demo school. */
const plan = async () => {
  const teacher = await demoToken('teacher');
  const admin = await demoToken('school_admin');
  const parent = await demoToken('parent');
  const superAdmin = await superAdminToken();

  const [tClasses, tAssessments, aClasses, aLearners, children, tConversations, pAnnouncements, schools] = await Promise.all([
    api('/api/teacher/classes', { token: teacher }),
    api('/api/teacher/assessments', { token: teacher }),
    api('/api/school-admin/classes', { token: admin }),
    api('/api/school-admin/learners', { token: admin }),
    api('/api/parent/children', { token: parent }),
    api('/api/messages/conversations', { token: teacher }),
    api('/api/messages/announcements', { token: parent }),
    api('/api/super-admin/schools', { token: superAdmin }),
  ]);
  const literacyForms = await api('/api/super-admin/literacy/forms', { token: superAdmin });
  const literacyActivities = await api('/api/super-admin/literacy/activities', { token: superAdmin });
  const tClass = tClasses.classes[0].class_id;
  const tLearner = (await api(`/api/teacher/classes/${tClass}`, { token: teacher })).learners[0].learner_id;
  // A class with reading results (the demo has them for Grades 1–3).
  let reading;
  for (const c of tClasses.classes) {
    const { assessments } = await api(`/api/teacher/literacy/assessments?class_id=${c.class_id}`, { token: teacher });
    if (assessments.length) {
      reading = { classId: c.class_id, sitting: assessments[0] };
      break;
    }
  }

  const library = await api('/api/teacher/worksheets/library', { token: teacher });
  const setSheet = library.worksheets.find((w) => w.set_id);

  return [
    { role: 'public', token: null, pages: ['/login', '/forgot-password', '/reset-password?token=example', '/privacy'] },
    {
      role: 'teacher',
      token: teacher,
      pages: [
        '/dashboard',
        '/teacher/classes',
        `/teacher/classes/${tClass}`,
        `/teacher/classes/${tClass}/marks`,
        '/teacher/assessments',
        `/teacher/assessments/${tAssessments.assessments[0].assessment_id}`,
        `/teacher/learners/${tLearner}`,
        `/teacher/learners/${tLearner}/marks`,
        `/teacher/learners/${tLearner}/reading`,
        `/teacher/learners/${tLearner}/pathway`,
        `/teacher/learners/${tLearner}/report`,
        `/teacher/learners/${tLearner}/details`,
        '/teacher/worksheets',
        '/teacher/worksheets/new',
        '/teacher/worksheets/sets/new',
        `/teacher/worksheets/sets/${setSheet.set_id}`,
        `/teacher/worksheets/${setSheet.worksheet_id}/do`,
        '/teacher/activities',
        `/teacher/activities/${literacyActivities.activities[0].activity_id}`,
        '/teacher/messages',
        `/teacher/messages/${tConversations.conversations[0].conversation_id}`,
        '/profile',
        '/profile/password',
        `/teacher/classes/${reading.classId}/reading`,
        `/teacher/classes/${reading.classId}/progress`,
        `/teacher/classes/${reading.classId}/groups`,
        `/teacher/literacy/assess/${reading.sitting.learner_id}`,
        `/teacher/learners/${reading.sitting.learner_id}`,
        `/teacher/literacy/results/${reading.sitting.literacy_assessment_id}`,
        `/teacher/literacy/forms/${reading.sitting.form_id}/sheet`,
      ],
      dialogs: [
        { page: '/teacher/messages', button: /New message/ },
        { page: `/teacher/classes/${reading.classId}/groups`, button: /New group/ },
      ],
    },
    {
      role: 'school_admin',
      token: admin,
      pages: [
        '/dashboard',
        '/school-admin/classes',
        `/school-admin/classes/${aClasses.classes[0].class_id}`,
        '/school-admin/teachers',
        '/school-admin/learners',
        `/school-admin/learners/${aLearners.learners[0].learner_id}`,
        `/school-admin/learners/${aLearners.learners[0].learner_id}/details`,
        '/school-admin/reports',
        '/school-admin/reports/classes',
        '/school-admin/reports/subjects',
        '/school-admin/reports/support',
        '/school-admin/reports/reading',
        '/school-admin/year-end',
        '/school-admin/year-end/decisions',
        '/school-admin/year-end/review',
        '/school-admin/privacy',
        '/school-admin/privacy/officer',
        '/school-admin/privacy/records',
        `/school-admin/classes/${reading.classId}`,
        `/school-admin/classes/${reading.classId}/reading`,
        `/school-admin/classes/${reading.classId}/progress`,
        `/school-admin/classes/${reading.classId}/groups`,
        `/school-admin/learners/${reading.sitting.learner_id}`,
        `/school-admin/literacy/results/${reading.sitting.literacy_assessment_id}`,
        '/school-admin/messages?tab=announcements',
      ],
      dialogs: [
        { page: '/school-admin/learners', button: /Add learner/ },
        { page: '/school-admin/messages', button: /New announcement/ },
      ],
    },
    {
      role: 'parent',
      token: parent,
      pages: [
        '/dashboard',
        `/parent/children/${children.children[0].learner_id}`,
        `/parent/children/${children.children[0].learner_id}/subjects`,
        `/parent/children/${children.children[0].learner_id}/reading`,
        `/parent/children/${children.children[0].learner_id}/phonics`,
        `/parent/children/${children.children[0].learner_id}/report`,
        `/parent/children/${children.children[0].learner_id}/comments`,
        '/parent/messages',
        `/parent/announcements/${pAnnouncements.announcements[0].announcement_id}`,
        '/parent/privacy',
      ],
    },
    {
      role: 'super_admin',
      token: superAdmin,
      pages: [
        '/dashboard',
        '/super-admin/schools',
        `/super-admin/schools/${schools.schools[0].school_id}`,
        `/super-admin/schools/${schools.schools[0].school_id}/admins`,
        `/super-admin/schools/${schools.schools[0].school_id}/curricula`,
        '/super-admin/curricula',
        '/super-admin/users',
        '/super-admin/literacy',
        '/super-admin/literacy?tab=benchmarks',
        '/super-admin/literacy?tab=activities',
        `/super-admin/literacy/forms/${literacyForms.forms[0].form_id}`,
      ],
      dialogs: [
        { page: '/super-admin/literacy', button: /New form/ },
        { page: '/super-admin/literacy?tab=activities', button: /New activity/ },
        { page: '/super-admin/literacy?tab=benchmarks', button: /Oral reading fluency, term 4/ },
      ],
    },
  ];
};

const browser = await chromium.launch();
const results = [];

for (const { role, token, pages, dialogs = [] } of await plan()) {
  for (const width of WIDTHS) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
    if (token) await context.addInitScript((t) => localStorage.setItem('token', t), token);
    const page = await context.newPage();

    const audit = async (name) => {
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(500);
      const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      results.push({
        role,
        width,
        page: name,
        overflow,
        violations: violations.map((v) => ({
          id: v.id,
          impact: v.impact,
          help: v.help,
          nodes: v.nodes.map((n) => n.target.join(' ')).slice(0, 5),
        })),
      });
    };

    for (const path of pages) {
      await page.goto(`${BASE}${path}`);
      await audit(path);
    }
    for (const dialog of dialogs) {
      await page.goto(`${BASE}${dialog.page}`);
      await page.waitForLoadState('networkidle');
      await page.getByRole('button', { name: dialog.button }).first().click();
      await page.getByRole('dialog').waitFor();
      await audit(`${dialog.page} → dialog "${dialog.button.source}"`);
    }
    await context.close();
  }
}
await browser.close();

const failing = results.filter((r) => r.violations.length || r.overflow > 0);
console.log(`Audited ${results.length} page views (${new Set(results.map((r) => r.page)).size} pages × ${WIDTHS.join('/')}px).`);
console.log(failing.length ? `${failing.length} with problems:` : 'No WCAG A/AA violations and no horizontal scrolling.');
for (const r of failing) {
  console.log(`- ${r.role} ${r.page} @${r.width}px${r.overflow > 0 ? ` (scrolls sideways by ${r.overflow}px)` : ''}`);
  for (const v of r.violations) console.log(`    ${v.impact} ${v.id}: ${v.help} → ${v.nodes.join(' | ')}`);
}
if (OUT) fs.writeFileSync(OUT, JSON.stringify(results, null, 2));
