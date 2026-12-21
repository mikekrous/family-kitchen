/** A made-up family. Never replace these with real people or the real allergen. */
import type { AllergenEntry, GuardMeal, GuardPerson } from "../server/src/safety/allergenGuard";

export const alex: GuardPerson = { id: "p_alex", allergensSevere: [] };
export const sam: GuardPerson = { id: "p_sam", allergensSevere: ["kiwi"] };
export const people = [alex, sam];

export const allergens: AllergenEntry[] = [
  { allergen: "Kiwi", watchTerms: ["kiwi", "kiwifruit", "chinese gooseberry", "zespri", "fruit salad"] },
];

export const lasagna: GuardMeal = {
  name: "Lasagna",
  ingredients: ["pasta sheets", "ground beef", "ricotta", "tomato sauce"],
  ingredientsVerified: true,
};
