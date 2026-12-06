import { describe, it, expect } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { tokenStore } from '../lib/http';
import { fail, mockApi, renderApp, TEACHER } from './utils';

const ok = (data, message) => ({ status: 'success', ...(message && { message }), data });
const signIn = (user, routes) => {
  tokenStore.set('old-token');
  return mockApi({ 'GET /api/auth/profile': ok({ user }), ...routes });
};

describe('my profile', () => {
  it('saves name and phone; the email can only be changed by an admin', async () => {
    const user = userEvent.setup();
    const requests = signIn(TEACHER, {
      'PUT /api/auth/profile': ({ body }) => ok({ user: { ...TEACHER, ...body } }, 'Profile updated successfully'),
    });

    renderApp('/profile');

    const details = await screen.findByRole('region', { name: 'Your details' });
    expect(within(details).getByLabelText('Email address')).toHaveAttribute('readonly');
    await user.clear(within(details).getByLabelText('First name'));
    await user.type(within(details).getByLabelText('First name'), 'Thandiwe');
    await user.type(within(details).getByLabelText(/Mobile number/), '082 555 0101');
    await user.click(within(details).getByRole('button', { name: 'Save details' }));

    await waitFor(() => expect(requests.some((r) => r.method === 'PUT')).toBe(true));
    expect(requests.find((r) => r.method === 'PUT').body).toEqual({ first_name: 'Thandiwe', last_name: 'Nkosi', phone: '082 555 0101' });
    // The sidebar shows the new name straight away.
    expect(await screen.findByRole('button', { name: /Your account: Thandiwe Nkosi/ })).toBeInTheDocument();
  });

  it('changes the password, keeps this device signed in, and explains mistakes', async () => {
    const user = userEvent.setup();
    let attempts = 0;
    signIn(TEACHER, {
      'POST /api/auth/change-password': ({ body }) => {
        attempts += 1;
        return body.current_password === 'right-password'
          ? ok({ token: 'new-token' }, 'Password changed. Any other devices have been signed out.')
          : fail(400, 'Your current password is wrong', { errors: [{ path: 'current_password', msg: 'This isn’t your current password' }] });
      },
    });

    renderApp('/profile');
    // Details and Password are separate tabs, each with its own address.
    expect(await screen.findByRole('region', { name: 'Your details' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Password' })).toBeNull();
    await user.click(within(screen.getByRole('navigation', { name: 'My profile' })).getByRole('link', { name: 'Password' }));
    const panel = await screen.findByRole('region', { name: 'Password' });
    const current = within(panel).getByLabelText('Current password');
    const fresh = within(panel).getByLabelText('New password');
    const confirm = within(panel).getByLabelText('Confirm the new password');
    const submit = within(panel).getByRole('button', { name: 'Change password' });

    await user.type(current, 'wrong-password');
    await user.type(fresh, 'A-new-password-1');
    await user.type(confirm, 'A-different-one');
    await user.click(submit);
    expect(await within(panel).findByText('The two new passwords don’t match')).toBeInTheDocument();
    expect(attempts).toBe(0);

    await user.clear(confirm);
    await user.type(confirm, 'A-new-password-1');
    await user.click(submit);
    expect(await within(panel).findByText('This isn’t your current password')).toBeInTheDocument();

    await user.clear(current);
    await user.type(current, 'right-password');
    await user.click(submit);
    await waitFor(() => expect(tokenStore.get()).toBe('new-token'));
    expect(current).toHaveValue('');
  });

  it('tells demo users their shared password can’t be changed', async () => {
    signIn({ ...TEACHER, is_demo: true }, {});

    renderApp('/profile/password');

    const panel = await screen.findByRole('region', { name: 'Password' });
    expect(panel).toHaveTextContent('their password can’t be changed');
    expect(within(panel).queryByLabelText('Current password')).toBeNull();
  });
});
