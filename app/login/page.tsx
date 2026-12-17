import { APP_NAME, demoLoginEnabled } from "@coach/shared";
import { COACH_EMAIL } from "@coach/db";
import { loginAction, magicLinkAction } from "@/app/actions";
import { headers } from "next/headers";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; sent?: string; reset?: string; link?: string }> }) {
  const query = await searchParams;
  const headerList = await headers();
  const proto = headerList.get("x-forwarded-proto") ?? "http";
  const host = headerList.get("x-forwarded-host") ?? headerList.get("host") ?? "localhost:3000";
  const origin = `${proto}://${host}`;
  const demo = demoLoginEnabled();
  return (
    <div className="login">
      <section className="login-side">
        <div>
          <div className="kicker">{APP_NAME}</div>
          <h1>The desk, without the maze.</h1>
          <p>Clients, check-ins, food, training and messages. One menu. Every page has an address.</p>
        </div>
        <p className="note" style={{ color: "#b7ad9e" }}>Demo day is Wednesday 16 December 2026. The name on the door is a placeholder.</p>
      </section>
      <div className="login-form stack">
        <form action={loginAction} className="stack">
          <h2>Coach sign in</h2>
          {query.error ? <p className="flag bad">That sign-in did not match a coach account. Client logins belong in the phone app.</p> : null}
          {query.link === "expired" ? <p className="flag bad">That sign-in link has expired. Ask for another.</p> : null}
          {query.sent ? <p className="flag">If that email has an account, a sign-in link is on its way. In local dev it is written to the server log.</p> : null}
          {query.reset ? <p className="flag">Password updated. Sign in with the new one.</p> : null}
          <label className="field">Email
            <input name="email" type="email" defaultValue={demo ? COACH_EMAIL : ""} autoComplete="username" required />
          </label>
          <label className="field">Password
            <input name="password" type="password" autoComplete="current-password" required />
          </label>
          <button className="btn primary" type="submit">Enter the desk</button>
        </form>
        <form action={magicLinkAction} className="stack">
          <input type="hidden" name="origin" value={origin} />
          <input type="hidden" name="kind" value="magic" />
          <label className="field">Email me a sign-in link
            <input name="email" type="email" defaultValue={demo ? COACH_EMAIL : ""} required />
          </label>
          <button className="btn" type="submit">Send a magic link</button>
        </form>
        <form action={magicLinkAction} className="stack">
          <input type="hidden" name="origin" value={origin} />
          <input type="hidden" name="kind" value="reset" />
          <label className="field">Forgot the password
            <input name="email" type="email" placeholder="Email for a reset link" required />
          </label>
          <button className="btn" type="submit">Send a reset link</button>
        </form>
        {demo ? <p className="note">Local demo login is on. The password is the one in COACH_DEMO_PASSWORD, not printed here.</p> : null}
        <p className="note"><a href="/phone/">Open the client phone</a> on this same site.</p>
      </div>
    </div>
  );
}
