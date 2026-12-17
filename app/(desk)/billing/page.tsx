import { headers } from "next/headers";
import { listClients, listPlans, listSubscriptions } from "@coach/db";
import { billingMode } from "@coach/shared";
import { checkoutAction, planAction, portalAction } from "@/app/actions";
import { database, requireCoach } from "@/lib/auth";

export default async function BillingPage() {
  const session = await requireCoach();
  const db = await database();
  const plans = await listPlans(db);
  const subscriptions = await listSubscriptions(db, session);
  const clients = await listClients(db, session);
  const origin = (await headers()).get("origin") ?? "";
  let mode = "mock";
  try {
    mode = billingMode(process.env);
  } catch {
    mode = "refused";
  }
  return (
    <div className="stack">
      <div>
        <p className="kicker">Billing</p>
        <h1 className="h1">Plans and subscriptions</h1>
        <p className="lede">Checkout and the customer portal are hosted web pages, not inside the phone app. This server is in {mode === "stripe-test" ? "Stripe test mode" : mode === "mock" ? "mock mode until a test key is set" : "a refused state because a live key was set"}.</p>
      </div>
      <form className="card stack" action={planAction}>
        <h2 style={{ margin: 0 }}>New plan</h2>
        <label className="field">Name<input name="name" required placeholder="Physique coaching" /></label>
        <label className="field">Price in pounds<input name="pounds" type="number" min="1" step="1" required /></label>
        <label className="field">Interval
          <select name="interval" defaultValue="month">
            <option value="month">Monthly</option>
            <option value="year">Yearly</option>
          </select>
        </label>
        <button className="btn primary" type="submit">Save plan</button>
      </form>
      <section className="card stack">
        <h2 style={{ margin: 0 }}>Open a test checkout</h2>
        {plans.length === 0 ? <p className="empty">No plans yet.</p> : null}
        {plans.map((plan) => (
          <form key={plan.id} action={checkoutAction} className="spread">
            <input type="hidden" name="origin" value={origin} />
            <input type="hidden" name="planName" value={plan.name} />
            <input type="hidden" name="amountPence" value={plan.amount_pence} />
            <input type="hidden" name="interval" value={plan.interval} />
            <strong>{plan.name}</strong>
            <span>£{(plan.amount_pence / 100).toFixed(0)} / {plan.interval}</span>
            <select name="clientId">
              {clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}
            </select>
            <button className="btn" type="submit">Checkout</button>
          </form>
        ))}
      </section>
      <section className="card stack">
        <h2 style={{ margin: 0 }}>Subscription status</h2>
        {subscriptions.length === 0 ? <p className="empty">No subscriptions yet. A failed payment shows up here and in Alerts.</p> : null}
        {subscriptions.map((row) => (
          <div className="spread" key={row.client_id}>
            <strong>{row.name}</strong>
            <span className="note">{row.status}</span>
            {row.stripe_customer_id ? (
              <form action={portalAction}>
                <input type="hidden" name="origin" value={origin} />
                <input type="hidden" name="customerId" value={row.stripe_customer_id} />
                <button className="btn" type="submit">Customer portal</button>
              </form>
            ) : null}
          </div>
        ))}
      </section>
    </div>
  );
}
