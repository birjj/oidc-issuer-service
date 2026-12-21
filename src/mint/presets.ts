// Presets: starter Claim Sets shaped like well-known workload tokens. They
// only fill in the editor; `iss` is always this Issuer.
import { kidFor, type SigningAlg } from '../issuer/keys.ts';

export type Claims = Record<string, unknown>;

export interface PresetContext {
  issuer: string;
  /** Seconds since the epoch. */
  now: number;
}

export interface Preset {
  id: 'minimal' | 'github-actions' | 'gitlab-ci' | 'kubernetes';
  label: string;
  claims: (ctx: PresetContext) => Claims;
}

export type PresetId = Preset['id'];

const HOUR = 3600;

const times = (now: number) => ({ iat: now, nbf: now, exp: now + HOUR });

export const PRESETS: Preset[] = [
  {
    id: 'minimal',
    label: 'Minimal',
    claims: ({ issuer, now }) => ({
      iss: issuer,
      sub: 'test-subject',
      aud: 'test-client',
      iat: now,
      exp: now + HOUR,
    }),
  },
  {
    id: 'github-actions',
    label: 'GitHub Actions',
    claims: ({ issuer, now }) => ({
      iss: issuer,
      sub: 'repo:example-org/example-repo:ref:refs/heads/main',
      aud: 'sts.amazonaws.com',
      ...times(now),
      jti: crypto.randomUUID(),
      repository: 'example-org/example-repo',
      repository_owner: 'example-org',
      ref: 'refs/heads/main',
      ref_type: 'branch',
      event_name: 'push',
      workflow: 'deploy',
      job_workflow_ref: 'example-org/example-repo/.github/workflows/deploy.yml@refs/heads/main',
      runner_environment: 'github-hosted',
    }),
  },
  {
    id: 'gitlab-ci',
    label: 'GitLab CI',
    claims: ({ issuer, now }) => ({
      iss: issuer,
      sub: 'project_path:example-group/example-project:ref_type:branch:ref:main',
      aud: 'https://vault.example.com',
      ...times(now),
      jti: crypto.randomUUID(),
      namespace_path: 'example-group',
      project_path: 'example-group/example-project',
      user_login: 'example-user',
      pipeline_id: '1234567',
      pipeline_source: 'push',
      job_id: '7654321',
      ref: 'main',
      ref_type: 'branch',
      ref_protected: 'true',
    }),
  },
  {
    id: 'kubernetes',
    label: 'Kubernetes service account',
    claims: ({ issuer, now }) => ({
      iss: issuer,
      sub: 'system:serviceaccount:default:example-app',
      aud: ['sts.amazonaws.com'],
      ...times(now),
      'kubernetes.io': {
        namespace: 'default',
        pod: { name: 'example-app-7d4b9c6f5-x2k8q', uid: crypto.randomUUID() },
        serviceaccount: { name: 'example-app', uid: crypto.randomUUID() },
      },
    }),
  },
];

export function presetById(id: PresetId): Preset {
  return PRESETS.find((p) => p.id === id)!;
}

export function defaultHeader(alg: SigningAlg = 'RS256'): Claims {
  return { alg, typ: 'JWT', kid: kidFor(alg) };
}

export function nowSeconds(): number {
  return Math.floor(Date.now() / 1000);
}
