// End-to-end smoke run of the manual test scripts (docs/testing/manual-test-scripts.md)
// in a real browser, against the demo school. Each scenario prints PASS or FAIL
// with its test id. It changes demo data, so reset the demo school afterwards.
//
// It isn't part of either npm project; run it from a scratch folder:
//   1. npm i playwright@1.55.0 && npx playwright install chromium
//   2. backend:  npm run seed:demo -- --reset
//                PORT=5055 DEMO_LOGIN=true RATE_LIMIT_MAX=5000 npm start
//      frontend: VITE_API_URL= npx vite build
//                API_PROXY_TARGET=http://127.0.0.1:5055 npx vite preview --port 5289
//   3. BASE_URL=http://localhost:5289 node <repo>/scripts/qa/smoke.mjs
//   4. backend:  npm run seed:demo -- --reset

import { chromium } from 'playwright';

const BASE = process.env.BASE_URL || 'http://localhost:5289';
const SUPER = {
  email: process.env.SUPER_ADMIN_EMAIL || 'superadmin@edulens.com',
  password: process.env.SUPER_ADMIN_PASSWORD || 'Admin123!',
};
const stamp = Date.now().toString().slice(-5);

const browser = await chromium.launch();
const results = [];
let current; // the page in use, for a screenshot when a scenario fails
const SHOTS = process.env.SHOTS_DIR;

/** Chooses the option whose text matches `pattern` (selectOption only takes exact labels). */
const pick = async (select, pattern) => {
  const label = (await select.locator('option').allInnerTexts()).find((text) => pattern.test(text));
  if (!label) throw new Error(`no option matching ${pattern}`);
  await select.selectOption({ label });
};

/** A fresh browser session (phone-sized if asked). */
const session = async ({ phone = false } = {}) => {
  const context = await browser.newContext({
    viewport: phone ? { width: 390, height: 844 } : { width: 1366, height: 900 },
    acceptDownloads: true,
    reducedMotion: 'reduce',
  });
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  current = page;
  return page;
};

const demo = async (page, role) => {
  await page.goto(`${BASE}/login`);
  await page.getByRole('button', { name: new RegExp(`Sign in as the demo ${role}`) }).click();
  await page.waitForURL('**/dashboard');
};

const run = async (id, title, fn) => {
  const started = Date.now();
  try {
    await fn();
    results.push({ id, title, result: 'PASS', seconds: ((Date.now() - started) / 1000).toFixed(1) });
  } catch (error) {
    if (SHOTS && current && !current.isClosed()) await current.screenshot({ path: `${SHOTS}/${id}.png`, fullPage: true }).catch(() => {});
    results.push({ id, title, result: 'FAIL', seconds: ((Date.now() - started) / 1000).toFixed(1), error: error.message.split('\n')[0] });
  }
};

const expectVisible = async (locator) => locator.first().waitFor({ state: 'visible' });

// ---- Signing in ---------------------------------------------------------------

