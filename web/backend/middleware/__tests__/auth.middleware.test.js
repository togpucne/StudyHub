import test from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { verifyToken } from '../auth.middleware.js';

const JWT_SECRET = process.env.JWT_SECRET || 'studyhub_jwt_secret_2024!@#$';

// Mock helper for Express req, res, next
const createMockContext = (headers = {}) => {
  const req = {
    headers,
    query: {},
  };
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  let nextCalled = false;
  const next = () => {
    nextCalled = true;
  };
  return { req, res, next, getNextCalled: () => nextCalled };
};

test('verifyToken Middleware', async (t) => {
  await t.test('returns NO_TOKEN (401) when no authorization header is provided', async () => {
    const { req, res, next } = createMockContext();
    await verifyToken(req, res, next);

    assert.equal(res.statusCode, 401);
    assert.equal(res.body?.code, 'NO_TOKEN');
  });

  await t.test('returns TOKEN_EXPIRED (401) when access token has expired', async () => {
    const expiredToken = jwt.sign({ id: '507f1f77bcf86cd799439011' }, JWT_SECRET, {
      expiresIn: '-1s',
    });

    const { req, res, next } = createMockContext({
      authorization: `Bearer ${expiredToken}`,
    });

    await verifyToken(req, res, next);

    assert.equal(res.statusCode, 401);
    assert.equal(res.body?.code, 'TOKEN_EXPIRED');
    assert.equal(res.body?.message, 'Token đã hết hạn');
  });

  await t.test('returns INVALID_TOKEN (401) when access token has invalid signature', async () => {
    const invalidToken = jwt.sign({ id: '507f1f77bcf86cd799439011' }, 'wrong_secret');

    const { req, res, next } = createMockContext({
      authorization: `Bearer ${invalidToken}`,
    });

    await verifyToken(req, res, next);

    assert.equal(res.statusCode, 401);
    assert.equal(res.body?.code, 'INVALID_TOKEN');
    assert.equal(res.body?.message, 'Token không hợp lệ');
  });
});
