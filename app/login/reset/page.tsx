import { resetPasswordAction } from "@/app/actions";

export default async function ResetPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  if (!token) return <div className="login"><p className="login-form">This reset link is missing its token.</p></div>;
  return (
    <div className="login">
      <form className="login-form stack" action={resetPasswordAction}>
        <h2>Choose a new password</h2>
        <input type="hidden" name="token" value={token} />
        <label className="field">New password
          <input name="password" type="password" minLength={8} required autoComplete="new-password" />
        </label>
        <button className="btn primary" type="submit">Save password</button>
      </form>
    </div>
  );
}
