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
  /** When to use it, in a few words. */
  when: string;
  /** Why, and what it costs. */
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
    when: 'Use this one whenever a person logs in.',
    lead: 'The app gets a one-time code through your browser, and then swaps it for the token directly with the issuer. That takes an extra request, but it keeps the token out of the browser’s address bar and history.',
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
        text: 'The issuer answers with the token. It never passes through your browser (unless the app itself runs there, of course).',
      },
      { from: 0, to: 0, label: 'Checks it', text: 'The app checks the token, and you’re logged in.' },
    ],
  },
  {
    id: 'implicit',
    title: 'Implicit flow',
    when: 'Made for apps without a backend of their own.',
    lead: 'A web page used to have no good way of sending a request to another site, so it couldn’t swap a code for a token. This flow skips that part, and puts the token in the address your browser is sent back to. That’s simpler, but also makes it easier for the token to leak. Browsers can send those requests today, so new apps are better off with the code flow.',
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
      'You’ll still run into it in apps that only want to know who you are, since it doesn’t need a client secret. It’s also the flow that this site supports: if you point an app at it, you get to write the token yourself instead of logging in at step 3.',
  },
  {
    id: 'workload',
    title: 'Workload identity',
    when: 'Use this one when there’s no person around.',
    lead: 'Say that a CI job needs to get into your cloud account. You could store a password or a key in the CI system, but then you’d have to look after it (and hope that it never leaks). Here the platform vouches for the job every time it runs instead, so there’s nothing to store.',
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
      'The name varies (AWS calls it OIDC federation, and Google Cloud calls it workload identity federation). The steps differ a bit between platforms too, since the spec doesn’t cover them, but the tokens and the checks are the same as for a login. The presets on the Mint page are modeled on tokens like these.',
  },
];
