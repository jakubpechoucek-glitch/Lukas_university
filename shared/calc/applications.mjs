// Pravidla přihlášek: limity počtu voleb a zúžení UCAS na firm / insurance.
// Sdílí server (validace) i klient (počítadla, varování).

/** Skupiny přihlášek podle země univerzity. Limit = nejvýš tolik programů v užším seznamu (shortlistu). */
export const APPLICATION_GROUPS = {
  UCAS: { label: 'UK (UCAS)', limit: 5, countries: ['GB'] },
  CAO: { label: 'Irsko (CAO)', limit: 10, countries: ['IE'] },
};

export const LIST_STAGES = ['longlist', 'shortlist'];
export const UCAS_CHOICES = ['firm', 'insurance'];

/** Klíč skupiny přihlášek pro zemi (GB → UCAS, IE → CAO), jinak null = bez limitu. */
export function groupForCountry(country) {
  const c = country ? String(country).toUpperCase() : null;
  return Object.keys(APPLICATION_GROUPS).find((g) => APPLICATION_GROUPS[g].countries.includes(c)) ?? null;
}

/**
 * Počty programů v shortlistu podle skupin: { UCAS: { count, limit, free, over }, CAO: {...} }.
 * programs: [{ listStage, universityId }], universities: [{ id, country }]
 */
export function shortlistUsage(programs, universities) {
  const country = new Map(universities.map((u) => [u.id, u.country]));
  const usage = Object.fromEntries(Object.entries(APPLICATION_GROUPS).map(([g, def]) => [g, { count: 0, limit: def.limit }]));
  for (const p of programs) {
    if (p.listStage !== 'shortlist') continue;
    const g = groupForCountry(country.get(p.universityId));
    if (g) usage[g].count += 1;
  }
  for (const u of Object.values(usage)) {
    u.free = Math.max(0, u.limit - u.count);
    u.over = u.count > u.limit;
  }
  return usage;
}

/** Hláška, když by přidání dalšího programu přes limit; jinak null. */
export function limitMessage(group, count) {
  const def = APPLICATION_GROUPS[group];
  if (!def || count < def.limit) return null;
  return `${def.label}: nejvýš ${def.limit} přihlášek – shortlist je plný. Nejdřív některý program odeberte.`;
}

/**
 * Kontrola zúžení UCAS. choices: [{ id, choice: 'firm'|'insurance'|null, margin }]
 * (margin = rezerva bodů vůči požadavkům, vyšší = snazší). Vrací pole varování (texty).
 */
export function narrowingWarnings(choices) {
  const warnings = [];
  const firm = choices.filter((c) => c.choice === 'firm');
  const ins = choices.filter((c) => c.choice === 'insurance');
  if (firm.length > 1) warnings.push('Firm může být jen jedna volba.');
  if (ins.length > 1) warnings.push('Insurance může být jen jedna volba.');
  if (!firm.length && ins.length) warnings.push('Insurance bez firm nedává smysl – nejdřív vyberte firm.');
  if (firm.length === 1 && ins.length === 1) {
    const [f] = firm;
    const [i] = ins;
    if (typeof f.margin === 'number' && typeof i.margin === 'number' && i.margin <= f.margin) {
      warnings.push('Insurance by měla mít nižší požadavky než firm (aby fungovala jako záloha).');
    }
  }
  return warnings;
}
