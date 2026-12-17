import type { FoodValues } from "./macros.js";

/**
 * Standing kitchen rules for this coach:
 * meat and fish are weighed raw, and rice, pasta and oats are weighed dry.
 * A cooked entry is flagged only when the library also has the raw version,
 * so a food that only exists cooked (tinned tuna) is not shouted at.
 */
export function weighingWarning(food: FoodValues, libraryNames: Set<string>): string | null {
  if (food.category === "meat_fish_eggs" && food.state === "cooked") {
    const rawName = food.name.replace("(Cooked)", "(Raw)");
    if (rawName !== food.name && libraryNames.has(rawName)) {
      return "Meat and fish are weighed raw. This entry is the cooked one.";
    }
  }
  const name = food.name.toLowerCase();
  const staple = /rice|pasta|oat|noodle|quinoa/.test(name) && !/cake|krispie|milk|bread/.test(name);
  if (food.category === "grains_bread_cereal" && staple && food.state === "cooked") {
    return "Rice, pasta and oats are weighed dry. This entry is cooked.";
  }
  return null;
}
