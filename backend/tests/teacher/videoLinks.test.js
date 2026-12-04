import { beforeEach, describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../../src/app.js';
import { videoFromUrl } from '../../src/services/videoLinks.js';
import { resetDb } from '../helpers/db.js';
import { assignTeacher, authHeader, createAssessment, createClass, createUser } from '../helpers/factories.js';

// R1: video links on assessment resources play inside Edulens.
describe('recognising video links', () => {
  it('YouTube in its usual forms, played from the no-cookie domain', () => {
    const embed = 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ';
    for (const url of [
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      'https://youtube.com/watch?v=dQw4w9WgXcQ&list=PL123',
      'https://m.youtube.com/watch?v=dQw4w9WgXcQ',
      'https://youtu.be/dQw4w9WgXcQ',
      'https://www.youtube.com/shorts/dQw4w9WgXcQ',
      'https://www.youtube.com/embed/dQw4w9WgXcQ',
    ]) {
      expect(videoFromUrl(url)).toEqual({ provider: 'youtube', provider_name: 'YouTube', embed_url: embed });
    }
    expect(videoFromUrl('https://youtu.be/dQw4w9WgXcQ?t=42').embed_url).toBe(`${embed}?start=42`);
  });

  it('Vimeo (with do-not-track, and unlisted videos) and Google Drive files', () => {
    expect(videoFromUrl('https://vimeo.com/76979871').embed_url).toBe('https://player.vimeo.com/video/76979871?dnt=1');
    expect(videoFromUrl('https://vimeo.com/76979871/abc123ef').embed_url).toBe('https://player.vimeo.com/video/76979871?dnt=1&h=abc123ef');
    expect(videoFromUrl('https://drive.google.com/file/d/1AbCdEfGhIjKlMnOp/view?usp=sharing')).toEqual({
      provider: 'drive',
      provider_name: 'Google Drive',
      embed_url: 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOp/preview',
    });
  });

  it('nothing else: other sites, broken ids, or lookalike hosts', () => {
    for (const url of [
      'https://www.youtube.com/watch?v=abc',
      'https://www.youtube.com/channel/UC123',
      'https://vimeo.com/channels/staffpicks',
      'https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOp',
      'https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ',
      'https://example.com/video.mp4',
      'javascript:alert(1)',
      'not a url',
    ]) {
      expect(videoFromUrl(url)).toBeNull();
    }
  });
});

describe('video resources', () => {
  let teacher;
  let klass;
  beforeEach(async () => {
    await resetDb();
    teacher = await createUser({ role: 'teacher' });
    klass = await createClass({ school_id: teacher.school_id });
    await assignTeacher(teacher, klass);
  });

  it('a video link is stored as a video and comes back with its player address', async () => {
    const assessment = await createAssessment({ teacher, klass });
    const base = `/api/teacher/assessments/${assessment.assessment_id}/resources`;
    const res = await request(app).post(base).set(authHeader(teacher)).send({ resource_url: 'https://youtu.be/dQw4w9WgXcQ' });
    expect(res.status).toBe(201);
    expect(res.body.data.resource).toMatchObject({
      resource_type: 'video',
      resource_name: 'YouTube video',
      video: { provider: 'youtube', embed_url: 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ' },
    });

    const plain = await request(app).post(base).set(authHeader(teacher)).send({ resource_url: 'https://example.com/song', resource_name: 'Song' });
    expect(plain.body.data.resource).toMatchObject({ resource_type: 'link', video: null });

    const details = await request(app).get(`/api/teacher/assessments/${assessment.assessment_id}`).set(authHeader(teacher));
    expect(details.body.data.resources.map((r) => [r.resource_name, r.video?.provider ?? null])).toEqual(
      expect.arrayContaining([['YouTube video', 'youtube'], ['Song', null]])
    );
  });

  it('the security policy lets only these players be embedded', async () => {
    const res = await request(app).get('/api/health');
    const frameSrc = res.headers['content-security-policy'].split(';').find((d) => d.trim().startsWith('frame-src'));
    expect(frameSrc.trim()).toBe('frame-src https://www.youtube-nocookie.com https://player.vimeo.com https://drive.google.com');
  });
});
