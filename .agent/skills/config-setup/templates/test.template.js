import request from 'supertest';
import app from '../index.js'; // Import the decoupled app, not the server

describe('Health Checks', () => {
  it('GET /health/ready should return 200 OK', async () => {
    const res = await request(app).get('/health/ready');
    expect(res.statusCode).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body).toHaveProperty('timestamp');
  });
});
