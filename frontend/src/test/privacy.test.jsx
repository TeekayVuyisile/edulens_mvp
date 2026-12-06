import { describe, it, expect } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { tokenStore } from '../lib/http';
import { mockApi, renderApp, SCHOOL_ADMIN } from './utils';

const PARENT = { user_id: 'u-parent', email: 'zanele@example.com', first_name: 'Zanele', last_name: 'Dlamini', role: 'parent' };
const ok = (data, message) => ({ status: 'success', ...(message && { message }), data });
const signIn = (user, routes) => {
  tokenStore.set('token');
  return mockApi({ 'GET /api/auth/profile': ok({ user }), ...routes });
};

const CHILD = {
  learner_id: 'l-1',
  first_name: 'Amahle',
  last_name: 'Dlamini',
  school_name: 'Sunflower Primary',
  information_officer_name: 'Mr P Botha',
  information_officer_email: 'privacy@sunflower.example.com',
  information_officer_phone: null,
  answers: { data_processing: null, messaging: null, ai_materials: null },
  needs_answer: true,
};
const CONSENTS = ok({ notice_version: '2026-12', retention_years: 10, children: [CHILD] });

describe('privacy notice', () => {
  it('can be read without signing in, from the sign-in page', async () => {
    const user = userEvent.setup();
    mockApi({ 'GET /api/privacy': ok({ notice_version: '2026-12', retention_years: 10 }), 'GET /api/auth/demo': ok({ enabled: false, accounts: [] }) });

    renderApp('/login');
    await user.click(await screen.findByRole('link', { name: 'How we use your information' }));

    expect(await screen.findByRole('heading', { name: 'How Edulens uses your information' })).toBeInTheDocument();
    // The page shows 10 years before the server answers, so wait for the version, which only the answer brings.
    expect(await screen.findByText('Version 2026-12')).toBeInTheDocument();
    expect(screen.getByText('10 years')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Back to sign in/ })).toHaveAttribute('href', '/login');
  });
});

describe('a parent’s choices', () => {
  it('the dashboard asks for them', async () => {
    signIn(PARENT, { 'GET /api/parent/children': ok({ children: [] }), 'GET /api/parent/consents': CONSENTS });

    renderApp('/dashboard');

    const callout = await screen.findByRole('region', { name: 'Your privacy choices' });
    expect(callout).toHaveTextContent('how it may use Amahle’s information');
    expect(within(callout).getByRole('link', { name: 'Review now' })).toHaveAttribute('href', '/parent/privacy');
  });

  it('nothing is pre-ticked, every question needs an answer, and the answers are saved', async () => {
    const user = userEvent.setup();
    const requests = signIn(PARENT, {
      'GET /api/parent/consents': CONSENTS,
      'PUT /api/parent/consents/l-1': ({ body }) => ok({ child: { ...CHILD, needs_answer: false } }, `Saved ${JSON.stringify(body)}`),
    });

    renderApp('/parent/privacy');

    const panel = await screen.findByRole('region', { name: /Amahle Dlamini/ });
    expect(within(panel).getAllByRole('radio').filter((r) => r.checked)).toHaveLength(0);
    expect(within(panel).getByText('Mr P Botha')).toBeInTheDocument();
    const save = within(panel).getByRole('button', { name: 'Save choices for Amahle' });
    expect(save).toBeDisabled();

    const question = (text) => within(panel).getByRole('group', { name: new RegExp(text) });
    await user.click(within(question('keep and use')).getByLabelText('Yes'));
    await user.click(within(question('messages and email')).getByLabelText('No'));
    expect(save).toBeDisabled();
    await user.click(within(question('use AI')).getByLabelText('Yes'));
    await user.click(save);

    await waitFor(() => expect(requests.some((r) => r.method === 'PUT')).toBe(true));
    expect(requests.find((r) => r.method === 'PUT').body).toEqual({ data_processing: true, messaging: false, ai_materials: true });
  });
});

