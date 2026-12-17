import Link from "next/link";
import { listFoods } from "@coach/db";
import { PageIntro, Pill } from "@/components/ui";
import { database } from "@/lib/auth";
const states = ["all", "raw", "cooked", "dry", "as_sold"];
export default async function FoodsPage({ searchParams }: {
    searchParams: Promise<{
        q?: string;
        state?: string;
    }>;
}) {
    const query = await searchParams;
    const foods = await listFoods(await database(), query.q ?? "");
    const state = query.state && query.state !== "all" ? query.state : "";
    const rows = state ? foods.filter((food) => food.state === state) : foods;
    const drift = foods.filter((food) => food.labelDrift != null).length;
    return (<div>
      <PageIntro title="Foods" lede={`${foods.length} foods, each stored once. Calories on a plan are 4× protein + 4× carbs + 9× fat. ${drift} labels on the sheet differ from that formula by more than 1 kcal; the plan uses the formula.`}>
        <form className="search">
          <input name="q" defaultValue={query.q ?? ""} placeholder="Search"/>
          {state ? <input type="hidden" name="state" value={state}/> : null}
          <button className="btn" type="submit">Search</button>
        </form>
      </PageIntro>
      <div className="subnav">
        {states.map((item) => (<Link key={item} href={`/library/foods?state=${item}${query.q ? `&q=${encodeURIComponent(query.q)}` : ""}`} className={(state || "all") === item ? "active" : ""}>{item.replace("_", " ")}</Link>))}
      </div>
      <table className="table">
        <thead>
          <tr><th>Food</th><th>State</th><th>Protein</th><th>Carbs</th><th>Fat</th><th>Fibre</th><th>kcal</th><th>Per</th></tr>
        </thead>
        <tbody>
          {rows.map((food) => (<tr key={food.id}>
              <td><strong>{food.name}</strong><div className="note">{food.category}{food.barcode ? ` · ${food.barcode}` : ""}{food.labelDrift != null ? ` · label said ${food.label_kcal}, formula is ${food.canonicalKcal}` : ""}</div></td>
              <td><Pill tone={food.state}>{food.state.replace("_", " ")}</Pill></td>
              <td>{food.protein_g}</td>
              <td>{food.carbs_g}</td>
              <td>{food.fat_g}</td>
              <td>{food.fibre_g ?? "—"}</td>
              <td>{food.canonicalKcal}</td>
              <td>{food.basis_label}</td>
            </tr>))}
        </tbody>
      </table>
    </div>);
}
