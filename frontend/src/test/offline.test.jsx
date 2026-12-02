import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MarkConflictDialog from '../components/offline/MarkConflictDialog';
import {
  CACHE_MS, isCacheExpired, isQueueableWrite, patchCachedBody, sameQueuedMark, withoutMarkStamp,
} from '../lib/offline';

describe('offline helpers', () => {
  it('queues classwork and leaves messages online', () => {
    expect(isQueueableWrite('post', '/api/teacher/literacy/assessments')).toBe(true);
    expect(isQueueableWrite('put', '/api/teacher/assessments/abc/marks')).toBe(true);
    expect(isQueueableWrite('put', '/api/teacher/pathways/p/steps/s')).toBe(true);
    expect(isQueueableWrite('post', '/api/teacher/reading-groups/g/activities/a/done')).toBe(true);
    expect(isQueueableWrite('post', '/api/messages/conversations')).toBe(false);
  });

  it('treats the same mark as already saved', () => {
    expect(sameQueuedMark({
      saved: { marks_obtained: 8, teacher_feedback: '' },
      yours: { marks_obtained: '8', teacher_feedback: null },
    })).toBe(true);
    expect(sameQueuedMark({
      saved: { marks_obtained: 8, teacher_feedback: null },
      yours: { marks_obtained: 4, teacher_feedback: null },
    })).toBe(false);
  });

  it('shows a queued mark on the cached sheet', () => {
    const next = patchCachedBody(
      {
        key: 'get /api/teacher/assessments/a-1/marks',
        body: {
          data: {
            assessment: { total_marks: 10 },
            marks: [{ learner_id: 'l-1', marks_obtained: 6, teacher_feedback: null }],
          },
        },
      },
      {
        method: 'put',
        url: '/api/teacher/assessments/a-1/marks',
        body: { marks: [{ learner_id: 'l-1', marks_obtained: 9, teacher_feedback: 'Lovely' }] },
      },
    );
    expect(next.data.marks[0]).toMatchObject({ marks_obtained: 9, percentage: 90, teacher_feedback: 'Lovely' });
  });

  it('drops the saved-time check when the teacher keeps their marks', () => {
    expect(withoutMarkStamp({
      marks: [{ learner_id: 'l-1', marks_obtained: 4, updated_at: '2026-03-01T00:00:00.000Z' }],
    }).marks[0]).toEqual({ learner_id: 'l-1', marks_obtained: 4 });
  });

  it('expires the copy 14 days after sign-in', () => {
    const signedInAt = 1_000;
    expect(isCacheExpired(signedInAt, signedInAt + CACHE_MS)).toBe(false);
    expect(isCacheExpired(signedInAt, signedInAt + CACHE_MS + 1)).toBe(true);
    expect(isCacheExpired(null)).toBe(false);
  });
});

describe('mark conflict', () => {
  it('shows both versions and records the choice', async () => {
    const user = userEvent.setup();
    const onKeepMine = vi.fn();
    const onKeepSaved = vi.fn();
    render(
      <MarkConflictDialog
        conflicts={[{
          learner_id: 'l-1',
          first_name: 'Anele',
          last_name: 'Adams',
          yours: { marks_obtained: 4 },
          saved: { marks_obtained: 8 },
        }]}
        onKeepMine={onKeepMine}
        onKeepSaved={onKeepSaved}
      />,
    );

    expect(screen.getByRole('dialog', { name: /changed on another device/i })).toHaveTextContent('Yours: 4');
    expect(screen.getByRole('dialog')).toHaveTextContent('Saved: 8');
    await user.click(screen.getByRole('button', { name: 'Keep my marks' }));
    expect(onKeepMine).toHaveBeenCalledOnce();
    await user.click(screen.getByRole('button', { name: 'Keep the saved marks' }));
    expect(onKeepSaved).toHaveBeenCalledOnce();
  });
});
