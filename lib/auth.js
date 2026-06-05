import { SignJWT, jwtVerify } from 'jose';
import bcrypt from 'bcryptjs';
import { getSql } from './db';

const getSecret = () => {
  const s = process.env.AUTH_SECRET || 'dev-secret-change-me-please-32chars-min';
  return new TextEncoder().encode(s);
};

export const COOKIE_NAME = 'roadbook_session';

export async function createToken(payload) {
  return await new SignJWT(payload)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('30d')
    .sign(getSecret());
}

export async function verifyToken(token) {
  try {
    const { payload } = await jwtVerify(token, getSecret());
    return payload;
  } catch {
    return null;
  }
}

export function getCookieFromRequest(request) {
  const cookieHeader = request.headers.get('cookie') || '';
  const match = cookieHeader.split(';').map(c => c.trim()).find(c => c.startsWith(`${COOKIE_NAME}=`));
  if (!match) return null;
  return decodeURIComponent(match.split('=')[1]);
}

export async function getSession(request) {
  const token = getCookieFromRequest(request);
  if (!token) return null;
  return await verifyToken(token);
}

export function setSessionCookieHeader(token) {
  const maxAge = 60 * 60 * 24 * 30;
  return `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}; Secure`;
}

export function clearSessionCookieHeader() {
  return `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0; Secure`;
}

export async function hashPassword(plain) {
  return await bcrypt.hash(plain, 10);
}
export async function comparePassword(plain, hash) {
  return await bcrypt.compare(plain, hash);
}

// Admin login: try DB user first (if email provided), else legacy ADMIN_PASSWORD
export async function authenticateAdmin({ email, password }) {
  if (email) {
    const sql = getSql();
    const rows = await sql`SELECT id, email, password_hash, name FROM admin_users WHERE email = ${email.toLowerCase()}`;
    if (rows.length === 0) return null;
    const ok = await comparePassword(password, rows[0].password_hash);
    if (!ok) return null;
    return { id: rows[0].id, email: rows[0].email, name: rows[0].name };
  }
  // Legacy single password (master)
  const expected = process.env.ADMIN_PASSWORD || 'admin2025';
  if (password !== expected) return null;
  return { id: 'master', email: null, name: 'Master' };
}
