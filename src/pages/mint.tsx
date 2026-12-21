import { render } from 'preact';
import { useEffect, useMemo } from 'preact/hooks';
import { PATHS } from '../issuer/metadata.ts';
import type { PresetId } from '../mint/presets.ts';
import { decodeShare, encodeShare, type SharedState } from '../mint/share.ts';
import { ISSUER, Shell, useCopy, Warning } from '../ui/common.tsx';
import { formatJson } from '../ui/json.tsx';
import { initialState, useMinter } from '../ui/minter.ts';
import { InputCard, TokenCard } from '../ui/tool.tsx';

/** A share link's state, or else a fresh token from the Minimal Preset. */
function initial(): { state: SharedState; preset?: PresetId } {
  const shared = decodeShare(location.hash);
  if (shared) return { state: shared };
  const state = initialState();
  return {
    state: { header: formatJson(state.header), payload: formatJson(state.payload), signing: state.signing },
    preset: 'minimal',
  };
}

function MintPage() {
  const { state: start, preset } = useMemo(initial, []);
  const minter = useMinter(start, undefined, preset);
  const { copied, copy } = useCopy();
  const share = encodeShare(minter.shared);
  const token = minter.result.ok === true ? minter.result.minted.token : undefined;

  // Once the Author edits (or opened a share link), keep the page's URL a
  // share link so a reload keeps the work. Until then, leave the URL alone:
  // a reload gives fresh times, and #traps anchors keep working.
  // Wait for a pause in typing: browsers limit how often a page may
  // rewrite its URL, and the URL bar redraws each time.
  const startShare = useMemo(() => encodeShare(start), [start]);
  const edited = startShare !== share;
  useEffect(() => {
    if (location.hash === share) return;
    if (!edited && !location.hash.startsWith('#s=')) return;
    const timer = setTimeout(() => history.replaceState(null, '', share), 300);
    return () => clearTimeout(timer);
  }, [share, edited]);

  return (
    <Shell page="mint">
      <h1>Mint an OIDC token</h1>
      <Warning />
      <div class="tool">
        <InputCard minter={minter} />
        <TokenCard
          minter={minter}
          actions={
            <>
              <a class={`button${token ? '' : ' disabled'}`} href={token ? `${PATHS.verify}#token=${token}` : undefined}>
                Verify this token
              </a>
              <button type="button" class="button" onClick={() => copy('share', `${ISSUER}/${share}`)}>
                {copied === 'share' ? 'Copied' : 'Copy share link'}
              </button>
              <button type="button" class="button primary" disabled={!token} onClick={() => token && copy('token', token)}>
                {copied === 'token' ? 'Copied' : 'Copy token'}
              </button>
            </>
          }
        />
      </div>
    </Shell>
  );
}

render(<MintPage />, document.getElementById('app')!);
