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
  /** What somebody could try, and the part of the flow that stops them. */
  attacks?: { title: string; lead: string; list: Attack[] };
}

interface Attack {
  attack: string;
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
        text: 'The issuer sends your browser back with a code. It only sends it to the address that the app has registered.',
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
        text: 'The issuer answers with the ID token. There’s an access token too, but the app can ignore it if it only wants to log you in.',
      },
      { from: 0, to: 0, label: 'Checks it', text: 'The app checks the token, and you’re logged in.' },
    ],
    after:
      'The app gets its client ID and secret when it’s registered with the issuer. That’s also when it says which address your browser should be sent back to.',
    attacks: {
      title: 'Why so many steps?',
      lead: 'The tokens say who you are, and can give access to your account, so the flow has to make sure that only the right app gets them. Here’s what somebody else could try:',
      list: [
        {
          attack: 'Pretend to be the app',
          text: 'The client ID isn’t a secret, so anybody can send your browser to the issuer with it.',
          stoppedBy: 'the registered address',
          how: 'The issuer only sends the code to the address that the real app has registered, so it never reaches the fake one.',
        },
        {
          attack: 'Steal the code',
          text: 'The code passes through your browser, where e.g. an extension could pick it up and try to swap it first.',
          stoppedBy: 'the client secret',
          how: 'The issuer won’t swap the code without it, and only the real app knows it.',
        },
        {
          attack: 'Steal it from an app without a secret',
          text: 'Apps that run in your browser or on your phone can’t have a client secret, since anybody could look inside the app and find it.',
          stoppedBy: 'PKCE',
          how: 'The app makes up a new secret for each login instead. It sends a hash of it in step 2, and the secret itself in step 5. The issuer checks that they match, and the thief only has the code.',
        },
      ],
    },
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
      'It’s up to the app to notice if a token has been stolen.',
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
    attacks: {
      title: 'What keeps it safe?',
      lead: 'The token itself passes through your browser here, and nothing in the flow keeps it from being read along the way. What it can do is keep others from using it:',
      list: [
        {
          attack: 'Pretend to be the app',
          text: 'The client ID isn’t a secret, so anybody can send your browser to the issuer with it.',
          stoppedBy: 'the registered address',
          how: 'The issuer only sends the token to the address that the real app has registered, so it never reaches the fake one.',
        },
        {
          attack: 'Log in with a stolen token',
          text: 'Somebody who picks up your token along the way could start a login of their own, and give the app your token instead of theirs.',
          stoppedBy: 'the nonce',
          how: 'The app makes up a new `nonce` for each login, and the issuer puts it in the token. Yours doesn’t match their login.',
        },
        {
          attack: 'Log in with a token from another app',
          text: 'Every app you log in to gets a token about you. A shady one could try to use it to log in somewhere else.',
          stoppedBy: 'the audience',
          how: 'The token says which app it’s for (`aud`), so the others turn it down.',
        },
      ],
    },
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
    after:
      'The code is kept safe like in the authorization code flow, and the ID token like in the implicit flow.',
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
    attacks: {
      title: 'What keeps it safe?',
      lead: 'There’s nobody around to notice if something looks wrong, so the cloud has to be careful about which jobs it lets in. Here’s what somebody could try:',
      list: [
        {
          attack: 'Use a job of their own',
          text: 'Anybody can run a job on e.g. GitHub Actions, and get an ID token from the same issuer as yours.',
          stoppedBy: 'your own rules',
          how: 'The cloud only lets in the repositories and branches that you’ve told it to, so make sure that the rules aren’t too broad.',
        },
        {
          attack: 'Pass on a token meant for them',
          text: 'Your job might get into other systems the same way. One of those could try the token it gets on your cloud account.',
          stoppedBy: 'the audience',
          how: 'The job says who the token is for when it asks for it (`aud`), and the cloud turns down the ones that are for somebody else.',
        },
        {
          attack: 'Steal the token',
          text: 'It could end up in a log, or be picked up by a malicious package that the job has installed.',
          stoppedBy: 'the expiry',
          onlyLimits: true,
          how: 'The token still works, but usually only for a few minutes (`exp`). A stolen key would work until somebody notices.',
        },
      ],
    },
  },
];
