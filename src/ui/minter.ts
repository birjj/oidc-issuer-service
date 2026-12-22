// The state of the minting tool, shared by the Mint and /authorize pages:
// the header and payload as the Author typed them, how to sign, and the
// Token that results. The Token is re-minted on every change.
import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { kidFor, type SigningAlg } from '../issuer/keys.ts';
import { throwawayKeys, type ThrowawayKeys } from '../jwt/keys.ts';
import { mint, type Minted, type SigningMode } from '../jwt/mint.ts';
import { defaultHeader, presetById, type Claims, type PresetId } from '../mint/presets.ts';
import type { SharedState } from '../mint/share.ts';
import type { EditorState } from '../bad-tokens/catalogue.ts';
import { formatJson, parseObject } from './json.tsx';
import { ISSUER, nowSeconds } from './common.tsx';

export type SigningChoice =
  | 'issuer-RS256'
  | 'issuer-ES256'
  | 'throwaway-RS256'
  | 'throwaway-ES256'
  | 'hmac'
  | 'none'
  | 'tampered';

export const SIGNING_CHOICES: { value: SigningChoice; label: string }[] = [
  { value: 'issuer-RS256', label: 'This issuer’s RS256 key' },
  { value: 'issuer-ES256', label: 'This issuer’s ES256 key' },
  { value: 'throwaway-RS256', label: 'A throwaway RS256 key (not in the JWKS)' },
  { value: 'throwaway-ES256', label: 'A throwaway ES256 key (not in the JWKS)' },
  { value: 'hmac', label: 'HS256, with this issuer’s public key as the secret' },
  { value: 'tampered', label: 'This issuer’s key, before the payload was edited' },
  { value: 'none', label: 'Nothing (unsigned)' },
];

export interface RequestValues {
  clientId: string;
  nonce: string;
  /** Claims the request needs whatever the Preset, such as auth_time. */
  extra?: Claims;
}

export type MintResult = { ok: true; minted: Minted } | { ok: false; error: string } | { ok: 'pending' };

export interface Minter {
  headerText: string;
  payloadText: string;
  signing: SigningMode;
  choice: SigningChoice;
  header: ReturnType<typeof parseObject>;
  payload: ReturnType<typeof parseObject>;
  result: MintResult;
  activePreset?: PresetId;
  activeBadToken?: string;
  /** The time the hints are relative to. */
  now: number;
  shared: SharedState;
  setHeaderText: (text: string) => void;
  setPayloadText: (text: string) => void;
  choose: (choice: SigningChoice) => Promise<void>;
  pickPreset: (id: PresetId) => void;
  load: (start: MinterStart) => void;
}

const signingAlgOf = (header: Claims): SigningAlg => (header.alg === 'ES256' ? 'ES256' : 'RS256');

export function choiceOf(signing: SigningMode, header: Claims | undefined): SigningChoice {
  const alg = header ? signingAlgOf(header) : 'RS256';
  switch (signing.kind) {
    case 'issuer':
      return `issuer-${alg}`;
    case 'throwaway':
      return `throwaway-${alg}`;
    case 'hmac-public-key':
      return 'hmac';
    default:
      return signing.kind;
  }
}

/** The header and signing a choice from the "Signed with" picker leads to. */
function applyChoice(
  choice: SigningChoice,
  header: Claims,
  payload: Claims | undefined,
  signing: SigningMode,
  /** Given for the throwaway choices, which need them. */
  throwaway: ThrowawayKeys | undefined,
): { header: Claims; signing: SigningMode } {
  const { jwk: _jwk, ...withoutJwk } = header;
  switch (choice) {
    case 'issuer-RS256':
    case 'issuer-ES256': {
      const alg = choice.slice(7) as SigningAlg;
      return { header: { ...withoutJwk, alg, kid: kidFor(alg) }, signing: { kind: 'issuer' } };
    }
    case 'throwaway-RS256':
    case 'throwaway-ES256': {
      const alg = choice.slice(10) as SigningAlg;
      return { header: { ...withoutJwk, alg, kid: throwaway![alg].kid }, signing: { kind: 'throwaway' } };
    }
    case 'hmac':
      return { header: { ...withoutJwk, alg: 'HS256', kid: header.kid ?? kidFor('RS256') }, signing: { kind: 'hmac-public-key' } };
    case 'none': {
      const { kid: _kid, ...rest } = withoutJwk;
      return { header: { ...rest, alg: 'none' }, signing: { kind: 'none' } };
    }
    case 'tampered': {
      const alg = signingAlgOf(header);
      return {
        header: { ...withoutJwk, alg, kid: kidFor(alg) },
        signing: { kind: 'tampered', signedPayload: payload ?? (signing.kind === 'tampered' ? signing.signedPayload : {}) },
      };
    }
  }
}

export function initialState(request?: RequestValues, preset: PresetId = 'minimal', now = nowSeconds()): EditorState {
  const payload = presetById(preset).claims({ issuer: ISSUER, now });
  return {
    header: defaultHeader(),
    payload: request ? { ...payload, aud: request.clientId, nonce: request.nonce, ...request.extra } : payload,
    signing: { kind: 'issuer' },
  };
}

