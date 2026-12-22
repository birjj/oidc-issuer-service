// The flows on /how-oidc-works, as steps between three lanes. In the text,
// `backticks` mark code.

/** A character in `src/illustrations/cast`. */
export type Character = 'browser' | 'cloud' | 'issuer' | 'job' | 'relying-party' | 'token';

type Lane = 0 | 1 | 2;

export interface Step {
  /** The lanes the arrow goes between. The same lane twice: something that happens there. */
  from: Lane;
  to: Lane;
  /** On the arrow, so keep it to a few words. */
  label: string;
  text: string;
  /**
   * How an arrow between the outer lanes gets past the middle one: it either
   * passes `through` it, or goes `around` it, directly between the two.
   */
  middle?: 'through' | 'around';
  /** The ID token travels along the arrow. */
  token?: true;
}

export interface Flow {
  id: string;
  title: string;
  lead: string;
  lanes: [Participant, Participant, Participant];
  steps: Step[];
  after?: string;
}

interface Participant {
  character: Character;
  name: string;
}

const APP: Participant = { character: 'relying-party', name: 'The app' };
const BROWSER: Participant = { character: 'browser', name: 'Your browser' };
const ISSUER: Participant = { character: 'issuer', name: 'The issuer' };

export const FLOWS: Flow[] = [
  {
    id: 'authorization-code',
    title: 'Authorization code flow',
    lead: 'The one to use when a person logs in.',
    lanes: [APP, BROWSER, ISSUER],
    steps: [
      { from: 1, to: 0, label: 'Log in, please', text: 'You click “Log in with…” in the app.' },
      {
        from: 0,
        to: 2,
        middle: 'through',
        label: 'Who is this?',
        text: 'The app sends your browser on to the issuer. The address says which app is asking (`client_id`), where to go afterwards (`redirect_uri`), and carries a random `nonce` and `state` that belong to this login.',
      },
      { from: 1, to: 2, label: 'It’s me', text: 'You log in at the issuer. The app never sees your password.' },
      {
        from: 2,
        to: 0,
        middle: 'through',
        label: 'A one-time code',
        text: 'The issuer sends your browser back to the app with a short-lived code. The code says nothing about you, and it’s no use to anybody but the app.',
      },
      {
        from: 0,
        to: 2,
        middle: 'around',
        label: 'The code, and a secret',
        text: 'The app sends the code straight to the issuer, together with something that proves it’s the app that started the login (a client secret, a PKCE `code_verifier`, or both).',
      },
      {
        from: 2,
        to: 0,
        middle: 'around',
        token: true,
        label: 'ID token',
        text: 'The issuer answers with the token. It never passes through your browser, so there are fewer places for it to leak from.',
      },
      { from: 0, to: 0, label: 'Checks it', text: 'The app checks the token, and you’re logged in.' },
    ],
  },
  {
    id: 'implicit',
    title: 'Implicit flow',
    lead: 'The shortcut. There’s no code, so the token comes back through your browser instead.',
    lanes: [APP, BROWSER, ISSUER],
    steps: [
      { from: 1, to: 0, label: 'Log in, please', text: 'It starts the same way, with you clicking “Log in with…”.' },
      {
        from: 0,
        to: 2,
        middle: 'through',
        label: 'Who is this?',
        text: 'The app sends your browser on to the issuer, but asks for a token right away (`response_type=id_token`).',
      },
      { from: 1, to: 2, label: 'It’s me', text: 'You log in at the issuer.' },
      {
        from: 2,
        to: 0,
        middle: 'through',
        token: true,
        label: 'ID token',
        text: 'The issuer sends your browser back to the app with the token itself.',
      },
      {
        from: 0,
        to: 0,
        label: 'Checks it',
        text: 'The app checks the token. The `nonce` matters even more here, since it’s what stops somebody from reusing a token they got hold of from another login.',
      },
    ],
    after:
      'It’s simple, but has mostly been replaced by the code flow. It’s also the one flow that this site supports: if you point an app at it, you get to write the token yourself instead of logging in at step 3.',
  },
  {
    id: 'workload',
    title: 'Workload identity',
    lead: 'The same idea without a person, e.g. a CI job that needs to get into your cloud account.',
    lanes: [
      { character: 'cloud', name: 'The cloud' },
      { character: 'job', name: 'The CI job' },
      { character: 'issuer', name: 'The CI platform' },
    ],
    steps: [
      {
        from: 1,
        to: 2,
        label: 'A token for the cloud',
        text: 'The job asks the platform it runs on (e.g. GitHub Actions) for a token, and says who it’s for. The platform is the issuer here.',
      },
      {
        from: 2,
        to: 1,
        token: true,
        label: 'ID token',
        text: 'The platform already knows what it’s running, so nobody has to log in. The token says things like which repository and branch the job belongs to.',
      },
      { from: 1, to: 0, token: true, label: 'ID token', text: 'The job shows the token to the cloud provider.' },
      {
        from: 0,
        to: 2,
        middle: 'around',
        label: 'Which keys do you use?',
        text: 'The cloud gets the platform’s public keys, unless it already has them.',
      },
      {
        from: 0,
        to: 0,
        label: 'Checks it',
        text: 'It checks the token, and then whether you’ve said that this repository and branch should be let in. In AWS that’s the role’s trust policy.',
      },
      {
        from: 0,
        to: 1,
        label: 'Temporary access',
        text: 'The job gets credentials that expire by themselves, so there’s no long-lived secret to store (or leak).',
      },
    ],
    after:
      'This isn’t one of the flows in the OpenID Connect spec, but the tokens look the same, and so do the checks. The presets on the Mint page are modelled on tokens like these.',
  },
];
