"use client";

import { useState } from "react";
import { weeklyMg } from "@coach/shared";
import { deleteProtocolAction, protocolAction } from "@/app/actions";

type Compound = { id: string; name: string; category: string; ester: string | null; unit: string; frequencies: string; half_life: string; markers: string };
type Row = { id: string; compound: string; dose: string; frequency: string; start_date: string; end_date: string | null; notes: string | null; compound_id: string | null; unit: string | null };

const FALLBACK = ["Every day", "Twice a week", "Three times a week", "Every other day", "Once a week"];

export function ProtocolForm({ compounds, clientId, row }: { compounds: Compound[]; clientId: string; row?: Row }) {
  const [compoundId, setCompoundId] = useState(row?.compound_id || (row ? "custom" : ""));
  const [custom, setCustom] = useState(row && !row.compound_id ? row.compound : "");
  const chosen = compounds.find((item) => item.id === compoundId);
  const [dose, setDose] = useState(row?.dose ?? "");
  const [frequency, setFrequency] = useState(row?.frequency ?? "");
  const unit = chosen?.unit ?? row?.unit ?? "mg";
  const options = chosen ? chosen.frequencies.split("|") : FALLBACK;
  const weekly = weeklyMg(dose, frequency || options[0] || "", unit);
  const name = chosen?.name ?? custom;
  return (
    <form className="card stack" action={protocolAction}>
      {row ? <input type="hidden" name="id" value={row.id} /> : <h2 style={{ margin: 0 }}>Add a record</h2>}
      <input type="hidden" name="clientId" value={clientId} />
      <input type="hidden" name="compound" value={name} />
      <input type="hidden" name="compoundId" value={chosen?.id ?? ""} />
      <input type="hidden" name="unit" value={unit} />
      <label className="field">Compound
        <select value={compoundId} onChange={(event) => { setCompoundId(event.target.value); setFrequency(""); }}>
          <option value="">Choose</option>
          {compounds.map((item) => <option key={item.id} value={item.id}>{item.category} · {item.name}</option>)}
          <option value="custom">Custom, not in the list</option>
        </select>
      </label>
      {compoundId === "custom" ? <label className="field">Name<input value={custom} onChange={(event) => setCustom(event.target.value)} required /></label> : null}
      {chosen ? <p className="note">{chosen.ester ? `${chosen.ester}. ` : ""}Half-life: {chosen.half_life}. Watch: {chosen.markers}</p> : null}
      <div className="grid2">
        <label className="field">Dose<input name="dose" value={dose} onChange={(event) => setDose(event.target.value)} required placeholder={unit} /></label>
        <label className="field">Frequency
          <select name="frequency" value={frequency || options[0] || ""} onChange={(event) => setFrequency(event.target.value)}>
            {options.map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
        <label className="field">Start<input name="startDate" type="date" defaultValue={row?.start_date ?? ""} required /></label>
        <label className="field">End<input name="endDate" type="date" defaultValue={row?.end_date ?? ""} /></label>
      </div>
      <p className="note">{weekly == null ? `This one is recorded in ${unit}, so it stays out of the weekly mg total.` : `About ${weekly} mg across the week, from the dose and the frequency.`}</p>
      <label className="field">Notes<textarea name="notes" defaultValue={row?.notes ?? ""} /></label>
      <div className="row">
        <button className="btn primary" type="submit">Save record</button>
        {row ? <button className="btn danger" type="submit" formAction={deleteProtocolAction}>Remove</button> : null}
      </div>
    </form>
  );
}
