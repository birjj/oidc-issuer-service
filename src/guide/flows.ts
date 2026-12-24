// The flows on /how-oidc-works, as steps between three lanes. In the text,
// `backticks` mark code.

/** A character in `src/illustrations/cast`. */
export type Character = 'browser' | 'cloud' | 'issuer' | 'job' | 'relying-party' | 'thief' | 'token';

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
    summary: 'For almost any login',
    lead: 'Your browser only carries a one-time code, which the app then swaps for the ID token.',
    upsides: [
      'The token stays out of your browser’s address bar and history.',
      'A stolen code is useless by itself.',
    ],
    downsides: [
      'The app has to send an extra request to the issuer.',
      'The app has a secret to look after.',
    ],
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
        text: 'The issuer sends your browser back to the app’s registered address, with a code.',
      },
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
        token: true,
        label: 'ID token',
        text: 'The issuer answers with the ID token. There’s an access token too.',
      },
      { from: 0, to: 0, label: 'Checks it', text: 'The app checks the token, and you’re logged in.' },
    ],
    after:
      'The client ID, the client secret and the address are all agreed on in advance, when the app is registered with the issuer.',
    attacks: [
      {
        title: 'A shady app pretends to be this one',
        text: 'It sends you to the issuer with this app’s client ID, which isn’t a secret. You’d think you were logging in to this app, but the shady one would get the code.',
        stoppedBy: 'the registered address',
        how: 'The issuer only sends the code to the address that it has on file, and that’s the real app’s.',
      },
      {
        title: 'A malicious extension steals the code',
        text: 'It reads the code from your browser’s address bar, and tries to swap it for your tokens before the app does.',
        stoppedBy: 'the client secret',
        how: 'The issuer won’t swap the code without the app’s password, and that never passes through your browser.',
      },
      {
        title: 'A malicious app on your phone steals the code',
        text: 'It tells your phone that it’s the real app, so it’s handed the code. There’s no client secret to stop it this time: apps on your phone or in your browser can’t have one, since anybody could look inside them and find it.',
        stoppedBy: 'PKCE',
        how: 'The app makes up a new secret for each login instead. It only sends a hash of it in step 2, and the code can’t be swapped without the secret itself in step 5.',
      },
      {
        title: 'The thief gives your code to the app',
        text: 'They can’t swap it, but the app can. So they start a login of their own, and give the app your code instead of theirs. The app swaps it, and logs them in as you.',
        stoppedBy: 'PKCE and the nonce',
        how: 'Both are made up for a single login, so it shows that your code isn’t from the thief’s. That’s why apps with a client secret should use PKCE too.',
      },
    ],
  },
  {
    id: 'implicit',
    title: 'Implicit flow',
    summary: 'Simple, but outdated',
    lead: 'The ID token comes straight back through your browser. It was made for web pages, from back when they could only send requests to their own site and couldn’t swap a code with the issuer. They can today, so new apps should use the authorization code flow.',
    upsides: [
      'No extra request, and no secret to look after.',
    ],
    downsides: [
      'The token passes through your browser, where it can end up in the history or be read by an extension.',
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
        token: true,
        label: 'ID token',
        text: 'The issuer sends your browser back with the ID token itself.',
      },
      { from: 0, to: 0, label: 'Checks it', text: 'The app checks the token, and you’re logged in.' },
    ],
    after:
      'This is the flow that this site supports. If you point an app at it, you get to write the token yourself instead of logging in at step 3.',
    attacks: [
      {
        title: 'A shady app pretends to be this one',
        text: 'It sends you to the issuer with this app’s client ID, which isn’t a secret. You’d think you were logging in to this app, but the shady one would get the token.',
        stoppedBy: 'the registered address',
        how: 'The issuer only sends the token to the address that it has on file, and that’s the real app’s.',
      },
      {
        title: 'A malicious extension steals the token',
        text: 'It reads the token from your browser’s address bar. The thief then starts a login of their own, and gives the app your token instead of theirs.',
        stoppedBy: 'the nonce',
        how: 'The app makes up a new one for each login, so it can see that your token isn’t from the thief’s. They can still read what it says about you, though.',
      },
    ],
  },
  {
    id: 'hybrid',
    title: 'Hybrid flow',
    summary: 'Login plus access, rarely worth it',
    lead: 'This one is for apps that also need to do things for you. They get an ID token through your browser right away, and a code to swap for an access token afterwards. The authorization code flow can also give them both, though. It’s safer, and only one request slower.',
    upsides: [
      'The app knows who you are before it has swapped the code.',
    ],
    downsides: [
      'The ID token passes through your browser, like in the implicit flow.',
      'The extra request and the secret are still needed to get the access token.',
      'The app has two ID tokens to check.',
    ],
    lanes: [APP, BROWSER, ISSUER],
    steps: [
      { from: 1, to: 0, label: 'Log in, please', text: 'You click “Log in with…”.' },
      {
        from: 0,
        to: 2,
        middle: 'through',
        label: 'Who is this?',
        text: 'The app sends your browser to the issuer, and asks for both a code and an ID token.',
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
        text: 'The issuer answers with an access token, so the app can do things for you. There’s a second ID token as well.',
      },
    ],
    attacks: [
    ],
    attacksNote: 'The same things as in the other two flows: somebody could steal the code, like in the authorization code flow, or the ID token, like in the implicit flow. They’re stopped in the same ways.',
  },
  {
    id: 'workload',
    title: 'Workload identity',
    summary: 'For programs, e.g. CI jobs',
    lead: 'The platform that runs the job vouches for it when it needs to get into e.g. your cloud account. You tell the cloud in advance which jobs to let in.',
    upsides: [
      'No password or key to store, so there’s nothing to leak or replace.',
      'You can let in a single repository or branch.',
    ],
    downsides: [
      'Both the platform and the cloud have to support it.',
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
        label: 'A token for the cloud',
        text: 'The job asks the platform it runs on for an ID token. The platform (e.g. GitHub Actions) is the issuer here.',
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
      'The presets on the Mint page are modeled on tokens like these.',
    attacks: [
      {
        title: 'A stranger runs a job of their own',
        text: 'Anybody can run a job on e.g. GitHub Actions. Theirs gets an ID token from the same issuer as yours, and asks your cloud to let it in.',
        stoppedBy: 'who you let in',
        how: 'The token says which repository the job is from, and the cloud only lets in the ones you’ve told it to. If you’ve told it to let in all of them, nothing stops the stranger.',
      },
      {
        title: 'A malicious package steals the token',
        text: 'Your job installs it along with everything else, and it sends the token to somebody who uses it to get into your cloud.',
        stoppedBy: 'the expiry',
        onlyLimits: true,
        how: 'The token usually only works for a few minutes. A stored key would work until somebody notices.',
      },
    ],
  },
];
