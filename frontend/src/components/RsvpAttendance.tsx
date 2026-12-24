import { useEffect, useState } from "react";
import { api, RsvpSummary } from "@/api/client";

export default function RsvpAttendance() {
  const [summary, setSummary] = useState<RsvpSummary | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    api.getRsvpSummary().then(
      (result) => { if (active) setSummary(result); },
      () => { if (active) setError(true); },
    );
    return () => { active = false; };
  }, []);

  return (
    <section aria-labelledby="attendance-heading" className="rounded-3xl border border-[#ECEAE5] bg-white p-6">
      <h2 id="attendance-heading" className="text-xl font-serif font-semibold">RSVP attendance</h2>
      {summary ? (
        <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div><dt>Responses</dt><dd className="text-xl font-semibold">{summary.responses}</dd></div>
          <div><dt>Accepted</dt><dd className="text-xl font-semibold">{summary.accepted}</dd></div>
          <div><dt>Declined</dt><dd className="text-xl font-semibold">{summary.declined}</dd></div>
          <div><dt>Expected guests</dt><dd className="text-xl font-semibold">{summary.expected_guests}</dd></div>
        </dl>
      ) : (
        <p role="status" className="mt-3 text-sm">{error ? "Could not load attendance." : "Loading attendance…"}</p>
      )}
    </section>
  );
}
