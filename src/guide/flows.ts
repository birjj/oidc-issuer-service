// The flows on /how-oidc-works, as steps between three lanes. In the text,
// `backticks` mark code.

/** A character in `src/illustrations/cast`. */
export type Character = 'browser' | 'cloud' | 'issuer' | 'job' | 'relying-party' | 'thief' | 'token';

/** Something that gets sent, as a drawing in `src/illustrations/sent`. */
export type Item = 'access-token' | 'authorization-code' | 'client-secret' | 'id-token';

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
  /** What travels along the arrow. The first is in front. */
  sends?: [Item] | [Item, Item];
}

export interface Flow {
  id: string;
  title: string;
  /** When to use it, for the list of flows. Only a few words. */
  summary: string;
  /** What sets it apart from the others, in a few sentences. */
  lead: string;
  /** Compared to the other ways of doing the same thing. One line each. */
  upsides: string[];
  downsides: string[];
  lanes: [Participant, Participant, Participant];
  steps: Step[];
  after?: string;
  /**
   * What somebody could try, and what stops them. What an app checks in
   * every ID token is on the page itself, after the flows.
   */
  attacks: Attack[];
  attacksNote?: string;
}

interface Attack {
  /** What happens, as a short sentence with somebody in it. */
  title: string;
  text: string;
  stoppedBy: string;
  /** It makes the attack less useful, but doesn't stop it. */
  onlyLimits?: true;
  how: string;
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
    summary: 'Works for any app',
    lead: 'This one is for any app. Your browser only carries an authorization code, which is like a ticket: it works once, and the app swaps it for the tokens.',
    upsides: [
      'The ID token stays out of your browser’s address bar.',
      'A stolen authorization code is useless by itself.',
    ],
    downsides: [
      'The app has to send an extra request.',
      'The app has a client secret to look after.',
    ],
    lanes: [APP, BROWSER, ISSUER],
    steps: [
      { from: 1, to: 0, label: 'Log in, please', text: 'You click “Log in with…”.' },
      {
        from: 0,
        to: 2,
        middle: 'through',
        label: 'Who is this?',
        text: 'The app sends your browser to the issuer, along with its client ID (its name there) and a random `nonce`.',
      },
      { from: 1, to: 2, label: 'It’s me', text: 'You log in at the issuer, so the app never sees your password.' },
      {
        from: 2,
        to: 0,
        middle: 'through',
        sends: ['authorization-code'],
        label: 'Authorization code',
        text: 'The issuer sends your browser to the app’s redirect URI (its address), with an authorization code.',
      },
      {
        from: 0,
        to: 2,
        middle: 'around',
        sends: ['authorization-code', 'client-secret'],
        label: 'Authorization code and client secret',
        text: 'The app sends the authorization code directly to the issuer, along with its client secret (its password there).',
      },
      {
        from: 2,
        to: 0,
        middle: 'around',
        sends: ['id-token', 'access-token'],
        label: 'ID token and access token',
        text: 'The issuer answers with two things: the ID token, and an access token.',
      },
      { from: 0, to: 0, label: 'Checks it', text: 'The app checks the ID token, and you’re logged in.' },
    ],
    after:
      'The client ID, client secret and redirect URI are agreed on in advance, when the app is registered with the issuer.',
    attacks: [
      {
        title: 'A malicious app pretends to be the real one',
        text: 'It sends you to the issuer with the real app’s client ID, which isn’t a secret.',
        stoppedBy: 'the redirect URI',
        how: 'The issuer only sends the authorization code to the redirect URI that’s registered for that client ID.',
      },
      {
        title: 'A malicious extension steals the authorization code',
        text: 'It reads it from the address bar, and tries to swap it before the app does.',
        stoppedBy: 'the client secret',
        how: 'The issuer won’t swap the authorization code without it, and it never passes through your browser.',
      },
      {
        title: 'A malicious app on your phone steals the authorization code',
        text: 'It tells your phone that the redirect URI is its own. The real app can’t have a client secret, since anybody could look inside it (or a web page) and find it.',
        stoppedBy: 'PKCE',
        how: 'The real app makes up a code verifier for each login, and sends a hash of it in step 2. The issuer won’t swap the authorization code without the code verifier itself in step 5.',
      },
      {
        title: 'An attacker logs in with your authorization code',
        text: 'They start a login of their own, and give the app your stolen authorization code instead of theirs. The app swaps it, and logs them in as you.',
        stoppedBy: 'PKCE or the nonce',
        how: 'Both are made up for a single login, so yours don’t match the attacker’s. That’s why apps with a client secret should use PKCE too.',
      },
    ],
  },
  {
    id: 'implicit',
    title: 'Implicit flow',
    summary: 'Just an ID token',
    lead: 'This one is for apps that only need to know who you are. The ID token comes straight back through your browser.',
    upsides: [
      'No authorization code to swap, and no client secret to look after.',
      'No access token that the app has no use for.',
    ],
    downsides: [
      'A stolen ID token can be used to log in as you if the app forgets a check.',
      'If the app has a server, your browser has to pass it the ID token.',
      'Others might read what the ID token says about you.',
      'It’s not safe for access tokens, since anybody can use a stolen one.',
    ],
    lanes: [APP, BROWSER, ISSUER],
    steps: [
      { from: 1, to: 0, label: 'Log in, please', text: 'You click “Log in with…”.' },
      {
        from: 0,
        to: 2,
        middle: 'through',
        label: 'Who is this?',
        text: 'The app sends your browser to the issuer, and asks for an ID token right away.',
      },
      { from: 1, to: 2, label: 'It’s me', text: 'You log in at the issuer.' },
      {
        from: 2,
        to: 0,
        middle: 'through',
        sends: ['id-token'],
        label: 'ID token',
        text: 'The issuer sends your browser to the app’s redirect URI, with the ID token itself.',
      },
      { from: 0, to: 0, label: 'Checks it', text: 'The app checks the ID token, and you’re logged in.' },
    ],
    after:
      'This is the flow that this site supports. You get to write the ID token yourself, instead of logging in at step 3.',
    attacks: [
      {
        title: 'A malicious app pretends to be the real one',
        text: 'It sends you to the issuer with the real app’s client ID, which isn’t a secret.',
        stoppedBy: 'the redirect URI',
        how: 'The issuer only sends the ID token to the redirect URI that’s registered for that client ID.',
      },
      {
        title: 'An attacker logs in with your ID token',
        text: 'They start a login of their own, and give the app your stolen ID token instead of theirs.',
        stoppedBy: 'the nonce',
        how: 'It’s made up for a single login, so yours doesn’t match the attacker’s.',
      },
    ],
  },
  {
    id: 'hybrid',
    title: 'Hybrid flow',
    summary: 'Login first, access token later',
    lead: 'This one is for apps that need to do things for you as well, but want to log you in first. It takes the same requests as the authorization code flow, but you’re logged in before the last one.',
    upsides: [
      'The app can log you in while it waits for the access token.',
      'The app can tell if somebody has replaced the authorization code (but PKCE does that too).',
    ],
    downsides: [
      'You wait just as long if the app can’t show you anything without the access token.',
      'If the app has a server, your browser has to pass it the ID token.',
      'Others might read what the ID token says about you.',
    ],
    lanes: [APP, BROWSER, ISSUER],
    steps: [
      { from: 1, to: 0, label: 'Log in, please', text: 'You click “Log in with…”.' },
      {
        from: 0,
        to: 2,
        middle: 'through',
        label: 'Who is this?',
        text: 'The app sends your browser to the issuer, and asks for both an authorization code and an ID token.',
      },
      { from: 1, to: 2, label: 'It’s me', text: 'You log in at the issuer.' },
      {
        from: 2,
        to: 0,
        middle: 'through',
        sends: ['id-token', 'authorization-code'],
        label: 'ID token and authorization code',
        text: 'The issuer sends your browser to the app’s redirect URI, with both of them.',
      },
      { from: 0, to: 0, label: 'Checks it', text: 'The app checks the ID token, and you’re logged in.' },
      {
        from: 0,
        to: 2,
        middle: 'around',
        sends: ['authorization-code', 'client-secret'],
        label: 'Authorization code and client secret',
        text: 'The app sends the authorization code directly to the issuer, along with its client secret (its password there).',
      },
      {
        from: 2,
        to: 0,
        middle: 'around',
        sends: ['access-token', 'id-token'],
        label: 'Access token and ID token',
        text: 'The issuer answers with an access token, and a second ID token.',
      },
    ],
    attacks: [
    ],
    attacksNote: 'The same things as in the authorization code flow and the implicit flow, and they’re stopped in the same ways.',
  },
  {
    id: 'workload',
    title: 'Workload identity',
    summary: 'For programs, e.g. CI jobs',
    lead: 'This one is for programs that need to show who they are, with no person around to log in. The CI platform vouches for the CI job instead.',
    upsides: [
      'No password or key to store, so there’s nothing to leak or replace.',
      'You can let in a single repository or branch.',
    ],
    downsides: [
      'Both the CI platform and the cloud have to support it.',
      'It’s easy to let in more than you meant to, e.g. every branch.',
    ],
    lanes: [
      { character: 'cloud', name: 'The cloud' },
      { character: 'job', name: 'The CI job' },
      { character: 'issuer', name: 'The CI platform' },
    ],
    steps: [
      {
        from: 1,
        to: 2,
        label: 'An ID token, please',
        text: 'The CI job asks the CI platform for an ID token. The CI platform is the issuer here, and the cloud is the app.',
      },
      {
        from: 2,
        to: 1,
        sends: ['id-token'],
        label: 'ID token',
        text: 'The CI platform knows what it’s running, so nobody has to log in. The ID token says e.g. which repository the CI job is from.',
      },
      { from: 1, to: 0, sends: ['id-token'], label: 'ID token', text: 'The CI job sends the ID token to the cloud.' },
      {
        from: 0,
        to: 0,
        label: 'Checks it',
        text: 'The cloud checks the ID token, and whether you’ve said that this CI job may get in.',
      },
      { from: 0, to: 1, label: 'Temporary access', text: 'The CI job gets access that expires by itself.' },
    ],
    after:
      'The presets on the Mint page are modeled on tokens like these.',
    attacks: [
      {
        title: 'An attacker runs a CI job of their own',
        text: 'Anybody can run one on e.g. GitHub Actions, and get an ID token from the same issuer as yours.',
        stoppedBy: 'who you let in',
        how: 'The cloud only lets in the repositories you’ve told it to. (So don’t tell it to let in all of them.)',
      },
      {
        title: 'A malicious package steals the ID token',
        text: 'Your CI job installs it, and it sends the ID token to an attacker.',
        stoppedBy: 'the expiration time',
        onlyLimits: true,
        how: 'It usually only works for a few minutes. A stored key would work until somebody notices.',
      },
    ],
  },
];
