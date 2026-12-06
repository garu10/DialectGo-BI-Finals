import { jest } from '@jest/globals';
import jwt from 'jsonwebtoken';

process.env.NODE_ENV = 'test';
process.env.PORT = '5001';
process.env.ALLOWED_ORIGINS = 'http://localhost:5173';
process.env.LOG_LEVEL = 'fatal';
process.env.DB_HOST = '127.0.0.1';
process.env.DB_PORT = '3306';
process.env.DB_USER = 'dialectgo_app';
process.env.DB_PASSWORD = 'test_password';
process.env.DB_NAME = 'dialectgo_bi';
process.env.JWT_SECRET = 'test_jwt_secret_minimum_32_characters_long';

const mockQuery = jest.fn();

jest.unstable_mockModule('../src/config/db.js', () => ({
  pool: { query: mockQuery, getConnection: jest.fn() },
  pingDb: jest.fn().mockResolvedValue(undefined),
}));

const { default: request } = await import('supertest');
const { default: app } = await import('../src/app.js');

describe('API Health, Auth & Protected Routes', () => {
  beforeEach(() => {
    mockQuery.mockReset();
  });

  test('GET /api/health returns 200 with db up', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.db).toBe('up');
  });

  test('POST /api/auth/login validates email and password', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'not-an-email' });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  test('Protected routes require Bearer token', async () => {
    for (const endpoint of ['/api/languages', '/api/dictionary', '/api/corpus', '/api/wiki']) {
      const res = await request(app).get(endpoint);
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    }
  });

  test('GET /api/dictionary validates query params under Express 5 without mutating req.query', async () => {
    const token = jwt.sign(
      { id: '00000000-0000-0000-0000-000000000001', email: 'admin@dialectgo.com', role: 'admin' },
      process.env.JWT_SECRET
    );
    mockQuery
      .mockResolvedValueOnce([[]])
      .mockResolvedValueOnce([[{ total: 0 }]])
      .mockResolvedValueOnce([[{ total_entries: 0, web_ui_entries: 0, unlinked_entries: 0 }]])
      .mockResolvedValueOnce([[{ total_pairs: 0, web_ui_pairs: 0 }]]);

    const res = await request(app)
      .get('/api/dictionary?page=1&limit=20')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toEqual([]);
  });

  test('Unknown route returns 404 JSON envelope', async () => {
    const res = await request(app).get('/api/non-existent');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });
});
