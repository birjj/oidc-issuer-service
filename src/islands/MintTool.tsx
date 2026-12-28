// The Mint page's tool. The page is drawn at build time with a token minted
// then; once it runs in the browser it starts over from a share link in the
// URL, or else from a fresh token, so the times are current.
import { useEffect, useMemo, useState } from 'preact/hooks';
import { PATHS } from '../issuer/metadata.ts';
import type { Minted } from '../jwt/mint.ts';
import { decodeShare, encodeShare } from '../mint/share.ts';
import type { EditorState } from '../bad-tokens/catalogue.ts';
import { ISSUER, nowSeconds, useCopy } from '../ui/common.tsx';
import { formatJson } from '../ui/json.tsx';
import { initialState, useMinter, type MinterStart } from '../ui/minter.ts';
import { InputCard, TokenCard } from '../ui/tool.tsx';

const textOf = (state: EditorState) => ({
  header: formatJson(state.header),
  payload: formatJson(state.payload),
  signing: state.signing,
});

/** A share link's state, or else a fresh token from the Minimal Preset. */
function startInBrowser(): MinterStart {
  const shared = decodeShare(location.hash);
  if (shared) return { shared, now: nowSeconds() };
  const now = nowSeconds();
  return { shared: textOf(initialState(undefined, 'minimal', now)), now, preset: 'minimal' };
}

interface Props {
  /** The Minimal Preset, as of the build. */
  state: EditorState;
  minted: Minted;
  now: number;
}

export default function MintTool({ state, minted, now }: Props) {
  const minter = useMinter(useMemo(() => ({ shared: textOf(state), now, preset: 'minimal', minted }), []));
  const { copied, copy } = useCopy();
  const share = encodeShare(minter.shared);
  const token = minter.result.ok === true ? minter.result.minted.token : undefined;

  // The share link of the state the page opened with, once it has.
  const [opened, setOpened] = useState<string>();
  useEffect(() => {
    const start = startInBrowser();
    minter.load(start);
    setOpened(encodeShare(start.shared));
  }, []);

  // Once the Author edits (or opened a share link), keep the page's URL a
  // share link so a reload keeps the work. Until then, leave the URL alone:
  // a reload gives fresh times. Wait for a pause in typing: browsers limit
  // how often a page may rewrite its URL, and the URL bar redraws each time.
  useEffect(() => {
    if (opened === undefined || location.hash === share) return;
    if (opened === share && !location.hash.startsWith('#s=')) return;
    const timer = setTimeout(() => history.replaceState(null, '', share), 300);
    return () => clearTimeout(timer);
  }, [share, opened]);

  return (
    <div class="tool">
      <InputCard minter={minter} />
      <TokenCard
        minter={minter}
        actions={
          <>
            <button type="button" class="button primary" disabled={!token} onClick={() => token && copy('token', token)}>
              {copied === 'token' ? 'Copied' : 'Copy token'}
            </button>
            <button type="button" class="button" onClick={() => copy('share', ISSUER + PATHS.mint + share)}>
              {copied === 'share' ? 'Copied' : 'Copy share link'}
            </button>
            <a class={`button${token ? '' : ' disabled'}`} href={token ? `${PATHS.verify}#token=${token}` : undefined}>
              Verify this token
            </a>
          </>
        }
      />
    </div>
  );
}
