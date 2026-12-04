import { describe, it, expect, vi } from 'vitest';
import toast from 'react-hot-toast';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { tokenStore } from '../lib/http';
import { videoProvider } from '../lib/videoLinks';
import { fail, mockApi, renderApp, TEACHER } from './utils';

// R1: resources while creating an assessment, and video links that play inside Edulens.
const ok = (data, message) => ({ status: 'success', ...(message && { message }), data });

const CLASS = {
  class_id: 'class-1a',
  class_name: 'Grade 1A',
  grade_level: '1',
  academic_year: 2026,
  is_active: true,
  is_primary: true,
  learner_count: 2,
  teachers: [{ user_id: 'u-teacher', first_name: 'Thandi', last_name: 'Nkosi', is_primary: true, is_active: true }],
};

const ASSESSMENT = {
  assessment_id: 'as-new',
  assessment_name: 'Shapes quiz',
  assessment_type: 'test',
  class_id: 'class-1a',
  class_name: 'Grade 1A',
  class_is_active: true,
  term_number: '4',
  total_marks: '10.00',
  scheduled_date: '2026-10-05',
  learner_count: 2,
  marked_count: 0,
};

const VIDEO = {
  resource_id: 'r-video',
  resource_name: 'Shapes song',
  resource_type: 'video',
  resource_url: 'https://youtu.be/dQw4w9WgXcQ',
  video: { provider: 'youtube', provider_name: 'YouTube', embed_url: 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ' },
};

const asTeacher = (routes = {}) => {
  tokenStore.set('teacher-token');
  return mockApi({
    'GET /api/auth/profile': ok({ user: TEACHER }),
    'GET /api/teacher/classes': ok({ classes: [CLASS] }),
    'GET /api/teacher/assessments': ok({ assessments: [] }),
    'GET /api/teacher/assessments/options': ok({ class: CLASS, subjects: [] }),
    'POST /api/teacher/assessments': ({ body }) => ok({ assessment: { ...ASSESSMENT, ...body, assessment_id: 'as-new' } }, 'Created'),
    'GET /api/teacher/assessments/as-new': ok({ assessment: ASSESSMENT, resources: [] }),
    'GET /api/teacher/assessments/as-new/marks': ok({ assessment: ASSESSMENT, marks: [] }),
    ...routes,
  });
};

const openNewAssessment = async (user) => {
  renderApp('/teacher/assessments');
  await user.click(await screen.findByRole('button', { name: 'Create your first assessment' }));
  const dialog = await screen.findByRole('dialog', { name: 'New assessment' });
  await user.type(within(dialog).getByLabelText('Name'), 'Shapes quiz');
  await user.type(within(dialog).getByLabelText('Total marks'), '10');
  return dialog;
};

const file = (name, size = 1000, type = 'application/pdf') => {
  const f = new File(['x'], name, { type });
  Object.defineProperty(f, 'size', { value: size });
  return f;
};

describe('video links', () => {
  it('are recognised for YouTube, Vimeo and Google Drive only', () => {
    expect(videoProvider('https://youtu.be/dQw4w9WgXcQ')).toBe('YouTube');
    expect(videoProvider('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe('YouTube');
    expect(videoProvider('https://vimeo.com/76979871')).toBe('Vimeo');
    expect(videoProvider('https://drive.google.com/file/d/1AbCdEfGhIjKlMnOp/view')).toBe('Google Drive');
    expect(videoProvider('https://www.youtube.com/watch?v=short')).toBeNull();
    expect(videoProvider('https://example.com/video.mp4')).toBeNull();
    expect(videoProvider('not a link')).toBeNull();
  });
});

describe('resources while creating an assessment', () => {
  it('attaches files and a video link, refusing the wrong files up front, and sends them after creating', async () => {
    const user = userEvent.setup({ applyAccept: false });
    // (The toaster isn't mounted in tests, so check what was announced.)
    const success = vi.spyOn(toast, 'success');
    const requests = asTeacher({
      'POST /api/teacher/assessments/as-new/resources': ok({ resource: {} }, 'Added'),
    });
    const dialog = await openNewAssessment(user);

    await user.upload(within(dialog).getByLabelText('Attach files'), [
      file('memo.pdf'),
      file('virus.exe', 100, 'application/octet-stream'),
      file('huge.pdf', 6 * 1024 * 1024),
    ]);
    const list = within(dialog).getByRole('list', { name: 'Resources to add' });
    expect(within(list).getByText('memo.pdf')).toBeInTheDocument();
    expect(within(dialog).getByRole('alert')).toHaveTextContent('virus.exe: not a PDF, Word, PowerPoint, text file or image');
    expect(within(dialog).getByRole('alert')).toHaveTextContent('huge.pdf: larger than 5 MB');

    await user.click(within(dialog).getByRole('button', { name: /Add a link or video/ }));
    await user.type(within(dialog).getByLabelText('Link'), 'not a link');
    await user.click(within(dialog).getByRole('button', { name: 'Add link' }));
    expect(within(dialog).getByText('Enter a link starting with https://')).toBeInTheDocument();
    await user.clear(within(dialog).getByLabelText('Link'));
    await user.type(within(dialog).getByLabelText('Link'), 'https://youtu.be/dQw4w9WgXcQ');
    expect(within(dialog).getByText(/A YouTube video: it will play inside Edulens/)).toBeInTheDocument();
    await user.type(within(dialog).getByLabelText('Name (optional)'), 'Shapes song');
    await user.click(within(dialog).getByRole('button', { name: 'Add link' }));
    expect(within(list).getByText('Shapes song')).toBeInTheDocument();
    expect(within(list).getByText('YouTube video')).toBeInTheDocument();

    // Changed my mind about one: remove it.
    await user.upload(within(dialog).getByLabelText('Attach files'), [file('extra.png', 2000, 'image/png')]);
    await user.click(within(dialog).getByRole('button', { name: 'Remove extra.png' }));

    await user.click(within(dialog).getByRole('button', { name: 'Create assessment' }));
    await waitFor(() => expect(requests.filter((r) => r.url === '/api/teacher/assessments/as-new/resources')).toHaveLength(2));
    const [first, second] = requests.filter((r) => r.url === '/api/teacher/assessments/as-new/resources');
    expect(first.body).toBeInstanceOf(FormData);
    expect(first.body.get('file').name).toBe('memo.pdf');
    expect(second.body).toEqual({ resource_url: 'https://youtu.be/dQw4w9WgXcQ', resource_name: 'Shapes song' });
    // The assessment was created before its resources.
    const order = requests.map((r) => `${r.method} ${r.url}`);
    expect(order.indexOf('POST /api/teacher/assessments')).toBeLessThan(order.indexOf('POST /api/teacher/assessments/as-new/resources'));
    await waitFor(() => expect(success).toHaveBeenCalledWith('Shapes quiz created with 2 resources'));
  });

  it('still creates the assessment when a resource can’t be added, and says which', async () => {
    const user = userEvent.setup();
    asTeacher({
      'POST /api/teacher/assessments/as-new/resources': fail(400, 'The file is larger than 5 MB.'),
    });
    const error = vi.spyOn(toast, 'error');
    const dialog = await openNewAssessment(user);
    await user.click(within(dialog).getByRole('button', { name: /Add a link or video/ }));
    await user.type(within(dialog).getByLabelText('Link'), 'https://example.com/song');
    await user.click(within(dialog).getByRole('button', { name: 'Add link' }));
    await user.click(within(dialog).getByRole('button', { name: 'Create assessment' }));

    await waitFor(() =>
      expect(error).toHaveBeenCalledWith('Couldn’t add https://example.com/song. You can add it on the assessment’s page.', { duration: 8000 })
    );
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'New assessment' })).not.toBeInTheDocument());
  });
});

describe('playing a video resource', () => {
  it('opens the player inside Edulens, with a link out', async () => {
    const user = userEvent.setup();
    asTeacher({
      'GET /api/teacher/assessments/as-new': ok({ assessment: ASSESSMENT, resources: [VIDEO] }),
    });
    renderApp('/teacher/assessments/as-new');

    expect(await screen.findByText('YouTube video')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Play Shapes song' }));
    const player = await screen.findByRole('dialog', { name: 'Shapes song' });
    const frame = player.querySelector('iframe');
    expect(frame).toHaveAttribute('src', 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');
    expect(frame).toHaveAttribute('title', 'Shapes song (YouTube video)');
    expect(within(player).getByRole('link', { name: /Open on YouTube/ })).toHaveAttribute('href', 'https://youtu.be/dQw4w9WgXcQ');
  });
});
