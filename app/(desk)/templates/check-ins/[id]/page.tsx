import { templateDetail } from "@coach/db";
import { copyCheckinAction, deleteQuestionAction, questionAction } from "@/app/actions";
import { Pill } from "@/components/ui";
import { database, requireCoach } from "@/lib/auth";
export default async function CheckinTemplatePage({ params }: {
    params: Promise<{
        id: string;
    }>;
}) {
    const { id } = await params;
    const session = await requireCoach();
    const template = await templateDetail(await database(), session, id);
    return (<div className="stack">
      <div className="spread">
        <div>
          <p className="kicker">Check-in form builder</p>
          <h1 className="h1">{template.name}</h1>
          <p className="lede">{template.instructions}</p>
          <p className="note">Questions here are what the client fills in.</p>
        </div>
        <Pill tone={template.status === "in_use" ? "good" : "draft"}>{template.status.replace("_", " ")} · {template.assigned} clients</Pill>
      </div>
      {template.sections.map((section) => (<section className="card" key={section.section}>
          <h2 style={{ marginTop: 0 }}>{section.section}</h2>
          {section.questions.map((question) => (<div className="spread" key={question.id} style={{ padding: "8px 0", borderTop: "1px solid #f0e9dd" }}>
              <div>
                <strong>{question.label}</strong>
                <div className="note">{question.type}{question.required ? " · required" : ""}{question.help ? ` · ${question.help}` : ""}</div>
              </div>
              <form action={deleteQuestionAction}>
                <input type="hidden" name="questionId" value={question.id}/>
                <button className="btn" type="submit">Remove</button>
              </form>
            </div>))}
        </section>))}
      {template.id !== "tpl_checkin" ? <form action={copyCheckinAction}>
        <input type="hidden" name="fromId" value="tpl_checkin"/>
        <input type="hidden" name="toId" value={template.id}/>
        <button className="btn" type="submit">Copy questions from the weekly form</button>
      </form> : null}
      <form className="card stack" action={questionAction}>
        <h2 style={{ margin: 0 }}>Add a question</h2>
        <input type="hidden" name="templateId" value={template.id}/>
        <label className="field">Section<input name="section" defaultValue="Extra"/></label>
        <label className="field">Question<input name="label" required/></label>
        <label className="field">Type
          <select name="type" defaultValue="number">
            <option value="number">Number</option>
            <option value="scale">Scale</option>
            <option value="choice">Choice</option>
            <option value="text">Text</option>
          </select>
        </label>
        <button className="btn primary" type="submit">Add question</button>
      </form>
    </div>);
}
