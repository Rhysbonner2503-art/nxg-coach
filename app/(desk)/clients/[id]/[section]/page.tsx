import { notFound } from "next/navigation";
import { accountSettings, clientCalendar, clientOverview, cycleBundle, gallery, latestHealth, listMarkers, listProtocol, measurementSeries, metricSeries, phaseList, supplementPlan, } from "@coach/db";
import { WEEKDAY_NAMES, formatPretty } from "@coach/shared";
import { clientSettingsAction, cycleAction, markerAction, phaseAction } from "@/app/actions";
import { mediaUrl } from "@coach/db";
import { PoseFigure, TotmNote, Trend, kg, signed } from "@/components/ui";
import { database, requireCoach } from "@/lib/auth";
function tape(rows: Record<string, string | number | null>[], key: string) {
    return rows
        .filter((row) => row[key] != null)
        .map((row) => ({ date: String(row.taken_on), value: Number(row[key]) }));
}
export default async function SectionPage({ params }: {
    params: Promise<{
        id: string;
        section: string;
    }>;
}) {
    const { id, section } = await params;
    const session = await requireCoach();
    const db = await database();
    if (section === "physique") {
        const weight = await metricSeries(db, session, id, "weight");
        const sleep = await metricSeries(db, session, id, "sleep");
        const steps = await metricSeries(db, session, id, "steps");
        const tapeRows = await measurementSeries(db, session, id);
        const health = await latestHealth(db, id);
        const markers = await listMarkers(db, session, id);
        const protocol = await listProtocol(db, session, id);
        const cycle = await cycleBundle(db, id, (await accountSettings(db)).anchor_date);
        const pressure = markers.find((marker) => marker.kind === "blood_pressure");
        return (<div className="stack">
        <div className="cards">
          <div className="stat"><span>Resting HR</span><b>{health?.resting_hr ?? "—"}</b><em className="muted">{health?.log_date ?? "No reading"}</em></div>
          <div className="stat"><span>Blood pressure</span><b>{pressure?.value ?? "—"}</b><em className="muted">{pressure ? formatPretty(pressure.taken_on) : "No reading"}</em></div>
          <div className="stat"><span>Sleep</span><b>{sleep.stats.avg ?? "—"}</b><em className="muted">7-day hours</em></div>
          <div className="stat"><span>Steps</span><b>{steps.stats.avg ?? "—"}</b><em className="muted">7-day average</em></div>
        </div>
        <TotmNote message={cycle.status?.message} />
        <section className="card">
          <h2 style={{ marginTop: 0 }}>Weight</h2>
          <Trend points={weight.points} unit="kg" bands={cycle.leadUpDates} />
          <p className="note">Latest {kg(weight.stats.latest)} · 7-day average {kg(weight.stats.avg)} · {signed(weight.stats.delta, "kg")} against the previous week.</p>
        </section>
        <div className="grid2">
          <section className="card"><h2 style={{ marginTop: 0 }}>Waist</h2><Trend points={tape(tapeRows, "waist")} unit="cm"/></section>
          <section className="card"><h2 style={{ marginTop: 0 }}>Hips</h2><Trend points={tape(tapeRows, "hips")} unit="cm"/></section>
        </div>
        <section className="card stack">
          <h2 style={{ marginTop: 0 }}>Protocol timeline</h2>
          <p className="note">Coach only. This stays off the athlete phone.</p>
          {protocol.length === 0 ? <p className="note">No compounds recorded.</p> : protocol.map((row) => (
            <div className="spread" key={row.id}>
              <div><strong>{row.compound}</strong><div className="note">{row.dose} · {row.frequency}</div></div>
              <div className="note num">{formatPretty(row.start_date)}{row.end_date ? ` → ${formatPretty(row.end_date)}` : " → open"}</div>
            </div>
          ))}
        </section>
        <section className="card stack">
          <h2 style={{ marginTop: 0 }}>Bloodwork</h2>
          {markers.filter((marker) => marker.kind === "bloodwork").map((marker) => (
            <div className="spread" key={marker.id}>
              <div><strong>{marker.label}</strong><div className="note">{marker.note}</div></div>
              <div className="num">{marker.value}<div className="note">{formatPretty(marker.taken_on)}</div></div>
            </div>
          ))}
          <form className="stack" action={markerAction}>
            <input type="hidden" name="clientId" value={id} />
            <div className="grid2">
              <label className="field">Kind
                <select name="kind"><option value="blood_pressure">Blood pressure</option><option value="bloodwork">Bloodwork</option></select>
              </label>
              <label className="field">Date<input name="takenOn" type="date" required defaultValue="2026-12-16" /></label>
            </div>
            <label className="field">Label<input name="label" required placeholder="Haematocrit or Blood pressure" /></label>
            <label className="field">Value<input name="value" required placeholder="0.46 or 118/74" /></label>
            <label className="field">Note<textarea name="note" placeholder="Invented demo line" /></label>
            <button className="btn" type="submit">Save marker</button>
          </form>
        </section>
      </div>);
    }
    if (section === "activity") {
        const steps = await metricSeries(db, session, id, "steps");
        const cardio = await metricSeries(db, session, id, "cardio");
        return (<div className="stack">
        <section className="card">
          <h2 style={{ marginTop: 0 }}>Steps</h2>
          <Trend points={steps.points} unit="steps"/>
          <p className="note">Average {steps.stats.avg ?? "—"} · {signed(steps.stats.delta, "steps", 0)}</p>
        </section>
        <section className="card">
          <h2 style={{ marginTop: 0 }}>Cardio</h2>
          <Trend points={cardio.points} unit="min"/>
          <p className="note">Minutes. Average {cardio.stats.avg ?? "—"}.</p>
        </section>
      </div>);
    }
    if (section === "sleep") {
        const sleep = await metricSeries(db, session, id, "sleep");
        return (<section className="card">
        <h2 style={{ marginTop: 0 }}>Sleep</h2>
        <Trend points={sleep.points} unit="h"/>
        <p className="note">Hours, stored as a number. Average {sleep.stats.avg ?? "—"} h.</p>
      </section>);
    }
    if (section === "state") {
        const soreness = await metricSeries(db, session, id, "soreness");
        const energy = await metricSeries(db, session, id, "energy");
        return (<div className="grid2">
        <section className="card"><h2 style={{ marginTop: 0 }}>Soreness</h2><Trend points={soreness.points} unit="/10"/></section>
        <section className="card"><h2 style={{ marginTop: 0 }}>Energy</h2><Trend points={energy.points} unit="/10"/></section>
      </div>);
    }
    if (section === "gallery") {
        const weeks = await gallery(db, session, id);
        return (<div className="stack">
        {weeks.length === 0 ? <p className="empty">No progress photos yet.</p> : null}
        {weeks.map((week, index) => {
            const older = weeks[index + 1];
            return (<section className="card stack" key={week.id}>
            <h2 style={{ marginTop: 0 }}>Week of {week.dueLabel}{week.weight_kg != null ? ` · ${week.weight_kg.toFixed(1)} kg` : ""}{older ? ` beside week of ${older.dueLabel}` : ""}</h2>
            {["front", "side", "back"].map((pose) => {
                const current = week.photos.find((photo) => photo.pose === pose);
                const earlier = older?.photos.find((photo) => photo.pose === pose);
                return (<div key={pose}>
                  <p className="note" style={{ textTransform: "capitalize" }}>{pose}</p>
                  <div className="photo-pair">
                    <PoseFigure svg={current?.svg} image={current?.image_data} href={current?.media_id ? mediaUrl(current.media_id) : undefined} label={`${pose} this week`}/>
                    <PoseFigure svg={earlier?.svg} image={earlier?.image_data} href={earlier?.media_id ? mediaUrl(earlier.media_id) : undefined} label={`${pose} the week before`}/>
                  </div>
                </div>);
            })}
          </section>);
        })}
      </div>);
    }
    if (section === "calendar") {
        const days = await clientCalendar(db, session, id);
        return (<div className="cards" style={{ gridTemplateColumns: "repeat(7, minmax(0, 1fr))" }}>
        {days.map((day) => (<div className="card" key={day.date}>
            <strong>{day.label.split(",")[0]}{day.isToday ? " · today" : ""}</strong>
            <div className="note">{day.workout ? `${day.workout.name}${day.workout.logged ? " · logged" : ""}` : "Rest"}</div>
            <div className="note">{day.kcal ? `${day.kcal} kcal planned` : "No plan"}</div>
            <div className="note">{day.steps == null ? "No steps" : `${day.steps} steps`}</div>
            {day.checkin ? <div className="note">Check-in {day.checkin}</div> : null}
          </div>))}
      </div>);
    }
    if (section === "phases") {
        const phases = await phaseList(db, session, id);
        return (<div className="stack">
        {phases.map((phase) => (<section className="card spread" key={phase.id}>
            <div>
              <strong>{phase.name}</strong>
              <div className="note">{phase.start_date ?? "—"} to {phase.end_date ?? "—"}{phase.weeks ? ` · ${phase.weeks} weeks` : ""}</div>
              {phase.notes ? <p>{phase.notes}</p> : null}
            </div>
            {phase.active ? <span className="pill good">Active</span> : (<form action={phaseAction}>
                <input type="hidden" name="clientId" value={id}/>
                <input type="hidden" name="phaseId" value={phase.id}/>
                <button className="btn" type="submit">Make active</button>
              </form>)}
          </section>))}
      </div>);
    }
    if (section === "supplements") {
        const overview = await clientOverview(db, session, id);
        const planId = overview.profile.supplement_plan_id;
        if (!planId)
            return <p className="empty">No supplement plan assigned.</p>;
        const plan = await supplementPlan(db, session, planId);
        return (<section className="card stack">
        <h2 style={{ margin: 0 }}>{plan.name}</h2>
        <p className="note">{plan.notes || "Amounts are written by the coach. The app does not invent them."}</p>
        {plan.items.map((item) => (<div className="spread" key={item.id}>
            <div><strong>{item.name}</strong><div className="note">{item.timing}{item.brand ? ` · ${item.brand}` : ""}</div></div>
            <span>{item.amount}</span>
          </div>))}
      </section>);
    }
    if (section === "cycle") {
        const cycle = await cycleBundle(db, id, (await accountSettings(db)).anchor_date);
        const row = cycle.status;
        return (<div className="stack">
        <TotmNote message={row?.message} />
        <section className="card stack">
          <h2 style={{ margin: 0 }}>{row ? `${row.phase} · day ${row.cycleDay}` : "Cycle tracking is off"}</h2>
          <p className="note">{row ? `Next period ${formatPretty(row.nextStart)}. ${row.guide.happening}` : "Turn this on for a client who wants the phases and the lead-up note. It stays off until they, or you, opt in."}</p>
          <form className="stack" action={cycleAction}>
            <input type="hidden" name="clientId" value={id} />
            <label className="field"><span className="row"><input type="checkbox" name="optIn" defaultChecked={Boolean(row)} /> Track this cycle</span></label>
            <div className="grid2">
              <label className="field">Cycle length (days)<input name="cycleLength" type="number" min={21} max={45} defaultValue={row?.cycleLength ?? 28} /></label>
              <label className="field">Period length (days)<input name="periodLength" type="number" min={2} max={10} defaultValue={row?.periodLength ?? 5} /></label>
              <label className="field">Last period started<input name="lastStart" type="date" defaultValue={cycle.lastStart ?? ""} /></label>
            </div>
            <button className="btn primary" type="submit">Save cycle</button>
          </form>
        </section>
        {cycle.phases.map((phase) => (
          <section className="card stack" key={phase.phase}>
            <h2 style={{ margin: 0 }}>{phase.phase}</h2>
            <p>{phase.happening}</p>
            <p className="note">Energy. {phase.energy}</p>
            <p className="note">Training. {phase.training}</p>
            <p className="note">Hunger. {phase.hunger}</p>
            <p className="note">Recovery. {phase.recovery}</p>
            <p className="note">Scale. {phase.scale}</p>
          </section>
        ))}
      </div>);
    }
    if (section === "settings") {
        const overview = await clientOverview(db, session, id);
        const client = overview.profile;
        return (<form className="card stack" action={clientSettingsAction} style={{ maxWidth: 640 }}>
        <input type="hidden" name="clientId" value={id}/>
        <label className="field">Status
          <select name="status" defaultValue={client.status}>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </label>
        <label className="field">Tags
          <input name="tags" defaultValue={client.tags}/>
        </label>
        <label className="field">Notes
          <textarea name="notes" defaultValue={client.notes ?? ""}/>
        </label>
        <div className="grid2">
          <label className="field">Step target<input name="targetSteps" type="number" defaultValue={client.target_steps}/></label>
          <label className="field">Sleep target (h)<input name="targetSleep" type="number" step="0.1" defaultValue={client.target_sleep}/></label>
          <label className="field">Water target (litres)<input name="waterLitres" type="number" min={0.5} max={10} step="0.1" defaultValue={(client.water_target_ml / 1000).toFixed(1)}/></label>
          <label className="field"><span className="row"><input type="checkbox" name="countFluids" defaultChecked={client.count_fluids !== 0} /> Count tea, coffee and sugar-free juice toward the water target</span></label>
          <label className="field">Check-in day
            <select name="checkinWeekday" defaultValue={String(client.checkin_weekday)}>
              {WEEKDAY_NAMES.map((name, index) => <option key={name} value={index}>{name}</option>)}
            </select>
          </label>
          <label className="field">Price (GBP)<input name="price" defaultValue={client.price_gbp ?? ""}/></label>
          <label className="field">Schedule<input name="schedule" defaultValue={client.price_schedule ?? "monthly"}/></label>
        </div>
        <button className="btn primary" type="submit">Save client</button>
        <p className="note"><a href={`/export/${id}`}>Download this client&apos;s data</a></p>
      </form>);
    }
    notFound();
}
