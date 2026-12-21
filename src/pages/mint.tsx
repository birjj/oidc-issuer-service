import { render } from 'preact';
import { useEffect, useMemo } from 'preact/hooks';
import { PATHS } from '../issuer/metadata.ts';
import { decodeShare, encodeShare, type SharedState } from '../mint/share.ts';
import { ISSUER, Shell, useCopy, Warning } from '../ui/common.tsx';
import { formatJson } from '../ui/json.tsx';
import { initialState, useMinter } from '../ui/minter.ts';
import { Arrow, InputCard, TokenCard, trapAndScroll, TrapsCatalogue } from '../ui/tool.tsx';

function initial(): SharedState {
  const shared = decodeShare(location.hash);
  if (shared) return shared;
  const state = initialState();
  return { header: formatJson(state.header), payload: formatJson(state.payload), signing: state.signing };
}

function MintPage() {
  const start = useMemo(initial, []);
  const minter = useMinter(start);
  const { copied, copy } = useCopy();
  const share = encodeShare(minter.shared);
  const token = minter.result.ok === true ? minter.result.minted.token : undefined;

  // Once the Author edits (or opened a share link), keep the page's URL a
  // share link so a reload keeps the work. Until then, leave the URL alone:
  // a reload gives fresh times, and #traps anchors keep working.
  const edited = encodeShare(start) !== share;
  useEffect(() => {
    if (location.hash === share) return;
    if (!edited && !location.hash.startsWith('#s=')) return;
    history.replaceState(null, '', share);
  }, [share, edited]);

  return (
    <Shell page="mint">
      <h1>Mint an OIDC token</h1>
      <Warning />
      <InputCard minter={minter} />
      <Arrow />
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
      <TrapsCatalogue onUse={trapAndScroll(minter)} />
    </Shell>
  );
}

render(<MintPage />, document.getElementById('app')!);
