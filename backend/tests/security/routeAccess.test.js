import { beforeAll, describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../../src/app.js';
import authRoutes from '../../src/routes/authRoutes.js';
import superAdminRoutes from '../../src/routes/superAdminRoutes.js';
import schoolAdminRoutes from '../../src/routes/schoolAdminRoutes.js';
import teacherRoutes from '../../src/routes/teacherRoutes.js';
import curriculumRoutes from '../../src/routes/curriculumRoutes.js';
import parentRoutes from '../../src/routes/parentRoutes.js';
import messageRoutes from '../../src/routes/messageRoutes.js';
import notificationRoutes from '../../src/routes/notificationRoutes.js';
import privacyRoutes from '../../src/routes/privacyRoutes.js';
import searchRoutes from '../../src/routes/searchRoutes.js';
import { resetDb } from '../helpers/db.js';
import { authHeader, createUser } from '../helpers/factories.js';

// Every API route, read from the routers themselves, so a new endpoint is
// checked automatically: without a token it must answer 401 (unless it is
// meant to be public), and a role-only router must refuse the other roles.

const ROLES = ['super_admin', 'school_admin', 'teacher', 'parent'];

const MOUNTS = [
  ['/api/auth', authRoutes, ROLES],
  ['/api/super-admin', superAdminRoutes, ['super_admin']],
  ['/api/school-admin', schoolAdminRoutes, ['school_admin']],
  ['/api/teacher', teacherRoutes, ['teacher']],
  ['/api/curriculum', curriculumRoutes, ROLES],
  ['/api/parent', parentRoutes, ['parent']],
  ['/api/messages', messageRoutes, ['school_admin', 'teacher', 'parent']],
  ['/api/notifications', notificationRoutes, ROLES],
  ['/api/privacy', privacyRoutes, ROLES],
  ['/api/search', searchRoutes, ROLES],
];

/** Routes anyone may call without signing in. */
const PUBLIC = new Set([
  'POST /api/auth/login',
  'POST /api/auth/forgot-password',
  'POST /api/auth/reset-password',
  'GET /api/auth/demo',
  'POST /api/auth/demo-login',
  'GET /api/privacy/',
]);

const ID = '00000000-0000-4000-8000-000000000000';

const routes = MOUNTS.flatMap(([prefix, router, roles]) =>
  router.stack
    .filter((layer) => layer.route)
    .flatMap((layer) =>
      Object.keys(layer.route.methods).map((method) => ({
        method: method.toUpperCase(),
        path: `${prefix}${layer.route.path}`.replace(/:[A-Za-z]+/g, ID),
        key: `${method.toUpperCase()} ${prefix}${layer.route.path}`,
        roles,
      }))
    )
);

const call = (route, headers = {}) => request(app)[route.method.toLowerCase()](route.path).set(headers).send({});

let tokens;

beforeAll(async () => {
  await resetDb();
  tokens = {};
  for (const role of ROLES) {
    const user = await createUser({ role, school_id: role === 'parent' || role === 'super_admin' ? null : undefined });
    tokens[role] = authHeader(user);
  }
});

describe('route access', () => {
  it('finds every route (so nothing is skipped silently)', () => {
    expect(routes.length).toBeGreaterThan(90);
    for (const key of PUBLIC) expect(routes.map((r) => r.key), key).toContain(key);
  });

  it('refuses every non-public route without a token', async () => {
    const open = [];
    for (const route of routes.filter((r) => !PUBLIC.has(r.key))) {
      const res = await call(route);
      if (res.status !== 401) open.push(`${route.key} → ${res.status}`);
    }
    expect(open).toEqual([]);
  });

  it('refuses a role-only router to every other role', async () => {
    const leaks = [];
    for (const route of routes.filter((r) => r.roles.length < ROLES.length && !PUBLIC.has(r.key))) {
      for (const role of ROLES.filter((r) => !route.roles.includes(r))) {
        const res = await call(route, tokens[role]);
        if (res.status !== 403) leaks.push(`${role}: ${route.key} → ${res.status}`);
      }
    }
    expect(leaks).toEqual([]);
  });

  it('rejects a forged token', async () => {
    const res = await request(app).get('/api/auth/profile').set('Authorization', 'Bearer not-a-real-token');
    expect(res.status).toBe(401);
  });
});