await run('A-01', 'Sign in with email and password', async () => {
  const page = await session();
  await page.goto(`${BASE}/login`);
  await page.getByLabel('Email address').fill(SUPER.email);
  await page.getByLabel('Password', { exact: true }).fill(SUPER.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.waitForURL('**/dashboard');
  await page.context().close();
});

await run('A-02', 'A wrong password is refused with a clear message', async () => {
  const page = await session();
  await page.goto(`${BASE}/login`);
  await page.getByLabel('Email address').fill(SUPER.email);
  await page.getByLabel('Password', { exact: true }).fill('not-the-password');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expectVisible(page.getByText(/invalid|incorrect/i));
  if (!page.url().includes('/login')) throw new Error('left the sign-in page');
  await page.context().close();
});

await run('A-03', 'One-click demo sign-in for each role shows the demo banner', async () => {
  for (const role of ['teacher', 'school admin', 'parent']) {
    const page = await session();
    await demo(page, role);
    await expectVisible(page.getByText('Demo school'));
    await page.context().close();
  }
});

await run('A-04', 'Signing out ends the session; protected pages send you to sign in', async () => {
  const page = await session();
  await demo(page, 'teacher');
  // On a desktop the account menu is at the foot of the sidebar.
  await page.getByRole('button', { name: /^Your account:/ }).click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.waitForURL('**/login');
  await page.goto(`${BASE}/teacher/classes`);
  await page.waitForURL('**/login');
  await page.context().close();
});

await run('A-05', 'Forgot password gives the same answer for any email', async () => {
  const page = await session();
  const answer = async (email) => {
    await page.goto(`${BASE}/forgot-password`);
    await page.getByLabel('Email address').fill(email);
    await page.getByRole('button', { name: /send|reset/i }).click();
    const message = page.locator('.el-success-state p').first();
    await message.waitFor();
    return (await message.innerText()).replace(email, '<email>');
  };
  const known = await answer('demo.teacher@example.com');
  const unknown = await answer(`nobody-${stamp}@example.com`);
  if (known !== unknown) throw new Error(`answers differ: "${known}" vs "${unknown}"`);
  await page.context().close();
});

await run('A-06', 'Demo accounts can’t change their password', async () => {
  const page = await session();
  await demo(page, 'teacher');
  await page.goto(`${BASE}/profile/password`);
  await expectVisible(page.getByText(/their password can’t be changed/));
  await page.context().close();
});

// ---- Super admin -----------------------------------------------------------------

await run('S-01', 'Super admin adds a school', async () => {
  const page = await session();
  await page.goto(`${BASE}/login`);
  await page.getByLabel('Email address').fill(SUPER.email);
  await page.getByLabel('Password', { exact: true }).fill(SUPER.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.waitForURL('**/dashboard');
  await page.goto(`${BASE}/super-admin/schools`);
  await page.getByRole('button', { name: /Add (a )?school/ }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('School name').fill(`Smoke Test Primary ${stamp}`);
  await dialog.getByLabel('Contact email').fill(`office${stamp}@smoke.example.com`);
  await dialog.getByLabel('City or town').fill('Kimberley');
  await dialog.getByLabel('Province').selectOption({ index: 1 });
  await dialog.getByRole('button', { name: /Add school|Create|Save/ }).click();
  await expectVisible(page.getByText(`Smoke Test Primary ${stamp}`));
  await page.context().close();
});

// ---- School admin ----------------------------------------------------------------

await run('SA-01', 'Create a class with its language of teaching', async () => {
  const page = await session();
  await demo(page, 'school admin');
  await page.goto(`${BASE}/school-admin/classes`);
  await page.getByRole('button', { name: /Create class/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Create a class' });
  await dialog.getByLabel('Class name').fill(`Grade 2S ${stamp}`);
  await dialog.getByLabel('Grade').selectOption('2');
  await dialog.getByLabel('Language of teaching').selectOption('isiXhosa');
  await dialog.getByRole('button', { name: 'Create class' }).click();
  await expectVisible(page.getByText(/Grade 2 · \d{4} · isiXhosa/));
  await page.context().close();
});

await run('SA-02', 'Add a learner with a home language, placed in a class', async () => {
  const page = await session();
  await demo(page, 'school admin');
  await page.goto(`${BASE}/school-admin/learners`);
  await page.getByRole('button', { name: /Add learner/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Add a learner' });
  await dialog.getByLabel('First name').fill('Smoke');
  await dialog.getByLabel('Last name').fill(`Learner${stamp}`);
  const year = new Date().getFullYear() - 7;
  await dialog.getByLabel('Date of birth').fill(`${year}-05-14`);
  await dialog.getByLabel(/Home language/).selectOption('Setswana');
  await pick(dialog.getByLabel('Class'), /Grade 2A/);
  await dialog.getByRole('button', { name: 'Add learner' }).click();
  await expectVisible(page.getByText(`Learner${stamp}, Smoke`));
  await page.context().close();
});

await run('SA-05', 'Invite a parent from a learner’s record and get a link to share', async () => {
  const page = await session();
  await demo(page, 'school admin');
  await page.goto(`${BASE}/school-admin/learners?search=Bongani`);
  await page.getByText(/Mokoena, Bongani/).first().click();
  await page.getByRole('navigation', { name: /record$/ }).getByRole('link', { name: 'Details & family' }).click();
  await page.getByRole('region', { name: 'Parent portal' }).getByRole('button', { name: /Invite/ }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Email address').fill(`parent${stamp}@example.com`);
  await dialog.getByRole('button', { name: 'Send invitation' }).click();
  const ready = page.getByRole('dialog', { name: 'Invitation ready' });
  await ready.waitFor();
  if (!/invite=1$/.test(await ready.getByLabel(/Invitation link/).inputValue())) throw new Error('no invitation link');
  await page.context().close();
});

await run('SA-08', 'Privacy: record a paper form and download a learner’s data', async () => {
  const page = await session();
  await demo(page, 'school admin');
  await page.goto(`${BASE}/school-admin/learners?search=Amahle`);
  await page.getByText(/Dlamini, Amahle/).first().click();
  await page.getByRole('navigation', { name: /record$/ }).getByRole('link', { name: 'Details & family' }).click();
  const panel = page.getByRole('region', { name: 'Consent' });
  await panel.getByRole('button', { name: /Record a paper form/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Record a paper form' });
  await dialog.getByLabel('About').selectOption('ai_materials');
  await dialog.getByLabel('Agreed', { exact: true }).check();
  await dialog.getByRole('button', { name: 'Record' }).click();
  await expectVisible(page.getByText('Consent recorded'));
  await page.getByRole('button', { name: /More actions for/ }).click();
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('menuitem', { name: 'Download data' }).or(page.getByRole('button', { name: 'Download data' })).first().click()]);
  if (!/^learner-data-amahle-dlamini\.json$/.test(download.suggestedFilename())) throw new Error(`file was ${download.suggestedFilename()}`);
  await page.context().close();
});

// ---- Teacher ---------------------------------------------------------------------

let assessmentUrl;

await run('T-02', 'Create an assessment from the class’s curriculum', async () => {
  const page = await session();
  await demo(page, 'teacher');
  await page.goto(`${BASE}/teacher/assessments`);
  await page.getByRole('button', { name: /New assessment/ }).click();
  const dialog = page.getByRole('dialog');
  await pick(dialog.getByLabel('Class'), /Grade 1A/);
  await dialog.getByLabel('Name').fill(`Smoke spelling test ${stamp}`);
  await dialog.getByLabel('Subject').selectOption({ index: 1 });
  await dialog.getByLabel('Total marks').fill('10');
  await dialog.getByRole('button', { name: 'Create assessment' }).click();
  await expectVisible(page.getByRole('heading', { name: `Smoke spelling test ${stamp}` }));
  assessmentUrl = page.url();
  await page.context().close();
});

await run('T-03', 'Enter marks with the keyboard only; marks over the total are refused', async () => {
  if (!assessmentUrl) throw new Error('needs T-02');
  const page = await session();
  await demo(page, 'teacher');
  await page.goto(assessmentUrl);
  const marks = page.getByRole('spinbutton', { name: /^Mark for / }).or(page.getByRole('textbox', { name: /^Mark for / }));
  await marks.first().waitFor();
  await marks.first().focus();
  for (const value of ['8', '6', '12']) {
    await page.keyboard.type(value);
    await page.keyboard.press('Enter');
  }
  await expectVisible(page.locator('[aria-invalid="true"]'));
  await marks.nth(2).fill('9');
  await page.getByRole('button', { name: 'Save marks' }).click();
  await expectVisible(page.getByText(/saved/i));
  await page.context().close();
});

await run('T-04', 'The class marksheet shows the new marks', async () => {
  const page = await session();
  await demo(page, 'teacher');
  await page.goto(`${BASE}/teacher/classes`);
  await page.getByRole('link', { name: /Grade 1A/ }).first().click();
  await page.getByRole('navigation', { name: /sections$/ }).getByRole('link', { name: /Marksheet/ }).click();
  await expectVisible(page.getByText(`Smoke spelling test ${stamp}`));
  await page.context().close();
});

await run('T-06', 'Reply to a parent and send a class announcement', async () => {
  const page = await session();
  await demo(page, 'teacher');
  await page.goto(`${BASE}/teacher/messages`);
  await page.getByRole('link', { name: /Zanele Dlamini/ }).click();
  await page.getByLabel('Write a message').fill(`Smoke reply ${stamp}`);
  await page.getByLabel('Write a message').press('Control+Enter');
  await expectVisible(page.getByRole('log', { name: 'Messages' }).getByText(`Smoke reply ${stamp}`));
  await page.goto(`${BASE}/teacher/messages?tab=announcements`);
  await page.getByRole('button', { name: /New announcement/ }).click();
  const dialog = page.getByRole('dialog', { name: 'New announcement' });
  await dialog.getByLabel('To the parents of').selectOption({ label: 'Grade 1A' });
  await dialog.getByLabel('Title').fill(`Smoke outing ${stamp}`);
  await dialog.getByLabel('Message').fill('We are visiting the library on Thursday.');
  await dialog.getByRole('button', { name: 'Send to parents' }).click();
  await expectVisible(page.getByRole('heading', { name: `Smoke outing ${stamp}` }));
  await expectVisible(page.locator('.el-announcement__meta').getByText(/Sent to \d+ parents?/));
  await page.context().close();
});

await run('T-15', 'A worksheet set can be answered on a device', async () => {
  const page = await session({ phone: true });
  await demo(page, 'teacher');
  await page.goto(`${BASE}/teacher/worksheets`);
  await page.getByRole('link', { name: /The sound b/ }).click();
  await expectVisible(page.getByRole('tab', { name: 'Support' }));
  await expectVisible(page.getByRole('tab', { name: 'Extend' }));
  await page.getByRole('button', { name: 'Do this with a learner' }).click();
  await page.getByLabel('Learner').selectOption({ label: 'Amahle Dlamini' });
  await page.getByRole('button', { name: 'Start' }).click();
  await page.getByRole('button', { name: 'ball', exact: true }).click();
  await page.getByRole('button', { name: 'Save answers' }).click();
  await expectVisible(page.getByRole('heading', { name: '1 of 1' }));
  await page.context().close();
});

await run('T-16', 'The class progress tab and a term-report comment', async () => {
  const page = await session();
  await demo(page, 'teacher');
  await page.goto(`${BASE}/teacher/classes`);
  await page.getByRole('link', { name: 'Grade 1A' }).click();
  await page.getByRole('navigation', { name: /sections$/ }).getByRole('link', { name: 'Progress' }).click();
  await expectVisible(page.getByText(/assessed in term/));
  await page.getByRole('navigation', { name: /sections$/ }).getByRole('link', { name: /^Learners/ }).click();
  await page.getByRole('link', { name: /Dlamini, Amahle/ }).click();
  await page.getByRole('navigation', { name: /record$/ }).getByRole('link', { name: 'Term report' }).click();
  await page.getByLabel('Comment for the report').fill(`Amahle is reading more words on her own this term. Smoke ${stamp}`);
  await page.getByRole('button', { name: 'Save comment' }).click();
  await expectVisible(page.getByText('Comment saved'));
  await page.context().close();
});

await run('T-17', 'A mark entered offline syncs once the signal returns', async () => {
  const page = await session();
  await demo(page, 'teacher');
  await page.goto(`${BASE}/teacher/classes`);
  await page.getByRole('link', { name: 'Grade 1A' }).click();
  await page.getByRole('navigation', { name: /sections$/ }).getByRole('link', { name: 'Assessments' }).click();
  await page.getByRole('link', { name: 'Phonics quiz' }).click();
  await page.getByLabel(/Mark for Amahle/).waitFor();
  await page.context().setOffline(true);
  await page.getByLabel(/Mark for Amahle/).fill('9');
  await page.getByRole('button', { name: 'Save marks' }).click();
  await expectVisible(page.getByText(/offline|waiting to sync/i));
  await page.context().setOffline(false);
  await page.getByText(/offline|waiting to sync/i).waitFor({ state: 'hidden' });
  await expectVisible(page.getByLabel(/Mark for Amahle/));
  await page.context().close();
});

// ---- Parent ----------------------------------------------------------------------

await run('P-01', 'A parent sees marks with comments, but no support notes', async () => {
  const page = await session({ phone: true });
  await demo(page, 'parent');
  await page.getByRole('link', { name: /Lwazi Dlamini/ }).click();
  await expectVisible(page.getByText('Level').first());
  const text = await page.locator('main').innerText();
  if (/support notes|medical/i.test(text)) throw new Error('support or medical notes are shown');
  await page.context().close();
});

await run('P-02', 'A parent is told about the reply and the announcement, and opens them', async () => {
  const page = await session({ phone: true });
  await demo(page, 'parent');
  await page.getByRole('button', { name: /^Notifications, \d+ unread/ }).click();
  await page.getByRole('button', { name: /Thandi Nkosi sent you a message about Amahle/ }).first().click();
  // On a phone the list pane is hidden but still holds a preview of the reply: look in the thread.
  await expectVisible(page.getByRole('log', { name: 'Messages' }).getByText(`Smoke reply ${stamp}`));
  await page.goto(`${BASE}/parent/messages?tab=announcements`);
  await page.getByRole('link', { name: new RegExp(`Smoke outing ${stamp}`) }).click();
  await expectVisible(page.locator('.el-announcement__body').getByText('We are visiting the library on Thursday.'));
  await page.context().close();
});

await run('P-03', 'A parent makes their privacy choices', async () => {
  const page = await session({ phone: true });
  await demo(page, 'parent');
  await page.getByRole('link', { name: 'Review now' }).click();
  const panel = page.getByRole('region', { name: /Amahle Dlamini/ });
  await panel.getByRole('radio', { name: 'Yes' }).first().waitFor();
  for (const yes of await panel.getByRole('radio', { name: 'Yes' }).all()) await yes.check();
  await panel.getByRole('button', { name: 'Save choices for Amahle' }).click();
  await expectVisible(page.getByText('Your choices for Amahle were saved'));
  await page.context().close();
});

await browser.close();

const failed = results.filter((r) => r.result === 'FAIL');
console.table(results.map(({ id, title, result, seconds }) => ({ id, title, result, seconds })));
for (const f of failed) console.log(`${f.id} failed: ${f.error}`);
console.log(`${results.length - failed.length} of ${results.length} passed`);
process.exitCode = failed.length ? 1 : 0;