/** Where the minting tool starts. */
export interface MinterStart {
  shared: SharedState;
  /**
   * The time the hints are relative to. It is given, not read from the
   * clock, so a page drawn at build time and its first render in the
   * browser agree.
   */
  now: number;
  /** The Preset the state was made from, if any. */
  preset?: PresetId;
  /** The Token for this state, if it was minted already (when the page was built). */
  minted?: Minted;
}

export function useMinter(start: MinterStart, request?: RequestValues): Minter {
  const [headerText, setHeaderTextState] = useState(start.shared.header);
  const [payloadText, setPayloadTextState] = useState(start.shared.payload);
  const [signing, setSigning] = useState<SigningMode>(start.shared.signing);
  const [now, setNow] = useState(start.now);
  const [activePreset, setActivePreset] = useState<PresetId | undefined>(start.preset);
  // Opened from a Bad Token on /bad-tokens: say so until the Author edits.
  const [activeBadToken, setActiveBadToken] = useState<string | undefined>(start.shared.badToken);
  const [result, setResult] = useState<MintResult>(start.minted ? { ok: true, minted: start.minted } : { ok: 'pending' });

  // Throwaway keys live only in this browser, so a share link that used one
  // names the sender's key: point the header at this browser's key instead.
  const adoptThrowawayKey = useCallback((shared: SharedState) => {
    if (shared.signing.kind !== 'throwaway') return;
    void throwawayKeys().then((keys) => {
      const parsed = parseObject(shared.header, 'The header');
      if (!parsed.ok || typeof parsed.value.kid !== 'string' || !parsed.value.kid.startsWith('throwaway-')) return;
      const key = keys[signingAlgOf(parsed.value)];
      const header: Claims = { ...parsed.value, kid: key.kid };
      if (header.jwk !== undefined) header.jwk = key.publicJwk;
      setHeaderTextState((current) => (current === shared.header ? formatJson(header) : current));
    });
  }, []);

  // Otherwise make the throwaway keys once the page is idle, so picking one
  // is instant; RSA key generation takes a moment.
  useEffect(() => {
    if (start.shared.signing.kind === 'throwaway') return adoptThrowawayKey(start.shared);
    const warm = () => void throwawayKeys();
    if ('requestIdleCallback' in window) requestIdleCallback(warm, { timeout: 2000 });
    else setTimeout(warm, 500);
  }, []);

  /** Replaces the whole state, as when the page opens a share link. */
  const load = useCallback(
    (next: MinterStart) => {
      setHeaderTextState(next.shared.header);
      setPayloadTextState(next.shared.payload);
      setSigning(next.shared.signing);
      setNow(next.now);
      setActivePreset(next.preset);
      setActiveBadToken(next.shared.badToken);
      adoptThrowawayKey(next.shared);
    },
    [adoptThrowawayKey],
  );

  const header = useMemo(() => parseObject(headerText, 'The header'), [headerText]);
  const payload = useMemo(() => parseObject(payloadText, 'The payload'), [payloadText]);

  // A Token minted with the page needs no minting again.
  const minted = useRef(start.minted !== undefined);
  useEffect(() => {
    if (minted.current) {
      minted.current = false;
      return;
    }
    if (!header.ok || !payload.ok) {
      setResult({ ok: false, error: header.ok ? (payload as { error: string }).error : header.error });
      return;
    }
    let current = true;
    mint(header.value, payload.value, signing).then(
      (minted) => current && setResult({ ok: true, minted }),
      (error: Error) => current && setResult({ ok: false, error: error.message }),
    );
    return () => {
      current = false;
    };
  }, [header, payload, signing]);

  const setState = useCallback((state: EditorState) => {
    setHeaderTextState(formatJson(state.header));
    setPayloadTextState(formatJson(state.payload));
    setSigning(state.signing);
  }, []);

  const setHeaderText = useCallback((text: string) => {
    setHeaderTextState(text);
    setActiveBadToken(undefined);
  }, []);

  const setPayloadText = useCallback((text: string) => {
    setPayloadTextState(text);
    setNow(nowSeconds());
    setActivePreset(undefined);
    setActiveBadToken(undefined);
  }, []);

  const choose = useCallback(
    async (choice: SigningChoice) => {
      setActiveBadToken(undefined);
      // Only wait for the throwaway keys if this choice uses one.
      const throwaway = choice.startsWith('throwaway-') ? await throwawayKeys() : undefined;
      const next = applyChoice(
        choice,
        header.ok ? header.value : defaultHeader(),
        payload.ok ? payload.value : undefined,
        signing,
        throwaway,
      );
      if (header.ok) setHeaderTextState(formatJson(next.header));
      setSigning(next.signing);
    },
    [header, payload, signing],
  );

  const pickPreset = useCallback(
    (id: PresetId) => {
      const time = nowSeconds();
      setState(initialState(request, id, time));
      setNow(time);
      setActivePreset(id);
      setActiveBadToken(undefined);
    },
    [request, setState],
  );

  return {
    headerText,
    payloadText,
    signing,
    choice: choiceOf(signing, header.ok ? header.value : undefined),
    header,
    payload,
    result,
    activePreset,
    activeBadToken,
    now,
    shared: { header: headerText, payload: payloadText, signing, badToken: activeBadToken },
    setHeaderText,
    setPayloadText,
    choose,
    pickPreset,
    load,
  };
}
