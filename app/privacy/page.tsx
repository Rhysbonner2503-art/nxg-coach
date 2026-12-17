export const metadata = { title: "Privacy draft · Coach App" };

export default function PrivacyPage() {
  return (
    <main className="content" style={{ maxWidth: 760 }}>
      <p className="kicker">Draft</p>
      <h1 className="h1">Privacy notice</h1>
      <p className="lede">This is a plain-English draft for the demo. It is not a finished policy. Replace it with the URL Rhys hosts before anyone real uses the app.</p>
      <div className="card stack">
        <p>Coach App stores health information so a coach can coach: body weight, measurements, progress photos, food and training logs, sleep, steps, and check-in answers. Under UK GDPR that is special category data. An account is only created after explicit consent.</p>
        <p>A client can export their data and delete their account from the app. Deleting removes their profile, logs, photos, messages and any private coach notes tied to them. The shared food library is not personal data and stays.</p>
        <p>Protocol records (compound, dose, frequency, dates, notes) are visible only to the coach. They are not shown in the client app. The app does not recommend doses.</p>
        <p>The app does not sell data and does not take payment inside the app. Payments, if Rhys uses them later, happen outside, through Stripe.</p>
        <p>Demo data in this build is fictional. No real client is in the database.</p>
      </div>
    </main>
  );
}
