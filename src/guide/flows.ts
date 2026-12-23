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
  /** When to use it, for the list of flows. Only a few words. */
  summary: string;
  /** What sets it apart from the others, in a few sentences. */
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
    summary: 'For almost any login',
    lead: 'Your browser only carries a one-time code, which the app then swaps for the token. That way the token itself doesn’t end up in the address bar or the browser history.',
    lanes: [APP, BROWSER, ISSUER],
    steps: [
      { from: 1, to: 0, label: 'Log in, please', text: 'You click “Log in with…”.' },
      {
        from: 0,
        to: 2,
        middle: 'through',
        label: 'Who is this?',
        text: 'The app sends your browser to the issuer, along with its own name there (`client_id`) and a random `nonce`.',
      },
      { from: 1, to: 2, label: 'It’s me', text: 'You log in at the issuer, so the app never sees your password.' },
      {
        from: 2,
        to: 0,
        middle: 'through',
        label: 'A one-time code',
        text: 'The issuer sends your browser back with a code.',
      },
      {
        from: 0,
        to: 2,
        middle: 'around',
        label: 'The code, and a secret',
        text: 'The app sends the code directly to the issuer, along with its client secret. That’s the app’s own password at the issuer, so nobody else can use the code.',
      },
      {
        from: 2,
        to: 0,
        middle: 'around',
        token: true,
        label: 'ID token',
        text: 'The issuer answers with the ID token (and an access token, if the app has more to do).',
      },
      { from: 0, to: 0, label: 'Checks it', text: 'The app checks the token, and you’re logged in.' },
    ],
    after:
      'The app gets its client ID and secret when it’s registered with the issuer. Apps that run in your browser or on your phone can’t keep a secret, so they make up a new one for each login instead. That’s called PKCE.',
  },
  {
    id: 'implicit',
    title: 'Implicit flow',
    summary: 'Simple, but outdated',
    lead: 'The token comes straight back through your browser. It was made for web pages, from back when they could only send requests to their own site and couldn’t swap a code with the issuer. They can today, so new apps should use the authorization code flow.',
    lanes: [APP, BROWSER, ISSUER],
    steps: [
      { from: 1, to: 0, label: 'Log in, please', text: 'You click “Log in with…”.' },
      {
        from: 0,
        to: 2,
        middle: 'through',
        label: 'Who is this?',
        text: 'The app sends your browser to the issuer, and asks for a token right away.',
      },
      { from: 1, to: 2, label: 'It’s me', text: 'You log in at the issuer.' },
      {
        from: 2,
        to: 0,
        middle: 'through',
        token: true,
        label: 'ID token',
        text: 'The issuer sends your browser back with the token itself.',
      },
      { from: 0, to: 0, label: 'Checks it', text: 'The app checks the token, and you’re logged in.' },
    ],
    after:
      'This is the flow that this site supports. If you point an app at it, you get to write the token yourself instead of logging in at step 3.',
  },
  {
    id: 'hybrid',
    title: 'Hybrid flow',
    summary: 'Both at once, rarely needed',
    lead: 'The app gets a token through your browser, so it knows who you are right away, and a code that it can swap for an access token afterwards. Few apps are in that much of a hurry.',
    lanes: [APP, BROWSER, ISSUER],
    steps: [
      { from: 1, to: 0, label: 'Log in, please', text: 'You click “Log in with…”.' },
      {
        from: 0,
        to: 2,
        middle: 'through',
        label: 'Who is this?',
        text: 'The app sends your browser to the issuer, and asks for both a code and a token.',
      },
      { from: 1, to: 2, label: 'It’s me', text: 'You log in at the issuer.' },
      {
        from: 2,
        to: 0,
        middle: 'through',
        token: true,
        label: 'ID token and a code',
        text: 'The issuer sends your browser back with both of them.',
      },
      { from: 0, to: 0, label: 'Checks it', text: 'The app checks the token, and you’re logged in.' },
      {
        from: 0,
        to: 2,
        middle: 'around',
        label: 'The code, and a secret',
        text: 'The app sends the code directly to the issuer, along with its client secret (its own password there).',
      },
      {
        from: 2,
        to: 0,
        middle: 'around',
        label: 'Access token',
        text: 'The issuer answers with an access token, and a second ID token.',
      },
    ],
  },
  {
    id: 'workload',
    title: 'Workload identity',
    summary: 'For CI jobs and other machines',
    lead: 'The platform that runs the job vouches for it, so you don’t have to store a password or a key for your cloud account. You just tell the cloud in advance which jobs to let in.',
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
        text: 'The job asks the platform it runs on for a token. The platform (e.g. GitHub Actions) is the issuer here.',
      },
      {
        from: 2,
        to: 1,
        token: true,
        label: 'ID token',
        text: 'The platform already knows what it’s running, so nobody has to log in. The token says e.g. which repository and branch the job is from.',
      },
      { from: 1, to: 0, token: true, label: 'ID token', text: 'The job sends the token to the cloud.' },
      {
        from: 0,
        to: 0,
        label: 'Checks it',
        text: 'The cloud checks the token, and whether you’ve said that this job may get in.',
      },
      { from: 0, to: 1, label: 'Temporary access', text: 'The job gets access that expires by itself.' },
    ],
    after:
      'This one isn’t in the OIDC spec, but the tokens and the checks are the same. The presets on the Mint page are modeled on tokens like these.',
  },
];
