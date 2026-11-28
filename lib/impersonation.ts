import crypto from 'crypto';

const SECRET = process.env.IMPERSONATION_SECRET || process.env.NEXTAUTH_SECRET || 'dev-only-secret-change-me';
const TTL_MS = 5 * 60 * 1000;

export interface ImpersonationPayload {
  adminId: string;
  targetUserId: string;
  exp: number;
}

function sign(body: string) {
  return crypto.createHmac('sha256', SECRET).update(body).digest('base64url');
}

/** Short-lived (5 minute) signed token used by the super admin to log in as a school admin. */
export function signImpersonationToken(input: { adminId: string; targetUserId: string }) {
  const payload: ImpersonationPayload = { ...input, exp: Date.now() + TTL_MS };
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${body}.${sign(body)}`;
}

export function verifyImpersonationToken(token: string): ImpersonationPayload | null {
  const [body, signature] = token.split('.');
  if (!body || !signature) return null;

  const expected = sign(body);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as ImpersonationPayload;
    if (!payload.adminId || !payload.targetUserId) return null;
    if (!payload.exp || payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}
