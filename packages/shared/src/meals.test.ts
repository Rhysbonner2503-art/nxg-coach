import { describe, expect, it } from "vitest";
import { eatCopy, mealLogged, nudgeCopy, reminderSlot, spacedMeals, weeklyMg } from "./meals.js";

describe("meal spacing and the 15-minute nudge", () => {
  it("spaces four meals from 08:00 with sleep at 23:00", () => {
    expect(spacedMeals("08:00", "23:00", 4).map((meal) => meal.time)).toEqual(["08:00", "12:00", "16:00", "20:00"]);
    expect(spacedMeals("08:00", "23:00", 5)).toHaveLength(5);
  });

  it("sends the eat reminder at the meal, then a nudge 15 minutes later", () => {
    expect(reminderSlot("12:00", "12:00")).toBe("eat");
    expect(reminderSlot("12:14", "12:00")).toBe("eat");
    expect(reminderSlot("12:15", "12:00")).toBe("nudge");
    expect(reminderSlot("12:29", "12:00")).toBe("nudge");
    expect(reminderSlot("12:30", "12:00")).toBeNull();
    expect(reminderSlot("11:59", "12:00")).toBeNull();
  });

  it("treats Meal 2 and Lunch as the same logged meal", () => {
    const meal = spacedMeals("08:00", "23:00", 4)[1];
    expect(mealLogged(meal, [])).toBe(false);
    expect(mealLogged(meal, ["Breakfast"])).toBe(false);
    expect(mealLogged(meal, ["Lunch"])).toBe(true);
    expect(mealLogged(meal, ["Meal 2"])).toBe(true);
    expect(eatCopy(meal).body).toContain("keep your meals evenly spaced");
    expect(nudgeCopy(meal).body).toContain("log Meal 2");
  });

  it("adds a mg dose across the week and leaves IU alone", () => {
    expect(weeklyMg("150 mg", "Twice a week")).toBe(300);
    expect(weeklyMg("500 IU", "Twice a week", "IU")).toBeNull();
  });
});
