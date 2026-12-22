// The small grey hints shown next to some top-level claims and header
// members: readable times, and where a value came from.
import { SIGNING_ALGS, kidFor } from '../issuer/keys.ts';

export type Hints = Record<string, string>;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatUtc(seconds: number): string {
  const d = new Date(seconds * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}, ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())} UTC`;
}

export function formatRelative(seconds: number, now: number): string {
  const diff = seconds - now;
  const abs = Math.abs(diff);
  let amount: string;
  if (abs < 60) return diff >= 0 ? 'in under a minute' : 'under a minute ago';
  if (abs < 2 * 3600) amount = `${Math.round(abs / 60)} min`;
  else if (abs < 2 * 86400) amount = `${Math.round(abs / 3600)} h`;
  else amount = `${Math.round(abs / 86400)} days`;
  return diff >= 0 ? `in ${amount}` : `${amount} ago`;
}

export function payloadHints(
  payload: Record<string, unknown>,
  now: number,
  request?: { clientId: string; nonce: string },
): Hints {
  const hints: Hints = {};
  const { iat, nbf, exp } = payload;
  if (typeof iat === 'number') hints.iat = iat > now + 60 ? `${formatUtc(iat)}, in the future` : formatUtc(iat);
  if (typeof nbf === 'number') hints.nbf = nbf === iat ? 'same as iat' : formatRelative(nbf, now);
  if (typeof exp === 'number') hints.exp = exp < now ? `expired ${formatRelative(exp, now)}` : formatRelative(exp, now);
  if (request) {
    const aud = payload.aud;
    if (aud === request.clientId || (Array.isArray(aud) && aud.includes(request.clientId))) hints.aud = 'from client_id';
    if (payload.nonce === request.nonce) hints.nonce = 'from the request';
  }
  return hints;
}

export function headerHints(header: Record<string, unknown>): Hints {
  const hints: Hints = {};
  const alg = SIGNING_ALGS.find((a) => kidFor(a) === header.kid);
  if (alg) hints.kid = `this issuer’s ${alg} key`;
  else if (typeof header.kid === 'string') hints.kid = 'not one of this issuer’s keys';
  return hints;
}
