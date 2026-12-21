/**
 * Works out the Issuer URL for a build.
 *
 * Order: an explicit ISSUER, then Netlify's URL for the deploy (URL in
 * production, DEPLOY_PRIME_URL for previews and branch deploys), then the
 * given fallback. The result never has a trailing slash, query or fragment,
 * because relying parties compare `iss` character for character.
 */
export function resolveIssuer(
  env: Record<string, string | undefined>,
  fallback = 'http://localhost:5173',
): string {
  const fromNetlify =
    env.CONTEXT === 'production' ? env.URL : (env.DEPLOY_PRIME_URL ?? env.URL);
  const raw = env.ISSUER || fromNetlify || fallback;

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error(`Issuer is not a valid URL: ${raw}`);
  }
  if (url.search || url.hash) {
    throw new Error(`Issuer must not have a query or fragment: ${raw}`);
  }
  const isLocal = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (url.protocol !== 'https:' && !(isLocal && url.protocol === 'http:')) {
    throw new Error(`Issuer must use https (http only for localhost): ${raw}`);
  }
  return url.href.replace(/\/+$/, '');
}
