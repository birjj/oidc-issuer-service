// Plain explanations of the header members and claims the site shows, for
// the tooltips on JSON keys. Only top-level keys are explained.

export interface KeyDoc {
  /** What the abbreviation stands for, or a short name. */
  name: string;
  /** One or two plain sentences. `backticks` mark code. */
  text: string;
  /** Where it is defined. */
  source: { label: string; url: string };
}

const RFC7515 = (section: string) => ({ label: `RFC 7515 §${section}`, url: `https://www.rfc-editor.org/rfc/rfc7515#section-${section}` });
const RFC7519 = (section: string) => ({ label: `RFC 7519 §${section}`, url: `https://www.rfc-editor.org/rfc/rfc7519#section-${section}` });
const OIDC = (anchor: string, label: string) => ({ label, url: `https://openid.net/specs/openid-connect-core-1_0.html#${anchor}` });
const GITHUB = { label: 'GitHub Actions docs', url: 'https://docs.github.com/en/actions/reference/security/oidc' };
const GITLAB = { label: 'GitLab CI docs', url: 'https://docs.gitlab.com/ci/secrets/id_token_authentication/' };
const KUBERNETES = {
  label: 'Kubernetes docs',
  url: 'https://kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/',
};

export const HEADER_DOCS: Record<string, KeyDoc> = {
  alg: {
    name: 'Algorithm',
    text: 'How the token is signed. This issuer signs with RS256 or ES256. A relying party should decide which algorithms it accepts, not take them from the token.',
    source: RFC7515('4.1.1'),
  },
  typ: {
    name: 'Type',
    text: 'What kind of object this is: `JWT` here. Few relying parties check it.',
    source: RFC7515('4.1.9'),
  },
  kid: {
    name: 'Key ID',
    text: 'Which of the issuer’s keys signed the token. The relying party looks it up in the issuer’s JWKS.',
    source: RFC7515('4.1.4'),
  },
  jwk: {
    name: 'JSON Web Key',
    text: 'A public key carried inside the token. A relying party must never verify with it, only with keys from the issuer’s JWKS.',
    source: RFC7515('4.1.3'),
  },
};

export const PAYLOAD_DOCS: Record<string, KeyDoc> = {
  iss: {
    name: 'Issuer',
    text: 'Who issued the token: the issuer’s URL. A relying party compares it exactly with the issuer it trusts.',
    source: RFC7519('4.1.1'),
  },
  sub: {
    name: 'Subject',
    text: 'Who or what the token is about, such as a user or a CI job. Unique within the issuer.',
    source: RFC7519('4.1.2'),
  },
  aud: {
    name: 'Audience',
    text: 'Who the token is for: the relying party’s client ID, or a list of them. A relying party rejects tokens meant for someone else.',
    source: RFC7519('4.1.3'),
  },
  exp: {
    name: 'Expiration time',
    text: 'The token is not valid after this time, in seconds since 1 January 1970 (UTC). Required in ID tokens.',
    source: RFC7519('4.1.4'),
  },
  nbf: {
    name: 'Not before',
    text: 'The token is not valid before this time, in seconds since 1 January 1970 (UTC).',
    source: RFC7519('4.1.5'),
  },
  iat: {
    name: 'Issued at',
    text: 'When the token was issued, in seconds since 1 January 1970 (UTC).',
    source: RFC7519('4.1.6'),
  },
  jti: {
    name: 'JWT ID',
    text: 'A unique ID for this token, so a relying party can refuse to accept the same token twice.',
    source: RFC7519('4.1.7'),
  },
  nonce: {
    name: 'Nonce',
    text: 'A random value the relying party sent in its Authorization Request. It must come back unchanged, which ties the token to that login.',
    source: OIDC('IDToken', 'OpenID Connect Core §2'),
  },
  auth_time: {
    name: 'Authentication time',
    text: 'When the user actually logged in, in seconds since 1970. Sent when the request asks for `max_age`.',
    source: OIDC('IDToken', 'OpenID Connect Core §2'),
  },
  azp: {
    name: 'Authorized party',
    text: 'The client ID the token was issued to, when `aud` lists several.',
    source: OIDC('IDToken', 'OpenID Connect Core §2'),
  },
  name: { name: 'Full name', text: 'The user’s full name, for display.', source: OIDC('StandardClaims', 'OpenID Connect Core §5.1') },
  preferred_username: {
    name: 'Preferred username',
    text: 'The name the user likes to be called by. Not unique, and not a safe identifier: use `sub` for that.',
    source: OIDC('StandardClaims', 'OpenID Connect Core §5.1'),
  },
  email: {
    name: 'Email',
    text: 'The user’s email address. Not a safe identifier on its own: check `email_verified`, and use `sub` to tell users apart.',
    source: OIDC('StandardClaims', 'OpenID Connect Core §5.1'),
  },
  email_verified: {
    name: 'Email verified',
    text: 'Whether the issuer has checked that the user controls `email`.',
    source: OIDC('StandardClaims', 'OpenID Connect Core §5.1'),
  },

  // Claims from the Presets.
  repository: { name: 'Repository', text: 'GitHub Actions: the repository the workflow ran in.', source: GITHUB },
  repository_owner: { name: 'Repository owner', text: 'GitHub Actions: the user or organisation that owns the repository.', source: GITHUB },
  ref: { name: 'Ref', text: 'The git ref the job ran for, such as a branch or tag.', source: GITHUB },
  ref_type: { name: 'Ref type', text: 'Whether `ref` is a branch or a tag.', source: GITHUB },
  event_name: { name: 'Event name', text: 'GitHub Actions: the event that started the workflow, such as `push`.', source: GITHUB },
  workflow: { name: 'Workflow', text: 'GitHub Actions: the name of the workflow.', source: GITHUB },
  job_workflow_ref: {
    name: 'Job workflow ref',
    text: 'GitHub Actions: the workflow file the job ran, with its ref. Useful for trusting one reusable workflow.',
    source: GITHUB,
  },
  runner_environment: {
    name: 'Runner environment',
    text: 'GitHub Actions: whether the job ran on a GitHub-hosted or self-hosted runner.',
    source: GITHUB,
  },
  namespace_path: { name: 'Namespace path', text: 'GitLab CI: the group or user namespace of the project.', source: GITLAB },
  project_path: { name: 'Project path', text: 'GitLab CI: the project the pipeline ran in.', source: GITLAB },
  user_login: { name: 'User login', text: 'GitLab CI: the user who started the job.', source: GITLAB },
  pipeline_id: { name: 'Pipeline ID', text: 'GitLab CI: the pipeline the job belongs to.', source: GITLAB },
  pipeline_source: { name: 'Pipeline source', text: 'GitLab CI: what started the pipeline, such as `push`.', source: GITLAB },
  job_id: { name: 'Job ID', text: 'GitLab CI: the job that asked for the token.', source: GITLAB },
  ref_protected: { name: 'Ref protected', text: 'GitLab CI: whether `ref` is a protected branch or tag.', source: GITLAB },
  'kubernetes.io': {
    name: 'Kubernetes',
    text: 'Kubernetes: the namespace, pod and service account the token was issued to.',
    source: KUBERNETES,
  },
};
