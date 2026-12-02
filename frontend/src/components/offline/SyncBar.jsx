import { useEffect, useState } from 'react';
import { Button } from 'react-bootstrap';
import { LuCloudOff, LuRefreshCw } from 'react-icons/lu';
import { listOutbox } from '../../lib/offlineStore';
import { replayOutbox, resolveConflict } from '../../lib/offlineSync';
import MarkConflictDialog from './MarkConflictDialog';

/** Offline status, and the choice when the same mark was changed on two devices. */
const SyncBar = () => {
  const [items, setItems] = useState([]);
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  const [syncing, setSyncing] = useState(false);

  const refresh = () => {
    listOutbox().then(setItems).catch(() => setItems([]));
  };

  useEffect(() => {
    refresh();
    const onChange = () => {
      setOnline(navigator.onLine);
      if (navigator.onLine) replayOutbox().finally(refresh);
      else refresh();
    };
    window.addEventListener('online', onChange);
    window.addEventListener('offline', onChange);
    window.addEventListener('edulens-offline', refresh);
    return () => {
      window.removeEventListener('online', onChange);
      window.removeEventListener('offline', onChange);
      window.removeEventListener('edulens-offline', refresh);
    };
  }, []);

  const pending = items.filter((item) => item.status !== 'conflict');
  const conflict = items.find((item) => item.status === 'conflict' && item.conflict?.conflicts?.length);
  if (online && items.length === 0) return null;

  const syncNow = async () => {
    setSyncing(true);
    try {
      await replayOutbox();
    } finally {
      setSyncing(false);
      refresh();
    }
  };

  const choose = async (choice) => {
    await resolveConflict(conflict, choice);
    refresh();
  };

  return (
    <>
      <div className="el-sync-bar" role="status">
        <LuCloudOff aria-hidden="true" />
        <p>
          {online
            ? `${pending.length} change${pending.length === 1 ? '' : 's'} waiting to sync.`
            : 'You’re offline. Saved work stays on this device and syncs when you’re back online.'}
          {pending.length > 0 && !online && ` ${pending.length} change${pending.length === 1 ? '' : 's'} waiting.`}
          {conflict && ' A mark was also changed on another device.'}
        </p>
        {online && pending.length > 0 && (
          <Button size="sm" variant="light" onClick={syncNow} disabled={syncing}>
            <LuRefreshCw aria-hidden="true" /> {syncing ? 'Syncing…' : 'Sync now'}
          </Button>
        )}
      </div>
      <MarkConflictDialog
        conflicts={conflict?.conflict?.conflicts}
        onKeepMine={() => choose('mine')}
        onKeepSaved={() => choose('saved')}
      />
    </>
  );
};

export default SyncBar;
