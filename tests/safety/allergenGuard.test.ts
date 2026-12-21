import { describe, expect, it } from "vitest";
import { checkMeal, checkText, containsTerm } from "../../server/src/safety/allergenGuard";
import { alex, allergens, lasagna, people, sam } from "../fixtures";

const ctx = { people, allergens };

describe("matching", () => {
  it.each([
    ["KIWI", "kiwi"],
    ["2 ripe kiwis, sliced", "kiwi"],
    ["Kíwi purée", "kiwi"],
    ["strawberry-kiwi yogurt", "kiwi"],
    ["Golden kiwifruit", "kiwi"],
    ["Chinese\n gooseberry", "chinese gooseberry"],
    ["ORG FRUITSALAD 16OZ", "fruit salad"],
    ["fruit-salad cup", "fruit salad"],
  ])("finds the term in %j", (text, term) => {
    expect(containsTerm(text, term)).toBe(true);
  });

  it("does not match unrelated food or an empty term", () => {
    expect(containsTerm("ground beef", "kiwi")).toBe(false);
    expect(containsTerm("ground beef", "  ")).toBe(false);
    expect(containsTerm("leg greens", "egg")).toBe(false);
  });
});

describe("checkMeal", () => {
  it("blocks on an ingredient and says who it affects", () => {
    const r = checkMeal({ ...lasagna, ingredients: ["spinach", "kiwi"] }, ctx);
    expect(r.status).toBe("BLOCKED");
    expect(r.matches[0]).toMatchObject({ allergen: "kiwi", foundIn: "kiwi", personIds: ["p_sam"] });
  });

  it("blocks on the meal name even when the ingredients look clean", () => {
    expect(checkMeal({ ...lasagna, name: "Kiwi tart" }, ctx).status).toBe("BLOCKED");
  });

  it("blocks an unverified meal that matches, rather than calling it unverified", () => {
    const meal = { name: "Tart", ingredients: ["kiwi"], ingredientsVerified: false };
    expect(checkMeal(meal, ctx).status).toBe("BLOCKED");
  });

  it("does not trust AI-filled ingredients until a person confirms them", () => {
    expect(checkMeal({ ...lasagna, ingredientsVerified: false }, ctx).status).toBe("UNVERIFIED");
  });

  it.each([[[]], [["", "  "]]])("treats ingredients %j as unverified", (ingredients) => {
    expect(checkMeal({ ...lasagna, ingredients }, ctx).status).toBe("UNVERIFIED");
  });

  it("returns NO_MATCH only for a confirmed list with no matches", () => {
    expect(checkMeal(lasagna, ctx)).toEqual({ status: "NO_MATCH", matches: [], reasons: [] });
  });
});

describe("who counts as present", () => {
  const tart = { name: "Tart", ingredients: ["kiwi"], ingredientsVerified: true };

  it("assumes everyone is present by default", () => {
    expect(checkMeal(tart, { people, allergens }).status).toBe("BLOCKED");
  });

  it("skips a person only when explicitly marked absent", () => {
    expect(checkMeal(tart, { ...ctx, confirmedAbsentIds: [sam.id] }).status).toBe("NO_MATCH");
    expect(checkMeal(tart, { ...ctx, confirmedAbsentIds: [alex.id] }).status).toBe("BLOCKED");
  });

  it("still blocks when another person shares the allergen", () => {
    const both = [sam, { id: "p_jo", allergensSevere: [" KIWI "] }];
    const r = checkMeal(tart, { people: both, allergens, confirmedAbsentIds: [sam.id] });
    expect(r.status).toBe("BLOCKED");
    expect(r.matches[0]?.personIds).toEqual(["p_jo"]);
  });
});

describe("incomplete setup", () => {
  it.each([
    ["missing", []],
    ["empty", [{ allergen: "kiwi", watchTerms: ["", " "] }]],
  ])("with a %s word list, blocks the allergen's own name and passes nothing", (_label, list) => {
    const broken = { people, allergens: list };
    expect(checkMeal({ ...lasagna, ingredients: ["kiwi"] }, broken).status).toBe("BLOCKED");
    expect(checkMeal(lasagna, broken).status).toBe("UNVERIFIED");
  });
});

describe("checkText", () => {
  it("catches an allergen in an ordinary chat reply", () => {
    const reply = "You could swap the berries for a quick fruit salad on the side!";
    expect(checkText(reply, ctx)[0]).toMatchObject({ allergen: "kiwi", term: "fruit salad" });
  });

  it("leaves other replies alone", () => {
    expect(checkText("Lasagna: 2 servings left.", ctx)).toEqual([]);
  });
});
