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
  /** What it does and when to use it, for the list of flows. */
  summary: string;
  /** Why it exists, and when to pick it over the others. */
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
    summary: 'The app gets a one-time code, and swaps it for the token. The one to use for almost any login.',
    lead: 'Whatever passes through your browser can end up in its history, in a log, or in the hands of a nosy extension. So instead of the token, the browser only gets to carry a one-time code. The app then swaps the code for the token directly with the issuer, and has to prove that it’s the app while doing so. That makes a stolen code useless, at the price of one extra request.',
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
        text: 'The app sends the code straight to the issuer, together with its client secret. Apps that can’t have one make up a new secret for each login instead, and send a hash of it along in step 2. That’s called PKCE, and it’s a good idea for other apps too.',
      },
      {
        from: 2,
        to: 0,
        middle: 'around',
        token: true,
        label: 'ID token',
        text: 'The issuer answers with the ID token, and an access token in case the app also wants to use the issuer’s API. Neither has been through the address bar.',
      },
      { from: 0, to: 0, label: 'Checks it', text: 'The app checks the token, and you’re logged in.' },
    ],
  },
  {
    id: 'implicit',
    title: 'Implicit flow',
    summary: 'The token is sent straight back through your browser. Simpler, but mostly outdated.',
    lead: 'This one skips the code, and sends the token itself back through your browser. It was made for apps that run entirely in the browser. At the time, the code on a web page could only send requests to the site that the page came from, so it had no way of asking the issuer to swap a code for a token. Browsers have since gotten CORS, which lets the issuer allow requests from other sites, so there’s rarely a reason to pick this flow for a new app.',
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
      'You’ll still run into it though, since it’s easy to set up: the app never has to contact the issuer to get the token, so it doesn’t need a client secret either. It’s also the flow that this site supports: if you point an app at it, you get to write the token yourself instead of logging in at step 3.',
  },
  {
    id: 'hybrid',
    title: 'Hybrid flow',
    summary: 'Both at once: a token through your browser, and a code to swap for more. Rarely needed.',
    lead: 'This is the other two combined. The app gets an ID token through your browser, so it knows who you are right away, and a code that it can swap for an access token. That only makes sense if the app needs to use the issuer’s API as well, and can’t wait for the extra request before it knows who you are. Most apps can, so they’re better off with the authorization code flow.',
    lanes: [APP, BROWSER, ISSUER],
    steps: [
      { from: 1, to: 0, label: 'Log in, please', text: 'You click “Log in with…”, like before.' },
      {
        from: 0,
        to: 2,
        middle: 'through',
        label: 'Who is this?',
        text: 'The app sends your browser on to the issuer, and asks for both a code and a token (`response_type=code id_token`).',
      },
      { from: 1, to: 2, label: 'It’s me', text: 'You log in at the issuer.' },
      {
        from: 2,
        to: 0,
        middle: 'through',
        token: true,
        label: 'ID token and a code',
        text: 'The issuer sends your browser back to the app with both of them.',
      },
      {
        from: 0,
        to: 0,
        label: 'Checks it',
        text: 'The app checks the token, and knows who you are. The token has a hash of the code in it (`c_hash`), so the app can also tell that nobody has replaced the code along the way.',
      },
      {
        from: 0,
        to: 2,
        middle: 'around',
        label: 'The code, and a secret',
        text: 'The app swaps the code directly with the issuer, just like in the authorization code flow.',
      },
      {
        from: 2,
        to: 0,
        middle: 'around',
        label: 'Access token',
        text: 'The issuer answers with an access token for its API. It sends another ID token too, which has to be about the same person as the first.',
      },
    ],
  },
  {
    id: 'workload',
    title: 'Workload identity',
    summary: 'For when a program logs in instead of a person, e.g. a CI job that needs to get into your cloud account.',
    lead: 'Say that a CI job needs to get into your cloud account. You could store a password or a key in the CI system, but then you’d have to look after it (and hope that it never leaks). With this flow, the platform that runs the job vouches for it instead, so there’s nothing to store. Nobody has to register an app either. You just tell the cloud provider in advance which platform to trust, and which jobs to let in.',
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
        text: 'It checks the token, and then whether this repository and branch are among the ones you’ve told it to let in. In AWS that’s in the role’s trust policy.',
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
