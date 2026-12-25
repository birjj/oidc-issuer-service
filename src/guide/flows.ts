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
    lead: 'This one is for any app, no matter if it only needs to know who you are or also needs to do things for you. Your browser only carries an authorization code. That’s like a ticket: it only works once, and the app swaps it for the tokens. An app that only wants to log you in can just ignore the access token.',
    upsides: [
      'The ID token stays out of your browser’s address bar and history.',
      'A stolen authorization code is useless by itself.',
    ],
    downsides: [
      'The app has to send an extra request to the issuer.',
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
        text: 'The issuer sends your browser to the app’s redirect URI (the address it wants you back at), with an authorization code.',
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
      'The client ID, the client secret and the redirect URI are all agreed on in advance, when the app is registered with the issuer.',
    attacks: [
      {
        title: 'A malicious app pretends to be the real one',
        text: 'It sends you to the issuer with the real app’s client ID, which isn’t a secret. You’d think you were logging in to the real app, but the malicious one would get the authorization code.',
        stoppedBy: 'the redirect URI',
        how: 'The issuer only sends the authorization code to the redirect URI that’s registered for the client ID, and that’s the real app’s.',
      },
      {
        title: 'A malicious extension steals the authorization code',
        text: 'It reads it from your browser’s address bar, and tries to swap it for your tokens before the app does.',
        stoppedBy: 'the client secret',
        how: 'The issuer won’t swap the authorization code without it, and it never passes through your browser.',
      },
      {
        title: 'A malicious app on your phone steals the authorization code',
        text: 'It tells your phone that the redirect URI belongs to it. There’s no client secret to stop it this time: apps on your phone or in your browser can’t have one, since anybody could look inside them and find it.',
        stoppedBy: 'PKCE',
        how: 'The real app makes up a random code verifier for each login. It only sends a hash of it in step 2 (the code challenge), and the issuer won’t swap the authorization code without the code verifier itself in step 5.',
      },
      {
        title: 'An attacker logs in with your authorization code',
        text: 'They can’t swap a stolen one themselves, but the app can. So they start a login of their own, and give the app your authorization code instead of theirs. The app swaps it, and logs them in as you.',
        stoppedBy: 'PKCE or the nonce',
        how: 'The code verifier and the nonce are both made up for a single login, so it shows that your authorization code isn’t from the attacker’s. That’s why apps with a client secret should use PKCE too.',
      },
    ],
  },
  {
    id: 'implicit',
    title: 'Implicit flow',
    summary: 'Just an ID token',
    lead: 'This one is for apps that only need to know who you are. The ID token comes straight back through your browser, with no authorization code to swap. OAuth has an implicit flow for access tokens too, which you should stay away from: anybody who gets hold of an access token can use it. An ID token is useless to a thief as long as the app checks it.',
    upsides: [
      'There’s no authorization code to swap, and no client secret to look after.',
      'The app doesn’t get an access token that it has no use for.',
    ],
    downsides: [
      'It’s all up to the app’s own checks. If it forgets one, a stolen ID token can be used to log in as you.',
      'The ID token normally comes in a part of the address that only your browser can see. If the app has a server, your browser has to pass it on.',
      'Others might read what the ID token says about you, e.g. a malicious extension.',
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
      'This is the flow that this site supports. If you point an app at it, you get to write the ID token yourself instead of logging in at step 3.',
    attacks: [
      {
        title: 'A malicious app pretends to be the real one',
        text: 'It sends you to the issuer with the real app’s client ID, which isn’t a secret. You’d think you were logging in to the real app, but the malicious one would get the ID token.',
        stoppedBy: 'the redirect URI',
        how: 'The issuer only sends the ID token to the redirect URI that’s registered for the client ID, and that’s the real app’s.',
      },
      {
        title: 'An attacker logs in with your ID token',
        text: 'They steal it with a malicious extension that reads your browser’s address bar. Then they start a login of their own, and give the app your ID token instead of theirs.',
        stoppedBy: 'the nonce',
        how: 'The app makes up a new one for each login, so it can see that your ID token isn’t from the attacker’s. They can still read what it says about you, though.',
      },
    ],
  },
  {
    id: 'hybrid',
    title: 'Hybrid flow',
    summary: 'Login first, access token later',
    lead: 'This one is for apps that need to do things for you as well, but want to log you in first. They get an ID token through your browser right away, and an authorization code to swap for an access token afterwards. It takes the same requests as the authorization code flow, but you’re logged in before the last one instead of after it.',
    upsides: [
      'The app can log you in while it’s still waiting for the access token.',
      'The ID token has a hash of the authorization code, so the app can tell if somebody has replaced it. (PKCE does the same for the authorization code flow.)',
    ],
    downsides: [
      'If the app needs the access token before it can show you anything, you wait just as long.',
      'The ID token normally comes in a part of the address that only your browser can see. If the app has a server, your browser has to pass it on, and that’s an extra request.',
      'Others might read what the ID token says about you, like in the implicit flow.',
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
        text: 'The issuer answers with an access token, so the app can do things for you. There’s a second ID token as well.',
      },
    ],
    attacks: [
    ],
    attacksNote: 'The same things as in the other two flows: an attacker could steal the authorization code, like in the authorization code flow, or the ID token, like in the implicit flow. They’re stopped in the same ways.',
  },
  {
    id: 'workload',
    title: 'Workload identity',
    summary: 'For programs, e.g. CI jobs',
    lead: 'This one is for programs that need to show who they are, with no person around to log in. The CI platform vouches for the CI job when it needs to get into e.g. your cloud account. You tell the cloud in advance which jobs to let in.',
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
        text: 'The CI job asks the CI platform (e.g. GitHub Actions) for an ID token. The CI platform is the issuer here, and the cloud is the app.',
      },
      {
        from: 2,
        to: 1,
        sends: ['id-token'],
        label: 'ID token',
        text: 'The CI platform already knows what it’s running, so nobody has to log in. The ID token says e.g. which repository and branch the CI job is from.',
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
        text: 'Anybody can run one on e.g. GitHub Actions. Theirs gets an ID token from the same issuer as yours, and asks your cloud to let it in.',
        stoppedBy: 'who you let in',
        how: 'The ID token says which repository the CI job is from, and the cloud only lets in the ones you’ve told it to. If you’ve told it to let in all of them, nothing stops the attacker.',
      },
      {
        title: 'A malicious package steals the ID token',
        text: 'Your CI job installs it along with everything else, and it sends the ID token to an attacker who uses it to get into your cloud account.',
        stoppedBy: 'the expiration time',
        onlyLimits: true,
        how: 'The ID token usually only works for a few minutes. A stored key would work until somebody notices.',
      },
    ],
  },
];
