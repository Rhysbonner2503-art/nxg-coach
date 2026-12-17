import { mockPayAction } from "@/app/actions";
import { APP_NAME } from "@coach/shared";

export default async function PayPage({ searchParams }: { searchParams: Promise<{ client?: string; plan?: string; amount?: string; result?: string; portal?: string }> }) {
  const query = await searchParams;
  return (
    <div className="login">
      <form className="login-form stack" action={mockPayAction}>
        <p className="kicker">{APP_NAME}</p>
        <h1>Payment</h1>
        {query.result === "ok" ? <p className="flag">The test payment is recorded. No card was charged.</p> : null}
        {query.result === "cancel" ? <p className="note">Checkout was cancelled.</p> : null}
        {query.portal ? <p className="lede">This stands in for the Stripe customer portal until a test key is set. The client would update their card here.</p> : null}
        {query.plan ? <p className="lede">{query.plan} · £{((Number(query.amount) || 0) / 100).toFixed(0)}</p> : <p className="lede">A hosted payment page. The phone app does not take card details.</p>}
        {query.client && query.plan ? (
          <>
            <input type="hidden" name="clientId" value={query.client} />
            <button className="btn primary" type="submit">Mark test payment received</button>
          </>
        ) : null}
      </form>
    </div>
  );
}
