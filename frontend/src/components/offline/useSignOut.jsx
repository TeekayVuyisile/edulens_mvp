import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/useAuth';
import ConfirmDialog from '../ui/ConfirmDialog';
import { listOutbox } from '../../lib/offlineStore';
import { replayOutbox } from '../../lib/offlineSync';

/** Sign out, syncing first. Unsynced classwork on a shared device is only deleted after a warning. */
export const useSignOut = () => {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [waiting, setWaiting] = useState(0);

  const finish = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const signOut = async () => {
    if (typeof navigator === 'undefined' || navigator.onLine !== false) await replayOutbox();
    const left = await listOutbox();
    if (left.length > 0) setWaiting(left.length);
    else finish();
  };

  const dialog = (
    <ConfirmDialog
      show={waiting > 0}
      title="Sign out without syncing?"
      confirmLabel="Sign out"
      onConfirm={() => {
        setWaiting(0);
        finish();
      }}
      onClose={() => setWaiting(0)}
    >
      {waiting} change{waiting === 1 ? '' : 's'} on this device haven’t reached the school yet. Signing out deletes them
      from this device.
    </ConfirmDialog>
  );

  return { signOut, dialog };
};
