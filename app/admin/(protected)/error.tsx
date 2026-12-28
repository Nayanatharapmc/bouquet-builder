"use client";

export default function AdminRouteError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <main className="admin-page admin-route-error" role="alert">
    <p className="admin-kicker">WORKSPACE TEMPORARILY UNAVAILABLE</p>
    <h1>We couldn’t load this page.</h1>
    <p>Check the Supabase connection and try again. Your saved catalogue data is unchanged.</p>
    <button type="button" className="button button--primary" onClick={reset}>Try again</button>
  </main>;
}
