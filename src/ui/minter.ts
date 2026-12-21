// The state of the minting tool, shared by the Mint and /authorize pages:
// the header and payload as the Author typed them, how to sign, and the
// Token that results. The Token is re-minted on every change.
import { useCallback, useEffect, useMemo, useState } from 'preact/hooks';
import { kidFor, type SigningAlg } from '../issuer/keys.ts';
import { throwawayKeys, type ThrowawayKeys } from '../jwt/keys.ts';
import { mint, type Minted, type SigningMode } from '../jwt/mint.ts';
import { defaultHeader, presetById, type Claims, type PresetId } from '../mint/presets.ts';
import type { SharedState } from '../mint/share.ts';
import { applyTrap, type EditorState, type Trap, type TrapContext } from '../traps/catalogue.ts';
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
  { value: 'issuer-RS256', label: 'The issuer’s RS256 key' },
  { value: 'issuer-ES256', label: 'The issuer’s ES256 key' },
  { value: 'throwaway-RS256', label: 'A throwaway RS256 key, not in the JWKS' },
  { value: 'throwaway-ES256', label: 'A throwaway ES256 key, not in the JWKS' },
  { value: 'hmac', label: 'HS256, keyed with the issuer’s public key' },
  { value: 'tampered', label: 'The issuer’s key, before the payload was edited' },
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
  activeTrap?: string;
  shared: SharedState;
  setHeaderText: (text: string) => void;
  setPayloadText: (text: string) => void;
  choose: (choice: SigningChoice) => Promise<void>;
  pickPreset: (id: PresetId) => void;
  pickTrap: (trap: Trap) => Promise<void>;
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
  throwaway: ThrowawayKeys,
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
      return { header: { ...withoutJwk, alg, kid: throwaway[alg].kid }, signing: { kind: 'throwaway' } };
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

export function initialState(request?: RequestValues, preset: PresetId = 'minimal'): EditorState {
  const payload = presetById(preset).claims({ issuer: ISSUER, now: nowSeconds() });
  return {
    header: defaultHeader(),
    payload: request ? { ...payload, aud: request.clientId, nonce: request.nonce, ...request.extra } : payload,
    signing: { kind: 'issuer' },
  };
}

export function useMinter(initial: SharedState, request?: RequestValues): Minter {
  const [headerText, setHeaderTextState] = useState(initial.header);
  const [payloadText, setPayloadTextState] = useState(initial.payload);
  const [signing, setSigning] = useState<SigningMode>(initial.signing);
  const [activePreset, setActivePreset] = useState<PresetId | undefined>();
  const [activeTrap, setActiveTrap] = useState<string>();
  const [result, setResult] = useState<MintResult>({ ok: 'pending' });

  // Start making the throwaway keys early; RSA key generation takes a moment.
  // Throwaway keys live only in this browser, so a share link that used one
  // names the sender's key: point the header at this browser's key instead.
  useEffect(() => {
    void throwawayKeys().then((keys) => {
      if (initial.signing.kind !== 'throwaway') return;
      const parsed = parseObject(initial.header, 'The header');
      if (!parsed.ok || typeof parsed.value.kid !== 'string' || !parsed.value.kid.startsWith('throwaway-')) return;
      const key = keys[signingAlgOf(parsed.value)];
      const header: Claims = { ...parsed.value, kid: key.kid };
      if (header.jwk !== undefined) header.jwk = key.publicJwk;
      setHeaderTextState((current) => (current === initial.header ? formatJson(header) : current));
    });
  }, []);

  const header = useMemo(() => parseObject(headerText, 'The header'), [headerText]);
  const payload = useMemo(() => parseObject(payloadText, 'The payload'), [payloadText]);

  useEffect(() => {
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
    setActiveTrap(undefined);
  }, []);

  const setPayloadText = useCallback((text: string) => {
    setPayloadTextState(text);
    setActivePreset(undefined);
    setActiveTrap(undefined);
  }, []);

  const choose = useCallback(
    async (choice: SigningChoice) => {
      setActiveTrap(undefined);
      const throwaway = await throwawayKeys();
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
      setState(initialState(request, id));
      setActivePreset(id);
      setActiveTrap(undefined);
    },
    [request, setState],
  );

  const pickTrap = useCallback(
    async (trap: Trap) => {
      const throwaway = await throwawayKeys();
      const base: EditorState =
        header.ok && payload.ok ? { header: header.value, payload: payload.value, signing } : initialState(request);
      const ctx: TrapContext = {
        issuer: ISSUER,
        now: nowSeconds(),
        throwaway,
        request: request && { clientId: request.clientId, nonce: request.nonce },
      };
      setState(applyTrap(trap, base, ctx));
      setActiveTrap(trap.id);
    },
    [header, payload, signing, request, setState],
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
    activeTrap,
    shared: { header: headerText, payload: payloadText, signing },
    setHeaderText,
    setPayloadText,
    choose,
    pickPreset,
    pickTrap,
  };
}
