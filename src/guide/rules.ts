/**
 * What has to hold for every login: the security goals of FAPI 2.0, in
 * plainer words. The rest of the page refers to them by number, from 1.
 */
export const RULES = [
  { title: 'Nobody else can log in as you', text: 'Your ID token has to be useless to everybody else, and it has to be impossible for them to write one.' },
  { title: 'Nobody else can use your access', text: 'An access token works for whoever has it, just like a key, so only the app can ever get it.' },
  { title: 'Nobody can log you in as them', text: 'This one’s easy to miss. If you’re using somebody else’s account without noticing, they can see what you save there, e.g. your credit card.' },
];

/** The number of a rule. */
export type Rule = 1 | 2 | 3;
