import { FormEvent, useRef, useState } from "react";
import { api } from "@/api/client";

export default function GuestRsvpForm({ slug }: { slug: string }) {
  const [attending, setAttending] = useState(true);
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const requestId = useRef<string | null>(null);
  const sending = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending.current) return;
    const data = new FormData(event.currentTarget);
    const name = String(data.get("guestName") ?? "").trim();
    if (!name) {
      setError("Enter your name.");
      return;
    }

    requestId.current ??= crypto.randomUUID();
    sending.current = true;
    setPending(true);
    setError("");
    try {
      await api.submitRsvp(slug, {
        request_id: requestId.current,
        guest_name: name,
        attending,
        party_size: attending ? Number(data.get("partySize")) : 0,
      });
      setSaved(true);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not save your response. Try again.");
    } finally {
      sending.current = false;
      setPending(false);
    }
  }

  return (
    <section id="rsvp" aria-labelledby="rsvp-heading" className="max-w-6xl mx-auto mt-8 px-4 sm:px-6 lg:px-8">
      <div className="rounded-2xl bg-[#FAF9F6] border border-[#ECEAE5] p-5 sm:p-6">
        <h2 id="rsvp-heading" className="text-2xl font-serif font-semibold">Wedding RSVP</h2>
        {saved ? (
          <p role="status" className="mt-3 text-[#284B43]">Your RSVP is confirmed.</p>
        ) : (
          <form onSubmit={submit} className="mt-4">
            <fieldset disabled={pending} className="flex flex-wrap items-end gap-4">
              <label className="flex flex-col gap-1 text-sm">
                Your name
                <input name="guestName" autoComplete="name" maxLength={100} required
                  className="rounded-lg border border-stone-400 bg-white px-3 py-2" />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                Attendance
                <select value={attending ? "yes" : "no"} onChange={(event) => setAttending(event.target.value === "yes")}
                  className="rounded-lg border border-stone-400 bg-white px-3 py-2">
                  <option value="yes">Accept</option>
                  <option value="no">Decline</option>
                </select>
              </label>
              {attending && (
                <label className="flex flex-col gap-1 text-sm">
                  Party size
                  <input name="partySize" type="number" min={1} max={6} defaultValue={1} required
                    className="w-24 rounded-lg border border-stone-400 bg-white px-3 py-2" />
                </label>
              )}
              <button className="rounded-lg bg-[#284B43] px-4 py-2 text-white disabled:opacity-60">
                {pending ? "Saving…" : "Submit RSVP"}
              </button>
            </fieldset>
            {error && <p role="alert" className="mt-3 text-sm text-red-800">{error}</p>}
          </form>
        )}
      </div>
    </section>
  );
}
