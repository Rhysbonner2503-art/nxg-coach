import Link from "next/link";
import type { getPlan, getProgramme, listFoods, listExercises } from "@coach/db";
import { acceptTotalsAction, addExerciseAction, addFoodAction, assignNutritionAction, assignProgrammeAction, removeFoodAction } from "@/app/actions";
import { MacroBar, Macros, Pill } from "@/components/ui";

export function TemplateAssign({
  clientId,
  kind,
  templates,
}: {
  clientId: string;
  kind: "nutrition" | "training";
  templates: { id: string; name: string }[];
}) {
  return (
    <form className="card row" action={kind === "nutrition" ? assignNutritionAction : assignProgrammeAction} style={{ alignItems: "end" }}>
      <input type="hidden" name="clientId" value={clientId} />
      <label className="field" style={{ flex: 1 }}>Start from a template
        <select name="templateId" required defaultValue="">
          <option value="" disabled>Choose a template</option>
          {templates.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}
        </select>
      </label>
      <button className="btn" type="submit">Copy onto this client</button>
    </form>
  );
}

export function NutritionBuilder({
  plan,
  foods,
  query,
}: {
  plan: Awaited<ReturnType<typeof getPlan>>;
  foods: Awaited<ReturnType<typeof listFoods>>;
  query: string;
}) {
  const meals = plan.days.flatMap((day) => day.meals.map((meal) => ({ id: meal.id, label: `${day.name} · ${meal.name}` })));
  return (
    <div className="stack">
      <div className="spread">
        <div>
          <p className="kicker">{plan.isTemplate ? "Template" : "Client plan"} · {plan.status}</p>
          <h2 style={{ margin: "4px 0" }}>{plan.name}</h2>
          <p className="note">{plan.notes}</p>
        </div>
        <Pill tone={plan.check.ok ? "good" : "overdue"}>{plan.check.ok ? "Totals match" : "Needs a look"}</Pill>
      </div>
      {plan.check.ok ? (
        <div className="flag">Calories are 4× protein + 4× carbs + 9× fat from the shared foods. Meat on this plan is raw, and rice, pasta and oats are dry.</div>
      ) : null}
      {!plan.check.totalsOk ? (
        <div className="flag bad">
          <strong>The stated totals do not match the foods.</strong>
          <ul>{plan.days.flatMap((day) => day.mismatches).map((item) => <li key={item}>{item}</li>)}</ul>
          <form action={acceptTotalsAction} style={{ marginTop: 8 }}>
            <input type="hidden" name="planId" value={plan.id} />
            <button className="btn primary" type="submit">Replace the stated totals with the food totals</button>
          </form>
        </div>
      ) : null}
      {!plan.check.weighingOk ? (
        <div className="flag warn">
          <strong>Weighing rules</strong>
          <ul>{plan.days.flatMap((day) => day.weighing.map((item) => ({ day: day.name, ...item }))).map((item) => <li key={`${item.day}-${item.food}`}>{item.food}: {item.message}</li>)}</ul>
        </div>
      ) : null}
      <div className="split">
        <div className="stack">
          {plan.days.map((day) => (
            <section className="card" key={day.id}>
              <header className="spread">
                <h3 style={{ margin: 0 }}>{day.name}</h3>
                <MacroBar protein={day.computed.protein} carbs={day.computed.carbs} fat={day.computed.fat} />
              </header>
              <Macros {...day.computed} />
              {day.claimed && day.claimed.kcal !== day.computed.kcal ? <p className="note">Stated calories: {day.claimed.kcal}. Foods: {day.computed.kcal}.</p> : null}
              {day.meals.map((meal) => (
                <div className="meal" key={meal.id}>
                  <header>
                    <strong>{meal.name}</strong>
                    <span className="note">{meal.totals.kcal} kcal · P {meal.totals.protein} · C {meal.totals.carbs} · F {meal.totals.fat}</span>
                  </header>
                  {meal.foods.map((food) => (
                    <div className="foodline" key={food.id}>
                      <span>{food.name}</span>
                      <span>{food.amountLabel}</span>
                      <span>P {food.protein.toFixed(1)}</span>
                      <span>C {food.carbs.toFixed(1)}</span>
                      <span>F {food.fat.toFixed(1)}</span>
                      <span>{food.kcal} kcal</span>
                      <form action={removeFoodAction}>
                        <input type="hidden" name="lineId" value={food.id} />
                        <button className="btn" type="submit">Remove</button>
                      </form>
                    </div>
                  ))}
                </div>
              ))}
            </section>
          ))}
        </div>
        <aside className="card stack">
          <h3 style={{ margin: 0 }}>Add a food</h3>
          <form className="search" action="">
            <input name="q" defaultValue={query} placeholder="Search the library" />
            <button className="btn" type="submit">Search</button>
          </form>
          <form className="stack" action={addFoodAction}>
            <label className="field">Meal
              <select name="mealId" required>
                {meals.map((meal) => <option key={meal.id} value={meal.id}>{meal.label}</option>)}
              </select>
            </label>
            <label className="field">Food
              <select name="foodId" required>
                {foods.map((food) => <option key={food.id} value={food.id}>{food.name} · {food.canonicalKcal} kcal / {food.basis_label}</option>)}
              </select>
            </label>
            <label className="field">Amount
              <input name="amount" type="number" min="1" step="1" defaultValue="100" required />
            </label>
            <button className="btn primary" type="submit">Add to the meal</button>
          </form>
          <p className="note">The line stores the food and the amount. Protein, carbs, fat and calories are worked out from the library, so chicken is the same on every plan.</p>
          <Link href="/library/foods">Open the food library</Link>
        </aside>
      </div>
    </div>
  );
}

