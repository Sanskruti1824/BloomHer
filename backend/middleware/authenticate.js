import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { AUTH_COOKIE_NAME, clearAuthCookieOptions, getJwtSecret } from '../utils/auth.js';

export async function authenticate(request, response, next) {
  const token = request.cookies?.[AUTH_COOKIE_NAME];
  if (!token) {
    return response.status(401).json({ success: false, error: { message: 'Please sign in to continue.' } });
  }

  let payload;
  try {
    payload = jwt.verify(token, getJwtSecret(), {
      algorithms: ['HS256'],
      issuer: 'herhealth-ai',
      audience: 'herhealth-ai-client',
    });
  } catch {
    response.clearCookie(AUTH_COOKIE_NAME, clearAuthCookieOptions());
    return response.status(401).json({ success: false, error: { message: 'Your session is invalid or has expired. Please sign in again.' } });
  }

  try {
    const user = await User.findById(payload.sub).select('+tokenVersion +deletionInProgress');
    if (!user) {
      response.clearCookie(AUTH_COOKIE_NAME, clearAuthCookieOptions());
      return response.status(401).json({ success: false, error: { message: 'Your session is no longer valid. Please sign in again.' } });
    }
    if (payload.ver !== user.tokenVersion) {
      response.clearCookie(AUTH_COOKIE_NAME, clearAuthCookieOptions());
      return response.status(401).json({ success: false, error: { message: 'Your session has ended. Please sign in again.' } });
    }
    const isDeletionRetry = request.method === 'DELETE' && request.originalUrl.split('?')[0] === '/api/profile/account';
    if (user.deletionInProgress && !isDeletionRetry) {
      return response.status(423).json({ success: false, error: { message: 'This account is temporarily restricted while its deletion is being safely retried.' } });
    }
    request.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
}
