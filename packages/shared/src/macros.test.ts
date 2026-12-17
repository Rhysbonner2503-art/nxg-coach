import { describe, expect, it } from "vitest";
import {
  canonicalKcal,
  checkPlan,
  formatAmount,
  kcalFromMacros,
  labelKcalDrift,
  presentTotals,
  roundKcal,
  scaleFood,
  sumLines,
  type FoodValues,
} from "./macros.js";
import { weighingWarning } from "./weighing.js";

const chicken: FoodValues = {
  id: "food_chicken_breast_raw",
  name: "Chicken Breast (Raw)",
  category: "meat_fish_eggs",
  protein_g: 24,
  carbs_g: 0,
  fat_g: 1.1,
  fibre_g: 0,
  basis_qty: 100,
  basis_unit: "g",
  basis_label: "100 g",
  state: "raw",
  label_kcal: 106,
};

const chickenCooked: FoodValues = {
  ...chicken,
  id: "food_chicken_breast_cooked",
  name: "Chicken Breast (Cooked)",
  state: "cooked",
  protein_g: 32,
  fat_g: 1.9,
  label_kcal: 145,
};

const whey: FoodValues = {
  id: "food_whey_isolate",
  name: "Whey Isolate",
  category: "protein_supplement",
  protein_g: 88,
  carbs_g: 2.5,
  fat_g: 0.2,
  fibre_g: 0,
  basis_qty: 100,
  basis_unit: "g",
  basis_label: "100 g",
  state: "dry",
  label_kcal: 350,
};

const riceDry: FoodValues = {
  id: "food_jasmine_rice_dry",
  name: "Jasmine Rice (dry)",
  category: "grains_bread_cereal",
  protein_g: 6.7,
  carbs_g: 85.1,
  fat_g: 1,
  fibre_g: 1.1,
  basis_qty: 100,
  basis_unit: "g",
  basis_label: "100 g",
  state: "dry",
  label_kcal: 355,
};

const riceCooked: FoodValues = {
  ...riceDry,
  id: "food_rice_cooked",
  name: "Rice, cooked (white, boiled)",
  state: "cooked",
  protein_g: 2.8,
  carbs_g: 31.1,
  fat_g: 0.4,
  fibre_g: 0.5,
  label_kcal: 131,
};

const oats: FoodValues = {
  id: "food_oats",
  name: "Oats",
  category: "grains_bread_cereal",
  protein_g: 10.9,
  carbs_g: 70.7,
  fat_g: 8.1,
  fibre_g: 7.8,
  basis_qty: 100,
  basis_unit: "g",
  basis_label: "100 g",
  state: "dry",
  label_kcal: 381,
};

const pasta: FoodValues = {
  id: "food_pasta",
  name: "Pasta",
  category: "grains_bread_cereal",
  protein_g: 11.3,
  carbs_g: 75.6,
  fat_g: 1.6,
  fibre_g: 3.7,
  basis_qty: 100,
  basis_unit: "g",
  basis_label: "100 g",
  state: "dry",
  label_kcal: 343,
};

const libraryNames = new Set([
  chicken.name,
  chickenCooked.name,
  riceDry.name,
  riceCooked.name,
  oats.name,
  pasta.name,
  "Tuna",
]);

describe("kcal formula", () => {
  it("uses 4 protein, 4 carbs and 9 fat", () => {
    expect(kcalFromMacros(24, 0, 1.1)).toBeCloseTo(105.9, 5);
    expect(roundKcal(kcalFromMacros(24, 0, 1.1))).toBe(106);
  });

  it("keeps raw chicken breast on the standing values per 100 g", () => {
    expect(chicken.protein_g).toBe(24);
    expect(chicken.carbs_g).toBe(0);
    expect(chicken.fat_g).toBe(1.1);
    expect(chicken.state).toBe("raw");
    expect(canonicalKcal(chicken)).toBe(106);
    expect(labelKcalDrift(chicken)).toBeNull();
    const portion = scaleFood(chicken, 180);
    expect(portion.protein).toBeCloseTo(43.2, 5);
    expect(portion.carbs).toBe(0);
    expect(portion.fat).toBeCloseTo(1.98, 5);
    expect(portion.kcal).toBeCloseTo(kcalFromMacros(43.2, 0, 1.98), 5);
  });

  it("keeps whey isolate at 88 g protein, 2.5 g carbs and 0 fibre, and ignores the old label calorie", () => {
    expect(whey.protein_g).toBe(88);
    expect(whey.carbs_g).toBe(2.5);
    expect(whey.fibre_g).toBe(0);
    expect(canonicalKcal(whey)).toBe(364);
    expect(whey.label_kcal).toBe(350);
    expect(labelKcalDrift(whey)).toBe(364);
    const scoop = presentTotals(scaleFood(whey, 30));
    expect(scoop.protein).toBeCloseTo(26.4, 5);
    expect(scoop.kcal).toBe(roundKcal(kcalFromMacros(26.4, 0.75, 0.06)));
    expect(scoop.kcal).not.toBe(roundKcal(350 * 0.3));
  });
});

