import { describe, it, expect } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { tokenStore } from '../lib/http';
import { mockApi, renderApp, SCHOOL_ADMIN } from './utils';

const PARENT = { user_id: 'u-parent', email: 'zanele@example.com', first_name: 'Zanele', last_name: 'Dlamini', role: 'parent' };

const CHILD = {
  learner_id: 'l-1',
  first_name: 'Amahle',
  last_name: 'Dlamini',
  school_name: 'Galeshewe Primary',
  school_phone: '053 123 4567',
  school_email: 'office@galeshewe.co.za',
  class_name: 'Grade 2A',
  grade_level: '2',
  academic_year: 2026,
  teacher_first_name: 'Naledi',
  teacher_last_name: 'Khumalo',
  average: 72.5,
  last_marked_at: null,
};

const mark = (id, term, extra = {}) => ({
  assessment_id: id,
  assessment_name: `Test ${id}`,
  subject_name: 'Mathematics',
  term_number: term,
  scheduled_date: null,
  percentage: 70,
  teacher_feedback: null,
  ...extra,
});

const signIn = (user, routes) => {
  tokenStore.set('token');
  return mockApi({ 'GET /api/auth/profile': { status: 'success', data: { user } }, ...routes });
};

describe('Parent portal', () => {
  it("shows each child with their class teacher and average, and only the parent's menu", async () => {
    const user = userEvent.setup();
    signIn(PARENT, { 'GET /api/parent/children': { status: 'success', data: { children: [CHILD] } } });

    renderApp('/dashboard');

    const card = await screen.findByRole('link', { name: /Amahle Dlamini/ });
    expect(card).toHaveAttribute('href', '/parent/children/l-1');
    expect(within(card).getByText('Grade 2A · Grade 2')).toBeInTheDocument();
    expect(within(card).getByText('Level 6')).toBeInTheDocument();
    // The class teacher is on the card itself; no extra tap needed.
    expect(within(card).getByText('Class teacher')).toBeInTheDocument();
    expect(within(card).getByText('Naledi Khumalo')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'About this page' }));
    expect(screen.getByRole('dialog', { name: 'My children' })).toHaveTextContent('Level 4 and above');
    const nav = screen.getAllByRole('navigation', { name: 'Main navigation' })[0];
    expect(within(nav).getAllByRole('link').map((l) => l.textContent)).toEqual(['My children', 'Messages', 'Games', 'Privacy']);
    const tabs = screen.getByRole('navigation', { name: 'Primary' });
    expect(within(tabs).getAllByRole('link').map((l) => l.textContent)).toEqual(['My children', 'Messages', 'Games', 'Privacy']);
    expect(within(tabs).getByRole('link', { name: 'My children' })).toHaveAttribute('aria-current', 'page');
  });

  it("shows marks with the teacher's comments, filtered by term", async () => {
    const user = userEvent.setup();
    signIn(PARENT, {
      'GET /api/parent/children/l-1': {
        status: 'success',
        data: {
          child: CHILD,
          subjects: [{ subject_name: 'Mathematics', assessments: 2, average: 72.5 }],
          marks: [mark('a', '2', { teacher_feedback: 'Counts confidently to 100' }), mark('b', '1')],
        },
      },
    });

    renderApp('/parent/children/l-1/comments');

    expect(await screen.findByText('Counts confidently to 100')).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Term 1' }));
    expect(screen.queryByText('Test a')).not.toBeInTheDocument();
    expect(screen.getByText('Test b')).toBeInTheDocument();

    // The levels are explained on the Subjects tab.
    await user.click(within(screen.getByRole('navigation', { name: 'Amahle’s progress' })).getByRole('link', { name: 'Subjects' }));
    await user.click(await screen.findByRole('button', { name: 'What the levels mean' }));
    expect(screen.getByRole('dialog', { name: 'What the levels mean' })).toBeInTheDocument();
    expect(screen.getByText(/Level 4 and above/)).toBeInTheDocument();
  });

  it('says in words how each child is doing, with quick actions and the latest from school', async () => {
    signIn(PARENT, {
      'GET /api/parent/children': { status: 'success', data: { children: [{ ...CHILD, academic_status: 'active' }] } },
      'GET /api/messages/announcements': {
        status: 'success',
        data: {
          announcements: [
            { announcement_id: 'an-1', title: 'Sports day on Friday', class_name: 'Grade 2A', created_at: new Date().toISOString(), is_read: false },
          ],
        },
      },
    });
    renderApp('/dashboard');

    const card = await screen.findByRole('link', { name: /Amahle Dlamini/ });
    expect(card).toHaveTextContent('Amahle is doing very well: well above what Grade 2 expects.');
    expect(screen.getByRole('link', { name: /Phonics games for Amahle/ })).toHaveAttribute('href', '/parent/children/l-1/games');
    expect(screen.getByRole('link', { name: /Teacher’s comments for Amahle/ })).toHaveAttribute('href', '/parent/children/l-1/comments');
    const fromSchool = await screen.findByRole('region', { name: 'From school' });
    expect(within(fromSchool).getByRole('link', { name: /^Sports day on Friday ?\(new\)/ })).toHaveAttribute('href', '/parent/announcements/an-1');
  });

  it('keeps parents out of staff pages', async () => {
    signIn(PARENT, {});

    renderApp('/teacher/assessments');

    expect(await screen.findByRole('heading', { name: /don’t have access|not authorised|unauthori/i })).toBeInTheDocument();
  });
});

describe('Inviting a parent (school admin)', () => {
  it('prefills from the learner record and shows the invitation link to share', async () => {
    const user = userEvent.setup();
    const requests = signIn(SCHOOL_ADMIN, {
      'GET /api/school-admin/learners/l-1': {
        status: 'success',
        data: {
          learner: {
            ...CHILD,
            current_class_id: 'c-1',
            academic_status: 'active',
            date_of_birth: '2019-03-01',
            guardian_name: 'Zanele Dlamini',
            guardian_email: 'zanele@example.com',
          },
          history: [],
          performance: [],
        },
      },
      'GET /api/school-admin/classes': { status: 'success', data: { classes: [], years: [2026], year: 2026 } },
      'GET /api/school-admin/learners/l-1/guardians': { status: 'success', data: { guardians: [] } },
      'POST /api/school-admin/learners/l-1/guardians': ({ body }) => ({
        status: 'success',
        message: 'Invited',
        data: {
          guardian: { user_id: 'u-parent', ...body },
          invite: { link: 'http://localhost/reset-password?token=abc&invite=1', emailSent: false, expiresIn: '7 days' },
        },
      }),
    });

    renderApp('/school-admin/learners/l-1/details');
    await user.click(await screen.findByRole('button', { name: /^Invite$/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Invite a parent to follow Amahle' });
    expect(within(dialog).getByLabelText('Email address')).toHaveValue('zanele@example.com');
    expect(within(dialog).getByLabelText('First name')).toHaveValue('Zanele');
    await user.selectOptions(within(dialog).getByLabelText(/Relationship/), 'Mother');
    await user.click(within(dialog).getByRole('button', { name: 'Send invitation' }));

    expect(await screen.findByRole('dialog', { name: 'Invitation ready' })).toBeInTheDocument();
    await waitFor(() => expect(requests.some((r) => r.method === 'POST')).toBe(true));
    expect(requests.find((r) => r.method === 'POST').body).toEqual({
      email: 'zanele@example.com',
      first_name: 'Zanele',
      last_name: 'Dlamini',
      relationship: 'Mother',
    });
  });
});
