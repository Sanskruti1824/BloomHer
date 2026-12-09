import jwt from 'jsonwebtoken';

export const AUTH_COOKIE_NAME = 'herhealth_session';
export const AUTH_TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7;

export function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || Buffer.byteLength(secret, 'utf8') < 32) {
    throw new Error('JWT_SECRET must contain at least 32 characters. Set it in backend/.env.');
  }
  return secret;
}

export function issueAuthToken(userId, tokenVersion = 0) {
  return jwt.sign({ ver: tokenVersion }, getJwtSecret(), {
    subject: userId.toString(),
    expiresIn: AUTH_TOKEN_TTL_SECONDS,
    issuer: 'herhealth-ai',
    audience: 'herhealth-ai-client',
    algorithm: 'HS256',
  });
}

export function authCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: AUTH_TOKEN_TTL_SECONDS * 1000,
  };
}

export function clearAuthCookieOptions() {
  const { maxAge: _maxAge, ...options } = authCookieOptions();
  return options;
}
