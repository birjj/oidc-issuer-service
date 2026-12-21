// Share links: the editor state, encoded into the URL fragment so it never
// reaches a server.
import { decodeText, encodeText } from '../jwt/base64url.ts';
import type { SigningMode } from '../jwt/mint.ts';

export interface SharedState {
  header: string;
  payload: string;
  signing: SigningMode;
}

const PREFIX = '#s=';

export function encodeShare(state: SharedState): string {
  return PREFIX + encodeText(JSON.stringify({ v: 1, h: state.header, p: state.payload, s: state.signing }));
}

export function decodeShare(hash: string): SharedState | undefined {
  if (!hash.startsWith(PREFIX)) return undefined;
  try {
    const data = JSON.parse(decodeText(hash.slice(PREFIX.length)));
    if (data?.v !== 1 || typeof data.h !== 'string' || typeof data.p !== 'string' || typeof data.s?.kind !== 'string') {
      return undefined;
    }
    return { header: data.h, payload: data.p, signing: data.s };
  } catch {
    return undefined;
  }
}
