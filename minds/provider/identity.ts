import { createPublicKey, timingSafeEqual, verify } from 'node:crypto';
import { z } from 'zod';

export const ISSUER = 'https://auth.openai.com';
const JWKS_URL = `${ISSUER}/.well-known/jwks.json`;
const LEEWAY = 60;

export interface VerifiedIdentity { subject: string; email?: string }

const Header = z.object({ alg: z.literal('RS256'), kid: z.string().min(1) });
const Claims = z.object({
  iss: z.literal(ISSUER),
  aud: z.union([z.string(), z.array(z.string())]),
  azp: z.string().optional(),
  sub: z.string().trim().min(1),
  exp: z.number(),
  iat: z.number(),
  nbf: z.number().optional(),
  nonce: z.string().min(1),
  email: z.string().optional(),
});
const Keys = z.object({
  keys: z.array(z.looseObject({ kty: z.string(), kid: z.string().optional(), use: z.string().optional(), alg: z.string().optional() })),
});

export function sameSecret(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

const part = (s: string): unknown => JSON.parse(Buffer.from(s, 'base64url').toString('utf8'));

/** Keys come only from the fixed issuer address, never from anything named inside the token. */
export async function verifyIdToken(token: string, clientId: string, nonce: string, signal: AbortSignal): Promise<VerifiedIdentity> {
  const pieces = token.split('.');
  if (pieces.length !== 3) throw new Error('The identity token is malformed');
  const [head, body, signature] = pieces as [string, string, string];
  const header = Header.parse(part(head));
  const response = await fetch(JWKS_URL, { signal, redirect: 'error' });
  if (!response.ok) throw new Error('The issuer keys could not be read');
  const matching = Keys.parse(await response.json()).keys.filter(
    (k) => k.kid === header.kid && k.kty === 'RSA' && (k.use ?? 'sig') === 'sig' && (k.alg ?? 'RS256') === 'RS256',
  );
  if (matching.length !== 1) throw new Error('No single issuer key matches the identity token');
  const key = createPublicKey({ key: matching[0] as JsonWebKey, format: 'jwk' });
  if (!verify('RSA-SHA256', Buffer.from(`${head}.${body}`), key, Buffer.from(signature, 'base64url'))) {
    throw new Error('The identity token signature is not valid');
  }
  const claims = Claims.parse(part(body));
  const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (!audiences.includes(clientId)) throw new Error('The identity token is for another client');
  if ((audiences.length > 1 || claims.azp !== undefined) && claims.azp !== clientId) throw new Error('The identity token is for another party');
  const now = Date.now() / 1000;
  if (claims.exp < now - LEEWAY) throw new Error('The identity token has expired');
  if (claims.iat > now + LEEWAY || (claims.nbf ?? 0) > now + LEEWAY) throw new Error('The identity token is not valid yet');
  if (!sameSecret(claims.nonce, nonce)) throw new Error('The identity token belongs to another attempt');
  return claims.email === undefined ? { subject: claims.sub } : { subject: claims.sub, email: claims.email };
}
