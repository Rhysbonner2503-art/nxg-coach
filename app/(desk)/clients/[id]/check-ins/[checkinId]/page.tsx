import Link from "next/link";
import { checkinDetail, latestHealth, listFeedbackClips, mediaUrl, metricSeries } from "@coach/db";
import { FEEDBACK_SIGN_OFF, composeFeedback } from "@coach/shared";
import { clipAction, feedbackAction, feedbackDraftAction } from "@/app/actions";
import { CloseFill, PoseBoard } from "@/components/pose-board";
import { Pill, Spark, kg, signed, statusTone } from "@/components/ui";
import { database, requireCoach } from "@/lib/auth";

const POSES = [
  { pose: "front", label: "Front" },
  { pose: "side", label: "Side" },
  { pose: "back", label: "Back" },
];

export default async function CheckinPage({ params, searchParams }: {
  params: Promise<{ id: string; checkinId: string }>;
  searchParams: Promise<{ draft?: string; clip?: string }>;
}) {
  const { id, checkinId } = await params;
  const { draft, clip } = await searchParams;
  const session = await requireCoach();
  const db = await database();
  const detail = await checkinDetail(db, session, checkinId);
  const health = await latestHealth(db, id);
  const weight = await metricSeries(db, session, id, "weight");
  const clips = await listFeedbackClips(db, session, checkinId);
  const previous = new Map((detail.previous?.answers ?? []).map((answer) => [answer.question_key, answer]));
  let preview = "";
  try {
    if (detail.draftPraise.trim() && detail.draftPoints.trim() && detail.draftClose.trim()) {
      preview = composeFeedback({
        praise: detail.draftPraise,
        points: detail.draftPoints.split(/\n+/),
        close: detail.draftClose,
        loom: detail.draftLoom,
      });
    }
  } catch {
    preview = "";
  }
  const canWrite = detail.status === "submitted" || detail.status === "reviewed";
  const shots = POSES.map((item) => {
    const current = detail.photos.find((photo) => photo.pose === item.pose);
    const earlier = detail.previous?.photos.find((photo) => photo.pose === item.pose);
    return {
      ...item,
      currentCaption: `This week · ${detail.dueLabel}`,
      previousCaption: detail.previous ? `Previous · ${detail.previous.dueLabel}` : "No earlier photo",
      current: current ? { svg: current.svg, image: current.image_data, href: current.media_id ? mediaUrl(current.media_id) : undefined } : undefined,
      previous: earlier ? { svg: earlier.svg, image: earlier.image_data, href: earlier.media_id ? mediaUrl(earlier.media_id) : undefined } : undefined,
    };
  });
  const spark = weight.points.map((point) => point.value).filter((value): value is number => value != null).slice(-8);
  return (
    <div className="stack">
      <div className="spread">
        <div>
          <p className="kicker"><Link href={`/clients/${id}/check-ins`}>All check-ins</Link></p>
          <h2 className="h2">Week of {detail.dueLabel}</h2>
        </div>
        <Pill tone={statusTone(detail.status)}>{detail.status}</Pill>
      </div>
      <PoseBoard shots={shots} />
      <div className="cards">
        <div className="stat"><span>Weight</span><b>{kg(detail.weightKg)}</b><em className="muted">{detail.previous?.weightKg != null && detail.weightKg != null ? signed(detail.weightKg - detail.previous.weightKg, "kg") : "No earlier week"}</em></div>
        <div className="stat"><span>Steps</span><b>{detail.steps ?? "—"}</b></div>
        <div className="stat"><span>Sleep</span><b>{detail.sleepHours ?? "—"}</b><em className="muted">hours</em></div>
        <div className="stat"><span>Resting HR</span><b>{health?.resting_hr ?? "—"}</b></div>
        <div className="stat"><span>Energy / soreness</span><b>{detail.energy ?? "—"}<span className="muted"> / {detail.soreness ?? "—"}</span></b></div>
      </div>
      <div className="card">
        <div className="spread">
          <div>
            <div className="note">Logged that morning {kg(detail.loggedWeight)}</div>
            <Spark values={spark} />
          </div>
          {detail.disagreement ? <p className="pill bad">Check-in and daily log differ by 0.3 kg or more.</p> : <p className="note">Weight lines agree within 0.3 kg.</p>}
        </div>
      </div>
      <details className="card">
        <summary>Biofeedback and training notes</summary>
        {detail.sections.map((section) => (
          <section key={section.section}>
            <h3>{section.section}</h3>
            {section.questions.map((question) => {
              const before = previous.get(question.question_key);
              const shown = question.number != null ? String(question.number) : question.text ?? "—";
              const delta = question.number != null && before?.number_value != null ? question.number - before.number_value : null;
              return (
                <div className="spread" key={question.question_key} style={{ padding: "8px 0", borderTop: "1px solid rgba(255,255,255,0.08)" }}>
                  <span>{question.label}</span>
                  <strong className="num">{shown}{delta != null ? ` (${delta > 0 ? "+" : ""}${delta.toFixed(1)})` : ""}</strong>
                </div>
              );
            })}
          </section>
        ))}
      </details>
      <form className="card composer" action={feedbackAction}>
        <h2 className="h2">Sandwich feedback</h2>
        <p className="note">Praise, then the points to improve, then a close. A draft stays here until you send it.</p>
        {draft === "saved" ? <p className="note">Draft saved on this page. The athlete has not been told.</p> : null}
        <input type="hidden" name="checkinId" value={detail.id} />
        <input type="hidden" name="clientId" value={id} />
        <label className="field">Praise<textarea name="praise" defaultValue={detail.draftPraise} placeholder="What went well this week" /></label>
        <label className="field">Improvements<textarea name="points" defaultValue={detail.draftPoints} placeholder={"One point on each line"} /></label>
        <label className="field">Close<textarea name="close" defaultValue={detail.draftClose} placeholder="A short line that sends them into the week" /></label>
        <CloseFill />
        <label className="field">Voice or video link<input name="loom" defaultValue={detail.draftLoom} placeholder="https://www.loom.com/share/…" /></label>
        <p className="note">Every sent note ends with: {FEEDBACK_SIGN_OFF}</p>
        {preview ? <pre className="feedback-preview">{preview}</pre> : <p className="note">Fill all three parts to preview the note.</p>}
        {detail.feedback ? <pre className="feedback-preview">{detail.feedback}</pre> : null}
        {canWrite ? (
          <div className="row">
            <button className="btn" type="submit" formAction={feedbackDraftAction}>Save draft</button>
            <button className="btn primary" type="submit">{detail.status === "reviewed" ? "Update and send" : "Send feedback"}</button>
          </div>
        ) : <p className="note">This check-in has not been submitted yet.</p>}
      </form>
      <form className="card clip" action={clipAction}>
        <input type="hidden" name="checkinId" value={detail.id} />
        <input type="hidden" name="clientId" value={id} />
        <label className="field">Attach a voice or video clip
          <input name="clip" type="file" accept="audio/*,video/mp4,video/webm,video/quicktime" />
        </label>
        <button className="btn" type="submit">Save clip</button>
        {clip === "1" ? <span className="note">Clip saved on this check-in.</span> : null}
        {clips.map((item) => <a key={item.id} href={mediaUrl(item.id)}>{item.mime}</a>)}
      </form>
    </div>
  );
}
