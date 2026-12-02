import { describe, it, expect } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { tokenStore } from '../lib/http';
import { mockApi, renderApp, SCHOOL_ADMIN, TEACHER } from './utils';

const ok = (data, message) => ({ status: 'success', ...(message && { message }), data });

const learner = (id, first, last, level) => ({ learner_id: id, first_name: first, last_name: last, level });
const AMAHLE = learner('l-1', 'Amahle', 'Dlamini', 'urgent');
const BONGANI = learner('l-2', 'Bongani', 'Mokoena', 'urgent');
const CEBO = learner('l-3', 'Cebo', 'Zulu', 'on_track');
const DINEO = learner('l-4', 'Dineo', 'Nkosi', null);

const CLASS = {
  class_id: 'c-1',
  class_name: 'Grade 1A',
  grade_level: '1',
  academic_year: 2026,
  is_active: true,
  is_primary: true,
  language_of_teaching: 'English',
  teachers: [{ ...TEACHER, is_primary: true, is_active: true }],
  max_capacity: 30,
  learner_count: 4,
};

const SUNBIRDS = {
  group_id: 'g-1',
  class_id: 'c-1',
  name: 'Sunbirds',
  focus_skill: 'letter_sounds',
  notes: 'Practise b and d',
  updated_at: '2026-11-30T10:00:00.000Z',
  members: [AMAHLE, BONGANI],
};
const SPRINGBOKS = { group_id: 'g-2', class_id: 'c-1', name: 'Springboks', focus_skill: null, notes: null, updated_at: '2026-11-30T10:00:00.000Z', members: [CEBO] };

const SUGGESTION = {
  groups: [
    { name: 'Sunbirds', level: 'urgent', focus_skill: 'letter_sounds', learner_ids: ['l-1', 'l-2'] },
    { name: 'Springboks', level: 'on_track', focus_skill: 'nonwords', learner_ids: ['l-3'] },
  ],
  not_grouped: ['l-4'],
};

const asTeacher = (groupsRoute, routes = {}, klass = CLASS) => {
  tokenStore.set('token');
  return mockApi({
    'GET /api/auth/profile': ok({ user: TEACHER }),
    'GET /api/teacher/classes/c-1': ok({ class: klass, learners: [AMAHLE, BONGANI, CEBO, DINEO] }),
    'GET /api/teacher/classes': ok({ classes: [klass] }),
    'GET /api/teacher/classes/c-1/reading-groups': groupsRoute,
    ...routes,
  });
};