export function ProgrammeBuilder({
  programme,
  exercises,
}: {
  programme: Awaited<ReturnType<typeof getProgramme>>;
  exercises: Awaited<ReturnType<typeof listExercises>>;
}) {
  return (
    <div className="stack">
      <div>
        <p className="kicker">{programme.isTemplate ? "Template" : "Client programme"}</p>
        <h2 style={{ margin: "4px 0" }}>{programme.name}</h2>
        <p className="note">{programme.focus}</p>
      </div>
      <div className="row">
        {programme.muscles.slice(0, 6).map((muscle) => <Pill key={muscle.muscle}>{muscle.muscle} {muscle.sets}</Pill>)}
      </div>
      <div className="split">
        <div className="stack">
          {programme.workouts.map((workout) => (
            <section className="card" key={workout.id}>
              <header className="spread">
                <h3 style={{ margin: 0 }}>{workout.name}</h3>
                <span className="note">{workout.exercises.length} exercises · {workout.setCount} sets · about {workout.minutes} min</span>
              </header>
              {workout.exercises.map((exercise) => (
                <div className="meal" key={exercise.id}>
                  <header>
                    <strong>{exercise.name}</strong>
                    <span className="note">{exercise.muscle} · {exercise.equipment}</span>
                  </header>
                  {exercise.note ? <p className="note">{exercise.note}</p> : null}
                  {exercise.sets.map((set) => (
                    <div className="foodline" key={set.id}>
                      <span>Set {set.set_number}</span>
                      <span>{set.reps_min}–{set.reps_max} reps</span>
                      <span>{set.rest_seconds}s rest</span>
                      <span>{set.tempo ?? "—"}</span>
                      <span>{set.set_type}</span>
                    </div>
                  ))}
                </div>
              ))}
            </section>
          ))}
        </div>
        <aside className="card stack">
          <h3 style={{ margin: 0 }}>Add an exercise</h3>
          <form className="search">
            <input name="q" placeholder="Filter exercises" />
            <button className="btn" type="submit">Filter</button>
          </form>
          <form className="stack" action={addExerciseAction}>
            <label className="field">Workout
              <select name="workoutId">
                {programme.workouts.map((workout) => <option key={workout.id} value={workout.id}>{workout.name}</option>)}
              </select>
            </label>
            <label className="field">Exercise
              <select name="exerciseId">
                {exercises.map((exercise) => <option key={exercise.id} value={exercise.id}>{exercise.name} · {exercise.muscle}</option>)}
              </select>
            </label>
            <button className="btn primary" type="submit">Add 3 sets of 8–12</button>
          </form>
          <p className="note">Clients log the actual weight and reps in the phone app. This is the prescription.</p>
        </aside>
      </div>
    </div>
  );
}
