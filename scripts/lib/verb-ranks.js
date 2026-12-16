// How "important" a verb is when a headline has more than two. Higher = kept first.
// Edit freely: add verbs, move them between tiers. Use the infinitive.
const TIERS = {
  5: ['kill', 'die', 'murder', 'massacre', 'slaughter', 'execute', 'bomb', 'explode', 'destroy', 'annihilate', 'shoot', 'behead'],
  4: ['strike', 'attack', 'invade', 'shell', 'fire', 'hit', 'launch', 'wound', 'injure', 'seize', 'capture', 'raid',
      'storm', 'target', 'intercept', 'blast', 'burn', 'crash', 'collapse', 'flee', 'evacuate', 'trap', 'bury'],
  3: ['fight', 'clash', 'deploy', 'mobilise', 'mobilize', 'retaliate', 'threaten', 'arm', 'besiege', 'occupy',
      'hack', 'replace', 'automate', 'surveil', 'spy', 'fake', 'manipulate', 'weaponise', 'weaponize', 'jam', 'halt', 'block'],
  2: ['ban', 'regulate', 'train', 'generate', 'learn', 'think', 'reason', 'warn', 'accuse', 'sanction', 'deny',
      'demand', 'reject', 'investigate', 'protest', 'escalate', 'rise', 'surge', 'spark', 'swap', 'fear', 'lose'],
  // 1 = any verb not listed.
  0: ['say', 'tell', 'claim', 'report', 'add', 'note', 'be', 'have', 'do', 'get', 'make', 'go', 'come', 'seem',
      'become', 'set', 'put', 'take', 'give', 'show', 'see', 'look', 'begin', 'continue', 'remain', 'hold'],
};

const SCORES = new Map();
for (const [score, verbs] of Object.entries(TIERS)) verbs.forEach((v) => SCORES.set(v, Number(score)));

export function scoreVerb(infinitive) {
  return SCORES.get(infinitive) ?? 1;
}

// Inflected forms of the war verbs, used to spot headlines where a verb was read as a noun.
const IRREGULAR = { strike: ['struck'], shoot: ['shot'], hit: ['hit'], die: ['died', 'dies', 'dying'], flee: ['fled'], bury: ['buried', 'buries'] };
export const VERB_FORMS = new Set();
for (const v of [...TIERS[5], ...TIERS[4]]) {
  const stem = v.endsWith('e') ? v.slice(0, -1) : v;
  [v, `${v}s`, `${stem}ed`, `${stem}ing`, `${v}ed`, ...(IRREGULAR[v] || [])].forEach((f) => VERB_FORMS.add(f));
}
