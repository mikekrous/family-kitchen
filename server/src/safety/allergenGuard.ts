/**
 * Allergen guard. Plain code, no AI. See docs/allergy-safety.md.
 *
 * Every doubt resolves toward caution:
 *  - everyone with a severe allergen counts as present unless a person said otherwise
 *  - ingredients an AI filled in do not count until a person confirms them
 *  - an allergen with no word list still matches its own name and can never pass
 *  - the best result is NO_MATCH. There is deliberately no "SAFE" status.
 */

export interface GuardPerson {
  id: string;
  allergensSevere: readonly string[];
}

export interface AllergenEntry {
  allergen: string;
  watchTerms: readonly string[];
}

export interface GuardMeal {
  name: string;
  ingredients: readonly string[];
  /** TRUE only when a person confirmed the whole ingredient list. */
  ingredientsVerified: boolean;
}

export interface GuardMatch {
  allergen: string;
  term: string;
  foundIn: string;
  personIds: string[];
}

export type GuardStatus = "BLOCKED" | "UNVERIFIED" | "NO_MATCH";

export interface GuardResult {
  status: GuardStatus;
  matches: GuardMatch[];
  reasons: string[];
}

export interface GuardContext {
  people: readonly GuardPerson[];
  allergens: readonly AllergenEntry[];
  /** People a human explicitly marked as not eating this meal. Never inferred. */
  confirmedAbsentIds?: readonly string[];
}

/** Shorter terms skip the ignore-spaces comparison, which would match across words. */
const MIN_COMPACT_LENGTH = 5;

export function normalize(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/** Substring match, so plurals and compounds are caught. False alarms are acceptable. */
export function containsTerm(text: string, term: string): boolean {
  const t = normalize(term);
  if (t === "") return false;
  const haystack = normalize(text);
  if (haystack.includes(t)) return true;
  const compactTerm = t.replaceAll(" ", "");
  return (
    compactTerm.length >= MIN_COMPACT_LENGTH &&
    haystack.replaceAll(" ", "").includes(compactTerm)
  );
}

interface ActiveAllergen {
  allergen: string;
  terms: string[];
  personIds: string[];
  hasWordList: boolean;
}

function activeAllergens(ctx: GuardContext): ActiveAllergen[] {
  const absent = new Set(ctx.confirmedAbsentIds ?? []);
  const byKey = new Map<string, ActiveAllergen>();

  for (const person of ctx.people) {
    if (absent.has(person.id)) continue;
    for (const allergen of person.allergensSevere) {
      const key = normalize(allergen);
      if (key === "") continue;
      const existing = byKey.get(key);
      if (existing) {
        existing.personIds.push(person.id);
        continue;
      }
      const terms = ctx.allergens
        .filter((entry) => normalize(entry.allergen) === key)
        .flatMap((entry) => entry.watchTerms)
        .filter((term) => normalize(term) !== "");
      byKey.set(key, {
        allergen,
        terms: [allergen, ...terms],
        personIds: [person.id],
        hasWordList: terms.length > 0,
      });
    }
  }
  return [...byKey.values()];
}

function findMatches(texts: readonly string[], active: readonly ActiveAllergen[]): GuardMatch[] {
  const matches: GuardMatch[] = [];
  for (const { allergen, terms, personIds } of active) {
    for (const foundIn of texts) {
      const term = terms.find((candidate) => containsTerm(foundIn, candidate));
      if (term !== undefined) matches.push({ allergen, term, foundIn, personIds });
    }
  }
  return matches;
}

export function checkMeal(meal: GuardMeal, ctx: GuardContext): GuardResult {
  const active = activeAllergens(ctx);
  const matches = findMatches([meal.name, ...meal.ingredients], active);
  if (matches.length > 0) {
    return {
      status: "BLOCKED",
      matches,
      reasons: matches.map((m) => `"${m.foundIn}" matches ${m.allergen}`),
    };
  }

  const reasons: string[] = [];
  if (!meal.ingredients.some((i) => normalize(i) !== "")) reasons.push("No ingredients on file");
  if (!meal.ingredientsVerified) reasons.push("Ingredients not confirmed by a person");
  for (const a of active) {
    if (!a.hasWordList) reasons.push(`No watch terms set up for ${a.allergen}`);
  }
  return { status: reasons.length > 0 ? "UNVERIFIED" : "NO_MATCH", matches: [], reasons };
}

/**
 * For anything that is not a meal record: receipt lines, shopping items, and every
 * AI-written reply before it is shown. NO_MATCH here only means no listed word was found.
 */
export function checkText(text: string, ctx: GuardContext): GuardMatch[] {
  return findMatches([text], activeAllergens(ctx));
}
