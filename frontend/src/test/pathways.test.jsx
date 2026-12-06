import { describe, it, expect } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { tokenStore } from '../lib/http';
import { mockApi, renderApp, SCHOOL_ADMIN, SUPER_ADMIN, TEACHER } from './utils';

const ok = (data, message) => ({ status: 'success', ...(message && { message }), data });

const LEARNER = {
  learner_id: 'l-1',
  first_name: 'Amahle',
  last_name: 'Dlamini',
  current_class_id: 'c-1',
  class_name: 'Grade 1A',
  grade_level: '1',
  academic_year: 2026,
  academic_status: 'active',
  language_of_teaching: 'English',
  class_is_active: true,
};

const activity = (id, title, skill, stage, extra = {}) => ({
  activity_id: id,
  title,
  skill,
  stage,
  minutes: 10,
  grouping: 'group',
  summary: `${title} summary`,
  ...extra,
});
const SKY = activity('a-1', 'Sky writing with sounds', 'letter_sounds', 1);
const FLASH = activity('a-2', 'Letter sound flash and swap', 'letter_sounds', 2, { grouping: 'pair' });
const ECHO = activity('a-3', 'Echo reading', 'oral_reading', 1);

const step = (id, a, status = 'todo', extra = {}) => ({
  step_id: id,
  position: Number(id.slice(2)),
  activity_id: a.activity_id,
  skill: a.skill,
  reason: 'urgent',
  status,
  note: null,
  completed_at: status === 'todo' ? null : '2026-11-30T10:00:00Z',
  title: a.title,
  summary: a.summary,
  stage: a.stage,
  minutes: a.minutes,
  grouping: a.grouping,
  ...extra,
});

const PATHWAY = {
  pathway_id: 'p-1',
  learner_id: 'l-1',
  class_id: 'c-1',
  status: 'open',
  steps: [step('s-1', SKY, 'done', { note: 'Knew s, a, t' }), step('s-2', FLASH)],
};

const PLAN = {
  skills: [{ skill: 'letter_sounds', reason: 'urgent' }],
  steps: [
    { activity_id: SKY.activity_id, skill: 'letter_sounds', reason: 'urgent', title: SKY.title, stage: 1, minutes: 10, grouping: 'group' },
    { activity_id: FLASH.activity_id, skill: 'letter_sounds', reason: 'urgent', title: FLASH.title, stage: 2, minutes: 10, grouping: 'pair' },
  ],
};

const signIn = (user, routes) => {
  tokenStore.set('token');
  return mockApi({ 'GET /api/auth/profile': ok({ user }), ...routes });
};

const learnerRoutes = (pathwayRoute, extra = {}) => ({
  'GET /api/teacher/learners/l-1': ok({ learner: LEARNER, history: [], performance: [], marks: [], consents: { data_processing: null, ai_materials: null, messaging: [] } }),
  'GET /api/teacher/literacy/assessments': ok({ assessments: [], pagination: { page: 1, limit: 50, total: 0, totalPages: 1 } }),
  'GET /api/teacher/learners/l-1/pathway': pathwayRoute,
  ...extra,
});

const pathwayPanel = async () => (await screen.findByRole('heading', { name: 'Learning pathway' })).closest('section');

