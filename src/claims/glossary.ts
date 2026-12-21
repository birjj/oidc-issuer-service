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
    text: 'How the token is signed. This issuer uses RS256 or ES256. The relying party should decide for itself which algorithms it accepts, instead of trusting what the token says.',
    source: RFC7515('4.1.1'),
  },
  typ: {
    name: 'Type',
    text: 'What kind of object this is, which is `JWT` here. Few relying parties actually check it.',
    source: RFC7515('4.1.9'),
  },
  kid: {
    name: 'Key ID',
    text: 'Which of the issuer’s keys the token was signed with. The relying party uses it to find the right key in the issuer’s JWKS.',
    source: RFC7515('4.1.4'),
  },
  jwk: {
    name: 'JSON Web Key',
    text: 'A public key included in the token itself. Anyone can put their own key here, so a relying party must only verify with keys from the issuer’s JWKS.',
    source: RFC7515('4.1.3'),
  },
};

export const PAYLOAD_DOCS: Record<string, KeyDoc> = {
  iss: {
    name: 'Issuer',
    text: 'The URL of whoever issued the token. The relying party should check that it’s exactly the same as the issuer it trusts.',
    source: RFC7519('4.1.1'),
  },
  sub: {
    name: 'Subject',
    text: 'Who or what the token is about, e.g. a user or a CI job. It’s unique within the issuer.',
    source: RFC7519('4.1.2'),
  },
  aud: {
    name: 'Audience',
    text: 'Who the token is meant for. This is the relying party’s client ID, or a list of them. Tokens that are meant for someone else should be rejected.',
    source: RFC7519('4.1.3'),
  },
  exp: {
    name: 'Expiration time',
    text: 'When the token stops being valid, in seconds since 1 January 1970 (UTC). Required in ID tokens.',
    source: RFC7519('4.1.4'),
  },
  nbf: {
    name: 'Not before',
    text: 'When the token starts being valid, in seconds since 1 January 1970 (UTC).',
    source: RFC7519('4.1.5'),
  },
  iat: {
    name: 'Issued at',
    text: 'When the token was issued, in seconds since 1 January 1970 (UTC).',
    source: RFC7519('4.1.6'),
  },
  jti: {
    name: 'JWT ID',
    text: 'A unique ID for this token. Relying parties can use it to avoid accepting the same token twice.',
    source: RFC7519('4.1.7'),
  },
  nonce: {
    name: 'Nonce',
    text: 'A random value that the relying party sent in its Authorization Request. It has to come back unchanged, which ties the token to that specific login.',
    source: OIDC('IDToken', 'OpenID Connect Core §2'),
  },
  auth_time: {
    name: 'Authentication time',
    text: 'When the user actually logged in, in seconds since 1970. It’s included if the request sets `max_age`.',
    source: OIDC('IDToken', 'OpenID Connect Core §2'),
  },
  azp: {
    name: 'Authorized party',
    text: 'The client ID that the token was issued to. Mostly relevant when `aud` contains more than one.',
    source: OIDC('IDToken', 'OpenID Connect Core §2'),
  },
  name: { name: 'Full name', text: 'The user’s full name, for display.', source: OIDC('StandardClaims', 'OpenID Connect Core §5.1') },
  preferred_username: {
    name: 'Preferred username',
    text: 'What the user would like to be called. It isn’t necessarily unique, so use `sub` if you need to identify them.',
    source: OIDC('StandardClaims', 'OpenID Connect Core §5.1'),
  },
  email: {
    name: 'Email',
    text: 'The user’s email address. Check `email_verified` before trusting it, and use `sub` if you need to tell users apart.',
    source: OIDC('StandardClaims', 'OpenID Connect Core §5.1'),
  },
  email_verified: {
    name: 'Email verified',
    text: 'Whether the issuer has checked that the user actually controls `email`.',
    source: OIDC('StandardClaims', 'OpenID Connect Core §5.1'),
  },

  // Claims from the Presets.
  repository: { name: 'Repository', text: 'GitHub Actions: the repository the workflow ran in.', source: GITHUB },
  repository_owner: { name: 'Repository owner', text: 'GitHub Actions: the user or organization that owns the repository.', source: GITHUB },
  ref: { name: 'Ref', text: 'The git ref that the job ran for, e.g. a branch or tag.', source: GITHUB },
  ref_type: { name: 'Ref type', text: 'Whether `ref` is a branch or a tag.', source: GITHUB },
  event_name: { name: 'Event name', text: 'GitHub Actions: the event that started the workflow, e.g. `push`.', source: GITHUB },
  workflow: { name: 'Workflow', text: 'GitHub Actions: the name of the workflow.', source: GITHUB },
  job_workflow_ref: {
    name: 'Job workflow ref',
    text: 'GitHub Actions: the workflow file that the job ran, including its ref. Useful if you only want to trust a specific reusable workflow.',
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
  pipeline_source: { name: 'Pipeline source', text: 'GitLab CI: what started the pipeline, e.g. `push`.', source: GITLAB },
  job_id: { name: 'Job ID', text: 'GitLab CI: the job that asked for the token.', source: GITLAB },
  ref_protected: { name: 'Ref protected', text: 'GitLab CI: whether `ref` is a protected branch or tag.', source: GITLAB },
  'kubernetes.io': {
    name: 'Kubernetes',
    text: 'Kubernetes: the namespace, pod and service account the token was issued to.',
    source: KUBERNETES,
  },
};