describe('school admin', () => {
  const PRIVACY = ok({
    information_officer: { name: null, email: null, phone: null },
    notice_version: '2026-12',
    retention_years: 10,
    due_for_anonymisation: [
      { learner_id: 'l-old', first_name: 'Sipho', last_name: 'Mahlangu', academic_status: 'graduated', left_at: '2015-12-04T00:00:00Z' },
    ],
    consents: {
      data_processing: { given: 12, declined: 0, not_answered: 13 },
      messaging: { given: 10, declined: 1, not_answered: 14 },
      ai_materials: { given: 11, declined: 2, not_answered: 12 },
    },
  });

  it('names the Information Officer, sees the consent counts and anonymises records that are due', async () => {
    const user = userEvent.setup();
    const requests = signIn(SCHOOL_ADMIN, {
      'GET /api/school-admin/privacy': PRIVACY,
      'PUT /api/school-admin/privacy/information-officer': ({ body }) => ok({ information_officer: body }, 'Information Officer saved'),
      'POST /api/school-admin/privacy/anonymise': ok({ anonymised: 1 }, '1 record was anonymised'),
    });

    renderApp('/school-admin/privacy');

    // The summary strip says the officer is missing; each tool has its own tab.
    expect(await screen.findByText('Not set')).toBeInTheDocument();
    expect(await screen.findByRole('img', { name: /^AI learning materials: 11 agreed, 2 declined, 12 not answered$/ })).toBeInTheDocument();
    const consentTable = screen.getByRole('table', { name: 'Parents’ consent per purpose' });
    expect(within(consentTable).getByRole('row', { name: /AI learning materials/ })).toHaveTextContent('11212');

    const tabs = screen.getByRole('navigation', { name: 'Privacy' });
    await user.click(within(tabs).getByRole('link', { name: 'Information Officer' }));
    await user.type(await screen.findByLabelText('Name'), 'Mr P Botha');
    await user.type(screen.getByLabelText('Email address'), 'privacy@school.co.za');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(requests.some((r) => r.method === 'PUT')).toBe(true));

    await user.click(within(tabs).getByRole('link', { name: /Keeping records/ }));
    await user.click(await screen.findByRole('button', { name: /Anonymise 1 record/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Anonymise 1 record?' });
    expect(dialog).toHaveTextContent('can’t be undone');
    await user.click(within(dialog).getByRole('button', { name: 'Anonymise' }));

    await waitFor(() => expect(requests.some((r) => r.url === '/api/school-admin/privacy/anonymise')).toBe(true));
    expect(requests.find((r) => r.url === '/api/school-admin/privacy/anonymise').body).toEqual({ learner_ids: ['l-old'] });
  });

  it('a learner’s record shows consent and records a paper form', async () => {
    const user = userEvent.setup();
    const learner = {
      learner_id: 'l-1', first_name: 'Amahle', last_name: 'Dlamini', academic_status: 'active', date_of_birth: '2019-03-01',
      current_class_id: 'c-1', class_name: 'Grade 1A', grade_level: '1', academic_year: 2026,
    };
    const requests = signIn(SCHOOL_ADMIN, {
      'GET /api/school-admin/learners/l-1': ok({
        learner,
        history: [],
        performance: [],
        consents: {
          data_processing: {
            consent_id: 'k-1', granted: true, method: 'paper_form', created_at: '2026-11-01T08:00:00Z',
            guardian_first_name: null, recorded_by_first_name: 'Lindiwe', recorded_by_last_name: 'Mokoena',
          },
          ai_materials: null,
          messaging: [],
        },
      }),
      'GET /api/school-admin/classes': ok({ classes: [] }),
      'GET /api/school-admin/learners/l-1/guardians': ok({ guardians: [{ user_id: 'u-parent', first_name: 'Zanele', last_name: 'Dlamini' }] }),
      'POST /api/school-admin/learners/l-1/consents': ok({}, 'Consent recorded'),
    });

    renderApp('/school-admin/learners/l-1/details');

    const panel = await screen.findByRole('region', { name: 'Consent' });
    expect(panel).toHaveTextContent('Paper form, recorded by Lindiwe Mokoena');
    expect(within(panel).getAllByText('Not answered')).toHaveLength(2);

    await user.click(within(panel).getByRole('button', { name: /Record a paper form/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Record a paper form' });
    await user.selectOptions(within(dialog).getByLabelText('About'), 'messaging');
    await user.click(within(dialog).getByLabelText('Did not agree'));
    expect(within(dialog).getByRole('button', { name: 'Record' })).toBeDisabled(); // messages need a parent
    await user.selectOptions(within(dialog).getByLabelText(/From/), 'u-parent');
    await user.click(within(dialog).getByRole('button', { name: 'Record' }));

    await waitFor(() => expect(requests.some((r) => r.method === 'POST')).toBe(true));
    expect(requests.find((r) => r.method === 'POST').body).toMatchObject({ purpose: 'messaging', granted: false, guardian_id: 'u-parent' });
  });
});