describe('reading groups (teachers)', () => {
  it('suggests groups by reading level and sets them up after the teacher checks them', async () => {
    const user = userEvent.setup();
    let created = false;
    const requests = asTeacher(
      () =>
        created
          ? ok({ groups: [SUNBIRDS, SPRINGBOKS], ungrouped: [DINEO], suggestion: SUGGESTION })
          : ok({ groups: [], ungrouped: [AMAHLE, BONGANI, CEBO, DINEO], suggestion: SUGGESTION }),
      {
        'POST /api/teacher/classes/c-1/reading-groups/suggested': () => {
          created = true;
          return ok({}, '2 groups added');
        },
      }
    );
    renderApp('/teacher/classes/c-1?tab=groups');

    await user.click(await screen.findByRole('button', { name: /Suggest groups/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Set up these reading groups?' });
    expect(within(dialog).getByText('Amahle Dlamini, Bongani Mokoena')).toBeInTheDocument();
    expect(within(dialog).getByText('Focus: Made-up words')).toBeInTheDocument();
    expect(within(dialog).getByText(/Not grouped yet \(no reading level\): Dineo Nkosi/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Add 2 groups' }));

    const sunbirds = (await screen.findByRole('heading', { name: 'Sunbirds' })).closest('section');
    expect(within(sunbirds).getByText('2 learners · focus: letter sounds')).toBeInTheDocument();
    expect(within(sunbirds).getByText('Practise b and d')).toBeInTheDocument();
    expect(within(sunbirds).getAllByText('Needs urgent support')).toHaveLength(2);
    const none = screen.getByRole('heading', { name: 'Not in a group' }).closest('section');
    expect(within(none).getByRole('link', { name: 'Dineo Nkosi' })).toHaveAttribute('href', '/teacher/learners/l-4');
    expect(requests.filter((r) => r.method === 'POST')).toHaveLength(1);
  });

  it('adds a group, moving a learner from another group, with a device-made id', async () => {
    const user = userEvent.setup();
    const requests = asTeacher(ok({ groups: [SUNBIRDS], ungrouped: [CEBO, DINEO], suggestion: SUGGESTION }), {
      'POST /api/teacher/classes/c-1/reading-groups': ({ body }) => ok({ group: { ...body, group_id: body.id, members: [] } }, 'Group added'),
    });
    renderApp('/teacher/classes/c-1?tab=groups');

    await user.click(await screen.findByRole('button', { name: /New group/ }));
    const dialog = await screen.findByRole('dialog', { name: 'New reading group' });
    await user.type(within(dialog).getByLabelText('Name'), 'Proteas');
    await user.selectOptions(within(dialog).getByLabelText(/Focus/), 'oral_reading');
    expect(within(dialog).getAllByText(/now in Sunbirds/)).toHaveLength(2);
    await user.click(within(dialog).getByLabelText(/Bongani Mokoena/));
    await user.click(within(dialog).getByLabelText(/Dineo Nkosi/));
    await user.click(within(dialog).getByRole('button', { name: 'Add group' }));

    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'New reading group' })).not.toBeInTheDocument());
    const post = requests.find((r) => r.method === 'POST');
    expect(post.body).toMatchObject({ name: 'Proteas', focus_skill: 'oral_reading', notes: null, learner_ids: ['l-2', 'l-4'] });
    expect(post.body.id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('edits a group’s details and members, sending the version it started from', async () => {
    const user = userEvent.setup();
    const requests = asTeacher(ok({ groups: [SUNBIRDS], ungrouped: [CEBO, DINEO], suggestion: SUGGESTION }), {
      'PUT /api/teacher/reading-groups/g-1': ({ body }) => ok({ group: { ...SUNBIRDS, ...body } }, 'Group saved'),
      'PUT /api/teacher/reading-groups/g-1/members': ok({ group: SUNBIRDS }, 'Group saved'),
    });
    renderApp('/teacher/classes/c-1?tab=groups');

    await user.click(await screen.findByRole('button', { name: 'Edit Sunbirds' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit Sunbirds' });
    expect(within(dialog).getByLabelText(/Amahle Dlamini/)).toBeChecked();
    await user.clear(within(dialog).getByLabelText(/Notes/));
    await user.click(within(dialog).getByLabelText(/Amahle Dlamini/));
    await user.click(within(dialog).getByRole('button', { name: 'Save group' }));

    await waitFor(() => expect(requests.filter((r) => r.method === 'PUT')).toHaveLength(2));
    const [details, members] = requests.filter((r) => r.method === 'PUT');
    expect(details.body).toEqual({ name: 'Sunbirds', focus_skill: 'letter_sounds', notes: null, updated_at: SUNBIRDS.updated_at });
    expect(members.body).toEqual({ learner_ids: ['l-2'] });
  });

  it('deletes a group after asking', async () => {
    const user = userEvent.setup();
    const requests = asTeacher(ok({ groups: [SUNBIRDS], ungrouped: [], suggestion: SUGGESTION }), {
      'DELETE /api/teacher/reading-groups/g-1': ok(undefined, 'Group deleted'),
    });
    renderApp('/teacher/classes/c-1?tab=groups');

    await user.click(await screen.findByRole('button', { name: 'Delete Sunbirds' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete Sunbirds?' });
    await user.click(within(dialog).getByRole('button', { name: 'Delete group' }));
    await waitFor(() => expect(requests.some((r) => r.method === 'DELETE')).toBe(true));
  });

  it('a past class’s groups are read only', async () => {
    asTeacher(ok({ groups: [SUNBIRDS], ungrouped: [] }), {}, { ...CLASS, is_active: false });
    renderApp('/teacher/classes/c-1?tab=groups');
    expect(await screen.findByRole('heading', { name: 'Sunbirds' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /New group|Edit Sunbirds|Delete Sunbirds/ })).not.toBeInTheDocument();
  });
});

describe('reading groups (school admins)', () => {
  it('shows the teachers’ groups on the class page, read only', async () => {
    tokenStore.set('token');
    mockApi({
      'GET /api/auth/profile': ok({ user: SCHOOL_ADMIN }),
      'GET /api/school-admin/classes/c-1': ok({ class: { ...CLASS, learner_count: 3 }, learners: [AMAHLE, BONGANI, CEBO] }),
      'GET /api/school-admin/literacy/profiles': ok({ year: 2026, profiles: [], counts: { on_track: 0, needs_support: 0, urgent: 0, no_level: 3 } }),
      'GET /api/school-admin/classes/c-1/reading-groups': ok({ groups: [SUNBIRDS, SPRINGBOKS], ungrouped: [] }),
    });
    renderApp('/school-admin/classes/c-1');

    const panel = (await screen.findByRole('heading', { name: 'Reading groups' })).closest('section');
    const sunbirds = (await within(panel).findByRole('heading', { name: 'Sunbirds' })).closest('section');
    expect(within(sunbirds).getByRole('link', { name: 'Amahle Dlamini' })).toHaveAttribute('href', '/school-admin/learners/l-1');
    expect(within(panel).queryByRole('button')).not.toBeInTheDocument();
  });
});
