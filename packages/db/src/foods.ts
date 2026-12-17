import fs from "node:fs";
import path from "node:path";
import type { BasisUnit, FoodState } from "@coach/shared";
import { repoRoot } from "./sql.js";

export type FoodInsert = {
  id: string;
  name: string;
  category: string;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fibre_g: number | null;
  basis_qty: number;
  basis_unit: BasisUnit;
  basis_label: string;
  state: FoodState;
  label_kcal: number | null;
  check_status: string;
  notes: string;
};

function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else quoted = false;
      } else cell += char;
    } else if (char === '"') quoted = true;
    else if (char === ",") {
      row.push(cell);
      cell = "";
    } else if (char === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else if (char !== "\r") cell += char;
  }
  if (cell.length || row.length) {
    row.push(cell);
    rows.push(row);
  }
  const header = rows[0];
  return rows.slice(1).filter((cells) => cells.some((value) => value.trim() !== "")).map((cells) => {
    const record: Record<string, string> = {};
    header.forEach((key, index) => {
      record[key] = cells[index] ?? "";
    });
    return record;
  });
}

function parsePer(per: string): { qty: number; unit: BasisUnit; label: string } {
  const trimmed = per.trim();
  const grams = /^(\d+(?:\.\d+)?)g$/.exec(trimmed);
  if (grams) return { qty: Number(grams[1]), unit: "g", label: `${Number(grams[1])} g` };
  const ml = /^(\d+(?:\.\d+)?)ml$/.exec(trimmed);
  if (ml) return { qty: Number(ml[1]), unit: "ml", label: `${Number(ml[1])} ml` };
  const each = /^(\d+(?:\.\d+)?)\s+(.+)$/.exec(trimmed);
  if (each) return { qty: Number(each[1]), unit: "each", label: trimmed };
  throw new Error(`Unrecognised food basis "${per}"`);
}

function slug(name: string): string {
  return `food_${name
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "")
    .slice(0, 72)}`;
}

export function foodsCsvPath(): string {
  return path.join(repoRoot(), "packages/db/data/foods.csv");
}

export function loadFoods(): FoodInsert[] {
  const table = parseCsv(fs.readFileSync(foodsCsvPath(), "utf8"));
  const used = new Set<string>();
  return table.map((row) => {
    const name = row.name.trim();
    let id = slug(name);
    while (used.has(id)) id = `${id}_2`;
    used.add(id);
    const basis = parsePer(row.per);
    const fibre = row.fibre_g.trim() === "" ? null : Number(row.fibre_g);
    const state = row.state.trim() as FoodState;
    return {
      id,
      name,
      category: row.category.trim(),
      protein_g: Number(row.protein_g),
      carbs_g: Number(row.carbs_g),
      fat_g: Number(row.fat_g),
      fibre_g: fibre,
      basis_qty: basis.qty,
      basis_unit: basis.unit,
      basis_label: basis.label,
      state,
      label_kcal: row.kcal.trim() === "" ? null : Number(row.kcal),
      check_status: row.check_status.trim(),
      notes: row.notes.trim(),
    };
  });
}