describe('a learner’s pathway (teachers)', () => {
  it('previews the suggested activities and starts the pathway with a device-made id', async () => {
    const user = userEvent.setup();
    let started = false;
    const requests = signIn(TEACHER, learnerRoutes(
      () => (started ? ok({ pathway: { ...PATHWAY, steps: [step('s-1', SKY), step('s-2', FLASH)] }, stale: false, plan: null }) : ok({ pathway: null, stale: false, plan: PLAN })),
      { 'POST /api/teacher/learners/l-1/pathway': () => { started = true; return ok({}, 'Pathway started'); } }
    ));
    renderApp('/teacher/learners/l-1/pathway');

    const panel = await pathwayPanel();
    expect(await within(panel).findByText('letter sounds')).toBeInTheDocument();
    expect(within(panel).getByRole('link', { name: 'Sky writing with sounds' })).toHaveAttribute('href', '/teacher/activities/a-1');
    expect(within(panel).getByText('Letter sounds · Practise · 10 min · Pairs')).toBeInTheDocument();
    await user.click(within(panel).getByRole('button', { name: 'Start this pathway' }));
    const dialog = await screen.findByRole('dialog', { name: 'Start Amahle’s pathway?' });
    await user.click(within(dialog).getByRole('button', { name: 'Start pathway' }));

    expect(await within(panel).findByText(/activities done or skipped/)).toBeInTheDocument();
    const post = requests.find((r) => r.method === 'POST');
    expect(post.body.id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('marks activities done or skipped, undoes, and keeps notes', async () => {
    const user = userEvent.setup();
    const requests = signIn(TEACHER, learnerRoutes(ok({ pathway: PATHWAY, stale: false, plan: null }), {
      'PUT /api/teacher/pathways/p-1/steps/s-1': ok({ pathway: PATHWAY }, 'Saved'),
      'PUT /api/teacher/pathways/p-1/steps/s-2': ok({ pathway: PATHWAY }, 'Saved'),
    }));
    renderApp('/teacher/learners/l-1/pathway');

    const panel = await pathwayPanel();
    expect(await within(panel).findByText('Knew s, a, t')).toBeInTheDocument();
    expect(within(panel).getByText(/activities done or skipped/)).toHaveTextContent('1 of 2 activities done or skipped');
    await user.click(within(panel).getByRole('button', { name: 'Mark Letter sound flash and swap done' }));
    await user.click(within(panel).getByRole('button', { name: 'Skip Letter sound flash and swap' }));
    await user.click(within(panel).getByRole('button', { name: 'Undo Sky writing with sounds' }));
    await user.click(within(panel).getByRole('button', { name: 'Edit the note on Sky writing with sounds' }));
    const dialog = await screen.findByRole('dialog', { name: /Note: Sky writing/ });
    await user.clear(within(dialog).getByLabelText('How did it go?'));
    await user.type(within(dialog).getByLabelText('How did it go?'), 'Confident now');
    await user.click(within(dialog).getByRole('button', { name: 'Save note' }));

    await waitFor(() => expect(requests.filter((r) => r.method === 'PUT')).toHaveLength(4));
    expect(requests.filter((r) => r.method === 'PUT').map((r) => r.body)).toEqual([
      { status: 'done' },
      { status: 'skipped' },
      { status: 'todo' },
      { note: 'Confident now' },
    ]);
  });

  it('offers to update the pathway after newer reading results, and adds activities from the library', async () => {
    const user = userEvent.setup();
    const requests = signIn(TEACHER, learnerRoutes(ok({ pathway: PATHWAY, stale: true, plan: { skills: PLAN.skills, steps: [PLAN.steps[1]] } }), {
      'POST /api/teacher/pathways/p-1/replan': ok({}, 'Pathway updated'),
      'GET /api/teacher/activities': ok({ activities: [SKY, FLASH, ECHO].map((a) => ({ ...a, grades: ['1'] })) }),
      'POST /api/teacher/pathways/p-1/steps': ok({ pathway: PATHWAY }, 'Activity added'),
    }));
    renderApp('/teacher/learners/l-1/pathway');

    const panel = await pathwayPanel();
    await user.click(await within(panel).findByRole('button', { name: 'Update the pathway' }));
    const replan = await screen.findByRole('dialog', { name: 'Update the pathway?' });
    expect(within(replan).getByText('Letter sound flash and swap')).toBeInTheDocument();
    await user.click(within(replan).getByRole('button', { name: 'Update pathway' }));
    await waitFor(() => expect(requests.some((r) => r.url === '/api/teacher/pathways/p-1/replan')).toBe(true));

    await user.click(within(panel).getByRole('button', { name: /Add activity/ }));
    const add = await screen.findByRole('dialog', { name: 'Add an activity' });
    expect(await within(add).findAllByText('On the pathway')).toHaveLength(2);
    await user.click(within(add).getByRole('button', { name: 'Add Echo reading' }));
    await waitFor(() => expect(requests.find((r) => r.url === '/api/teacher/pathways/p-1/steps').body).toEqual({ activity_id: 'a-3' }));
  });
});

describe('activities', () => {
  it('a teacher reads an activity, ready to print', async () => {
    signIn(TEACHER, {
      'GET /api/teacher/activities/a-1': ok({
        activity: { ...SKY, grades: ['R', '1'], materials: 'Chalk', steps: ['Write the letter.', 'Trace it in the air.'], home_tip: 'Write in sand.', source: 'Written for Edulens', licence: 'CC BY 4.0' },
      }),
    });
    renderApp('/teacher/activities/a-1');
    expect(await screen.findByRole('heading', { name: 'Sky writing with sounds' })).toBeInTheDocument();
    expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual(expect.arrayContaining(['Write the letter.', 'Trace it in the air.']));
    expect(screen.getByText('Grade R, Grade 1')).toBeInTheDocument();
    expect(screen.getByText('Write in sand.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Print/ })).toBeInTheDocument();
  });

  it('the super admin adds an activity, one step per line', async () => {
    const user = userEvent.setup();
    const requests = signIn(SUPER_ADMIN, {
      'GET /api/super-admin/literacy/activities': ok({ activities: [{ ...SKY, language: 'English', grades: ['R', '1'], status: 'active', use_count: 3 }] }),
      'POST /api/super-admin/literacy/activities': ({ body }) => ok({ activity: body }, 'Activity added'),
    });
    renderApp('/super-admin/literacy?tab=activities');

    const row = (await screen.findByText('Sky writing with sounds')).closest('tr');
    expect(row).toHaveTextContent('3');
    await user.click(screen.getByRole('button', { name: /New activity/ }));
    const dialog = await screen.findByRole('dialog', { name: 'New activity' });
    await user.type(within(dialog).getByLabelText('Title'), 'Letter bingo');
    await user.selectOptions(within(dialog).getByLabelText('Stage'), '2');
    await user.click(within(dialog).getByLabelText('Grade 2'));
    await user.type(within(dialog).getByLabelText('In one sentence'), 'Learners mark letters as the teacher says sounds.');
    await user.type(within(dialog).getByLabelText('Steps'), 'Hand out cards{enter}{enter}Say a sound{enter}');
    await user.click(within(dialog).getByRole('button', { name: 'Add activity' }));

    await waitFor(() => expect(requests.some((r) => r.method === 'POST')).toBe(true));
    expect(requests.find((r) => r.method === 'POST').body).toMatchObject({
      title: 'Letter bingo',
      skill: 'letter_sounds',
      stage: 2,
      grades: ['1', '2'],
      minutes: 10,
      steps: ['Hand out cards', 'Say a sound'],
    });
  });
});

describe('pathways with reading groups', () => {
  it('shows the group’s next activity, marks it done for the group, and starts missing pathways', async () => {
    const user = userEvent.setup();
    const CLASS = { class_id: 'c-1', class_name: 'Grade 1A', grade_level: '1', academic_year: 2026, is_active: true, is_primary: true, teachers: [{ ...TEACHER, is_primary: true, is_active: true }], max_capacity: 30, learner_count: 3 };
    const member = (id, first, level) => ({ learner_id: id, first_name: first, last_name: 'Zulu', level });
    const requests = signIn(TEACHER, {
      'GET /api/teacher/classes/c-1': ok({ class: CLASS, learners: [] }),
      'GET /api/teacher/classes': ok({ classes: [CLASS] }),
      'GET /api/teacher/classes/c-1/reading-groups': ok({
        groups: [{ group_id: 'g-1', class_id: 'c-1', name: 'Sunbirds', focus_skill: 'letter_sounds', notes: null, members: [member('l-1', 'Amahle', 'urgent'), member('l-2', 'Bongani', 'urgent'), member('l-3', 'Cebo', 'urgent')] }],
        ungrouped: [],
      }),
      'GET /api/teacher/classes/c-1/pathways': ok({
        pathways: [
          { pathway_id: 'p-1', learner_id: 'l-1', total: 3, finished: 1, next: { activity_id: 'a-2', title: FLASH.title } },
          { pathway_id: 'p-2', learner_id: 'l-2', total: 3, finished: 1, next: { activity_id: 'a-2', title: FLASH.title } },
        ],
      }),
      'POST /api/teacher/reading-groups/g-1/activities/a-2/done': ok({ updated: 2, pathways: [] }, 'Marked done for 2 learners'),
      'POST /api/teacher/classes/c-1/pathways': ok({ started: 1, skipped: [], pathways: [] }, '1 pathway started'),
    });
    renderApp('/teacher/classes/c-1/groups');

    const card = (await screen.findByRole('heading', { name: 'Sunbirds' })).closest('section');
    expect(await within(card).findByRole('link', { name: FLASH.title })).toHaveAttribute('href', '/teacher/activities/a-2');
    expect(within(card).getByText('(2 of 3)')).toBeInTheDocument();
    expect(within(card).getAllByText('Pathway: 1 of 3')).toHaveLength(2);
    await user.click(within(card).getByRole('button', { name: 'Done with the group' }));
    await user.click(within(card).getByRole('button', { name: 'Start pathways for 1 learner' }));
    await waitFor(() => expect(requests.find((r) => r.url === '/api/teacher/classes/c-1/pathways' && r.method === 'POST')?.body).toEqual({ learner_ids: ['l-3'] }));
    expect(requests.some((r) => r.url === '/api/teacher/reading-groups/g-1/activities/a-2/done')).toBe(true);
  });
});

describe('pathways elsewhere', () => {
  it('school admins see the pathway read only', async () => {
    signIn(SCHOOL_ADMIN, {
      'GET /api/school-admin/learners/l-1': ok({ learner: LEARNER, history: [], performance: [] }),
      'GET /api/school-admin/classes': ok({ classes: [], years: [2026], year: 2026 }),
      'GET /api/school-admin/learners/l-1/pathway': ok({ pathway: PATHWAY, stale: false, plan: null }),
    });
    renderApp('/school-admin/learners/l-1/pathway');
    const panel = await pathwayPanel();
    expect(await within(panel).findByText('Sky writing with sounds')).toBeInTheDocument();
    expect(within(panel).queryByRole('link', { name: 'Sky writing with sounds' })).not.toBeInTheDocument();
    expect(within(panel).queryByRole('button')).not.toBeInTheDocument();
  });

  it('parents see ideas to try at home', async () => {
    const PARENT = { user_id: 'u-parent', email: 'zanele@example.com', first_name: 'Zanele', last_name: 'Dlamini', role: 'parent' };
    signIn(PARENT, {
      'GET /api/parent/children/l-1': ok({
        child: { ...LEARNER, school_name: 'Galeshewe Primary' },
        subjects: [],
        marks: [],
        reading: {
          year: 2026, assessed_at: '2026-08-12', term: 3, levels_pending: true,
          skills: [{ subtask: 'letter_sounds', score: 12, term: 3, recorded_at: '2026-08-12', previous_score: null, aim: null, level: null }],
          at_home: [{ skill: 'letter_sounds', tip: 'Write a letter in sand and say its sound.' }],
        },
      }),
    });
    renderApp('/parent/children/l-1/reading');
    const panel = (await screen.findByRole('heading', { name: 'Reading' })).closest('section');
    expect(within(panel).getByRole('heading', { name: 'Try at home' })).toBeInTheDocument();
    expect(within(panel).getByText('Write a letter in sand and say its sound.')).toBeInTheDocument();
  });
});