describe("plan checker", () => {
  const training = {
    name: "Training day",
    meals: [
      {
        name: "Lunch",
        lines: [
          { food: chicken, amount: 180 },
          { food: riceDry, amount: 80 },
        ],
      },
    ],
    claimed: null as null | ReturnType<typeof presentTotals>,
  };

  it("flags a day whose stated totals do not match its foods", () => {
    const computed = presentTotals(sumLines(training.meals[0].lines));
    const result = checkPlan([
      { ...training, claimed: { ...computed, kcal: computed.kcal + 200 } },
    ]);
    expect(result.totalsOk).toBe(false);
    expect(result.ok).toBe(false);
    expect(result.days[0].mismatches[0]).toMatch(/Calories/);
    expect(result.days[0].computed.kcal).toBe(computed.kcal);
  });

  it("passes a day whose stated totals match the foods", () => {
    const computed = presentTotals(sumLines(training.meals[0].lines));
    const result = checkPlan([{ ...training, claimed: computed }], (food) => weighingWarning(food, libraryNames));
    expect(result.ok).toBe(true);
    expect(result.days[0].mismatches).toEqual([]);
  });

  it("uses the same chicken values on every plan", () => {
    const first = scaleFood(chicken, 100);
    const second = scaleFood(chicken, 100);
    expect(first).toEqual(second);
    expect(first.protein).toBe(24);
    const otherPlan = scaleFood(chicken, 150);
    expect(otherPlan.protein / 1.5).toBeCloseTo(first.protein, 5);
  });

  it("flags cooked meat and cooked rice, and leaves raw meat and dry grains alone", () => {
    expect(weighingWarning(chicken, libraryNames)).toBeNull();
    expect(weighingWarning(chickenCooked, libraryNames)).toMatch(/weighed raw/);
    expect(weighingWarning(riceCooked, libraryNames)).toMatch(/weighed dry/);
    expect(weighingWarning(riceDry, libraryNames)).toBeNull();
    expect(weighingWarning(oats, libraryNames)).toBeNull();
    expect(weighingWarning(pasta, libraryNames)).toBeNull();
    expect(oats.state).toBe("dry");
    expect(pasta.state).toBe("dry");
    expect(riceDry.state).toBe("dry");
    const tuna: FoodValues = {
      ...chickenCooked,
      id: "food_tuna",
      name: "Tuna",
      state: "cooked",
    };
    expect(weighingWarning(tuna, libraryNames)).toBeNull();
  });

  it("puts weighing flags on the plan as well as total mismatches", () => {
    const computed = presentTotals(
      sumLines([
        { food: chickenCooked, amount: 150 },
        { food: riceCooked, amount: 200 },
      ]),
    );
    const result = checkPlan(
      [
        {
          name: "Rest day",
          meals: [
            {
              name: "Dinner",
              lines: [
                { food: chickenCooked, amount: 150 },
                { food: riceCooked, amount: 200 },
              ],
            },
          ],
          claimed: { ...computed, kcal: computed.kcal + 80 },
        },
      ],
      (food) => weighingWarning(food, libraryNames),
    );
    expect(result.totalsOk).toBe(false);
    expect(result.weighingOk).toBe(false);
    expect(result.days[0].weighing).toHaveLength(2);
  });
});

describe("amounts", () => {
  it("formats grams and countable foods", () => {
    expect(formatAmount(chicken, 180)).toBe("180 g");
    const egg: FoodValues = {
      ...chicken,
      name: "Eggs Whole",
      basis_unit: "each",
      basis_qty: 1,
      basis_label: "1 egg",
    };
    expect(formatAmount(egg, 3)).toBe("3 eggs");
  });
});
