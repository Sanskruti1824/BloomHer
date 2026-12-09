import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { AUTH_COOKIE_NAME, authCookieOptions, clearAuthCookieOptions, issueAuthToken } from '../utils/auth.js';

const SALT_ROUNDS = 12;

export function toPublicUser(user) {
  return {
    id: user.id ?? user._id.toString(),
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
  };
}

function sendSignedIn(response, user, status = 200) {
  const token = issueAuthToken(user._id, user.tokenVersion ?? 0);
  response.cookie(AUTH_COOKIE_NAME, token, authCookieOptions());
  return response.status(status).json({ success: true, data: { user: toPublicUser(user) } });
}

export async function register(request, response) {
  const { name, email, password } = request.body;
  const existingUser = await User.findOne({ email });
  if (existingUser) {
    return response.status(409).json({ success: false, error: { message: 'An account with that email already exists.', fields: { email: 'This email is already registered.' } } });
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const user = await User.create({ name, email, passwordHash, privacyConsentAt: new Date() });
  return sendSignedIn(response, user, 201);
}

export async function login(request, response) {
  const { email, password } = request.body;
  const user = await User.findOne({ email }).select('+passwordHash +tokenVersion +deletionInProgress');
  if (user?.deletionInProgress) {
    return response.status(401).json({ success: false, error: { message: 'This account is being permanently deleted and cannot be signed in.' } });
  }
  const passwordMatches = user ? await user.comparePassword(password) : false;
  if (!passwordMatches) {
    return response.status(401).json({ success: false, error: { message: 'Email or password is incorrect.' } });
  }
  return sendSignedIn(response, user);
}

export function me(request, response) {
  return response.status(200).json({ success: true, data: { user: toPublicUser(request.user) } });
}

export async function logout(request, response) {
  await User.updateOne({ _id: request.user._id }, { $inc: { tokenVersion: 1 } });
  response.clearCookie(AUTH_COOKIE_NAME, clearAuthCookieOptions());
  return response.status(200).json({ success: true, data: { message: 'You have been signed out.' } });
}
