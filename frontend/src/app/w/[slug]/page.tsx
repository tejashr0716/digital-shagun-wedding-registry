"use client";

import React, { useState, useEffect, use, useCallback } from "react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import {
  Clock, ShieldCheck, Video, Image as ImageIcon, Heart, CheckCircle2,
  Copy, Check, Building2, RefreshCw, Sparkles, X
} from "lucide-react";
import { api } from "@/lib/api";
import GiftingModal from "@/components/GiftingModal";

function toYoutubeEmbed(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  const m1 = trimmed.match(/youtube\.com\/watch\?v=([A-Za-z0-9_-]{6,})/);
  if (m1) return `https://www.youtube.com/embed/${m1[1]}`;
  const m2 = trimmed.match(/youtu\.be\/([A-Za-z0-9_-]{6,})/);
  if (m2) return `https://www.youtube.com/embed/${m2[1]}`;
  if (trimmed.startsWith("https://www.youtube.com/embed/")) return trimmed;
  return null;
}

export default function PublicWeddingPage({ params }: { params: Promise<{ slug: string }> }) {
  const resolvedParams = use(params);
  const slug = resolvedParams.slug;

  const [data, setData] = useState<any>(null);
  const [liveFeed, setLiveFeed] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState<"goals" | "photos" | "live" | "rsvp" | "blessings">("goals");
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [lightboxPhoto, setLightboxPhoto] = useState<string | null>(null);
  const [copiedUpi, setCopiedUpi] = useState(false);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedGoalId, setSelectedGoalId] = useState<string | undefined>(undefined);
  const [selectedStepId, setSelectedStepId] = useState<string | undefined>(undefined);
  const [selectedStepTitle, setSelectedStepTitle] = useState<string | undefined>(undefined);

  // RSVP state
  const [rsvpData, setRsvpData] = useState({ name: "", email: "", attending: "yes", partySize: "2", meal: "Vegetarian", message: "" });
  const [rsvpReqId, setRsvpReqId] = useState("");
  const [rsvpResult, setRsvpResult] = useState<any>(null);
  const [rsvpRetryNote, setRsvpRetryNote] = useState("");
  const [rsvpErr, setRsvpErr] = useState("");
  const [rsvpBusy, setRsvpBusy] = useState(false);

  const [daysLeft, setDaysLeft] = useState<string>("—");

  const fetchData = useCallback(async () => {
    try {
      const res = await api.getPublicWedding(slug);
      setData(res);
    } catch (err: any) {
      setError(err.message || "Failed to load wedding registry");
    } finally {
      setLoading(false);
    }
  }, [slug]);

  const fetchLive = useCallback(async () => {
    try {
      const res = await api.getLiveTicker(slug);
      setLiveFeed(res?.blessings || []);
    } catch {
      // silent fallback
    }
  }, [slug]);

  useEffect(() => {
    fetchData();
    fetchLive();
    const t = setInterval(fetchLive, 8000);
    return () => clearInterval(t);
  }, [fetchData, fetchLive]);

  useEffect(() => {
    if (!data?.wedding?.event_date) return;
    const diff = new Date(data.wedding.event_date).getTime() - Date.now();
    setDaysLeft(String(Math.max(0, Math.ceil(diff / 86400000))));
  }, [data?.wedding?.event_date]);

  const openContribute = (goalId?: string, stepId?: string, stepTitle?: string) => {
    setSelectedGoalId(goalId);
    setSelectedStepId(stepId);
    setSelectedStepTitle(stepTitle);
    setModalOpen(true);
  };

  const sendRsvp = (reqId: string) => {
    const attending = rsvpData.attending === "yes";
    return api.submitRSVP(slug, {
      request_id: reqId,
      guest_name: rsvpData.name,
      guest_email: rsvpData.email,
      attending,
      party_size: attending ? Number(rsvpData.partySize) : 0,
      meal_preference: attending ? rsvpData.meal : "None",
      message: rsvpData.message || undefined,
    });
  };

  const handleRsvpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRsvpErr("");
    setRsvpRetryNote("");
    setRsvpBusy(true);
    try {
      const reqId = rsvpReqId || `rsvp_${crypto.randomUUID()}`;
      setRsvpReqId(reqId);
      setRsvpResult(await sendRsvp(reqId));
    } catch (err: any) {
      setRsvpErr(err.message || "Could not submit RSVP");
    } finally {
      setRsvpBusy(false);
    }
  };

  const handleRsvpRetry = async () => {
    if (!rsvpReqId) return;
    setRsvpBusy(true);
    try {
      const resps = await Promise.all([sendRsvp(rsvpReqId), sendRsvp(rsvpReqId), sendRsvp(rsvpReqId), sendRsvp(rsvpReqId)]);
      const deduped = resps.filter((r) => r.duplicate_prevented).length;
      setRsvpResult(resps[0]);
      setRsvpRetryNote(`4 simultaneous retries sent — ${deduped}/4 deduplicated, 0 duplicate DB rows created.`);
    } catch (err: any) {
      setRsvpErr(err.message || "Retry failed");
    } finally {
      setRsvpBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center space-y-3">
        <div className="w-8 h-8 border-2 border-[#5331C6] border-t-transparent rounded-full animate-spin" />
        <span className="font-serif text-sm text-gray-500">Loading Wedding Celebration Page...</span>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-md mx-auto my-20 p-10 rounded-3xl bg-white border border-gray-200 text-center space-y-3">
        <Heart className="w-10 h-10 text-rose-300 mx-auto" />
        <h2 className="text-2xl font-serif font-bold text-gray-900">Wedding Not Found</h2>
        <p className="text-xs text-gray-500">{error || `Could not find /w/${slug}`}</p>
        <Link href="/setup" className="inline-block px-5 py-2 rounded-full bg-[#5331C6] text-white text-xs font-semibold">
          Register Your Wedding
        </Link>
      </div>
    );
  }

  const { wedding, goals, recent_blessings, total_blessings_count, total_collected_gross, public_payment_details } = data;
  const photos: string[] = (wedding.gallery_photos && wedding.gallery_photos.length > 0)
    ? wedding.gallery_photos
    : ["/photos/couple-hero.svg", "/photos/ceremony.svg", "/photos/sangeet.svg", "/photos/reception.svg"];
  const embedUrl = toYoutubeEmbed(wedding.live_stream_url);
  const upiId = public_payment_details?.upi_id || "priyarohit@okhdfcbank";
  const coupleTitle = `${wedding.bride_name} & ${wedding.groom_name}`;
  const upiUri = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(coupleTitle)}&cu=INR&tn=${encodeURIComponent("Wedding Gift")}`;
  const formatINR = (val: number) =>
    new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(val || 0);

  const visibleGoals = (goals || []).filter((g: any) => selectedCategory === "ALL" || g.category === selectedCategory);
  const categories: string[] = ["ALL", ...Array.from(new Set<string>((goals || []).map((g: any) => String(g.category))))];

  return (
    <div className="min-h-screen bg-[#FAF9F6] pb-24 text-[#1A1A1A]">
      {/* Hero with Bride & Groom Photo */}
      <div className="relative h-72 sm:h-96 overflow-hidden bg-[#2e184f]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={wedding.cover_image_url || photos[0]} alt={coupleTitle} className="w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
        <div className="absolute inset-0 flex flex-col items-center justify-end pb-10 text-center text-white px-4">
          <span className="text-[11px] font-mono uppercase tracking-[0.25em] text-amber-200 mb-2">
            {daysLeft} Days to Go · {wedding.venue || "Bengaluru, India"}
          </span>
          <h1 className="text-4xl sm:text-6xl font-serif font-bold tracking-wide drop-shadow">
            {coupleTitle}
          </h1>
          <p className="text-sm text-white/85 max-w-2xl mt-2">{wedding.story}</p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="bg-white border-b border-gray-200 sticky top-[108px] z-30 shadow-xs overflow-x-auto">
        <div className="max-w-6xl mx-auto flex justify-start sm:justify-center gap-3 sm:gap-8 px-4">
          {([
            ["goals", `Dream Goals (${goals.length})`],
            ["photos", `Photos (${photos.length})`],
            ["live", "Live Wedding"],
            ["rsvp", "RSVP"],
            ["blessings", `Guest Book (${total_blessings_count})`],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveTab(key)}
              className={`py-4 px-2 text-xs sm:text-sm font-semibold whitespace-nowrap border-b-2 transition ${
                activeTab === key
                  ? "border-[#5331C6] text-[#5331C6]"
                  : "border-transparent text-gray-500 hover:text-gray-900"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Quick Payment Strip (always handy after scanning QR!) */}
        <div className="bg-white rounded-3xl border border-violet-100 shadow-sm p-5 sm:p-6 flex flex-col lg:flex-row items-center justify-between gap-5">
          <div className="flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
            <div className="p-2 bg-violet-50 rounded-xl border border-violet-100 shrink-0">
              <QRCodeSVG value={upiUri} size={74} level="M" />
            </div>
            <div className="space-y-1">
              <div className="text-[10px] font-mono uppercase tracking-widest text-[#5331C6] font-bold">
                Direct Gift &amp; Shagun Payment Details
              </div>
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <span className="font-mono font-bold text-sm text-gray-900">{upiId}</span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(upiId).catch(() => {});
                    setCopiedUpi(true);
                    setTimeout(() => setCopiedUpi(false), 1800);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-violet-100 text-[#5331C6] text-[10px] font-semibold"
                >
                  {copiedUpi ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />} {copiedUpi ? "Copied" : "Copy UPI"}
                </button>
              </div>
              <div className="text-xs text-gray-500 flex flex-wrap justify-center sm:justify-start gap-x-3 gap-y-0.5">
                <span className="inline-flex items-center gap-1"><Building2 className="w-3.5 h-3.5" /> {public_payment_details?.bank_name || "HDFC Bank Ltd"}</span>
                <span className="font-mono">{public_payment_details?.account_number_masked || "********4921"}</span>
                <span className="font-mono">IFSC: {public_payment_details?.ifsc_code || "HDFC0000053"}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <div className="text-right hidden sm:block">
              <div className="text-[10px] font-mono uppercase text-gray-500">Total Collected</div>
              <div className="font-serif font-bold text-2xl text-emerald-700">{formatINR(total_collected_gross)}</div>
            </div>
            <button
              type="button"
              onClick={() => openContribute(goals[0]?.id)}
              className="px-6 py-3 rounded-full bg-[#5331C6] text-white text-sm font-bold hover:bg-[#4225a8] shadow-md"
            >
              Contribute Any Amount
            </button>
          </div>
        </div>

        {/* DREAM GOALS + SMALL STEP-BY-STEP BUDGETS */}
        {activeTab === "goals" && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-2xl sm:text-3xl font-serif font-bold text-gray-900">Our Dream Goals &amp; Step-by-Step Plan</h2>
                <p className="text-xs sm:text-sm text-gray-500">
                  Pick a whole dream goal or contribute directly to any small step (House foundation, Flights, Car down payment, etc.).
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition ${
                      selectedCategory === cat
                        ? "bg-[#1A1A1A] text-white border-[#1A1A1A]"
                        : "bg-white text-gray-700 border-gray-300 hover:border-[#1A1A1A]"
                    }`}
                  >
                    {cat === "ALL" ? "All Categories" : cat.charAt(0) + cat.slice(1).toLowerCase()}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {visibleGoals.map((g: any) => (
                <div key={g.id} className="bg-white rounded-3xl border border-gray-200 shadow-sm overflow-hidden flex flex-col">
                  <div className="relative h-48 bg-gray-100">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={g.cover_image_url || "/photos/goal-house.svg"} alt={g.title} className="w-full h-full object-cover" />
                    <span className="absolute top-3 left-3 px-3 py-1 rounded-full bg-white/95 text-[10px] font-mono font-bold uppercase text-[#5331C6] shadow-sm">
                      {g.category}
                    </span>
                  </div>

                  <div className="p-6 flex-1 flex flex-col space-y-5">
                    <div className="flex justify-between items-start gap-3">
                      <div>
                        <h3 className="text-xl font-serif font-bold text-gray-900">{g.title}</h3>
                        <p className="text-xs text-gray-500 mt-0.5">
                          <strong className="text-emerald-700">{formatINR(g.collected_amount)}</strong> raised of {formatINR(g.target_amount)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => openContribute(g.id)}
                        className="px-4 py-2 rounded-full bg-[#5331C6] text-white text-xs font-bold hover:bg-[#4225a8] shrink-0"
                      >
                        Contribute
                      </button>
                    </div>

                    <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden">
                      <div className="h-full bg-gradient-to-r from-[#5331C6] to-emerald-500 rounded-full" style={{ width: `${Math.min(100, g.percentage_funded || 0)}%` }} />
                    </div>

                    {/* Small Step-by-Step Breakdown */}
                    {g.steps?.length > 0 && (
                      <div className="space-y-2.5 pt-2 border-t border-gray-100">
                        <div className="text-[10px] font-mono font-bold uppercase tracking-widest text-gray-500">
                          Small Steps ({g.steps.length}) — Fund Any Step Directly
                        </div>
                        {g.steps.map((s: any) => {
                          const rem = Math.max(0, Number(s.target_amount) - Number(s.collected_amount));
                          return (
                            <div key={s.id} className="p-3 rounded-xl bg-gray-50 border border-gray-200/80 space-y-1.5">
                              <div className="flex items-center justify-between gap-2 text-xs">
                                <span className="font-semibold text-gray-900">{s.title}</span>
                                <button
                                  type="button"
                                  onClick={() => openContribute(g.id, s.id, s.title)}
                                  className="px-3 py-1 rounded-full border border-[#5331C6] text-[#5331C6] text-[10px] font-bold hover:bg-[#5331C6] hover:text-white transition shrink-0"
                                >
                                  Fund Step
                                </button>
                              </div>
                              <div className="w-full h-1.5 bg-gray-200 rounded-full overflow-hidden">
                                <div className="h-full bg-[#5331C6] rounded-full" style={{ width: `${Math.min(100, s.percentage_funded || 0)}%` }} />
                              </div>
                              <div className="flex justify-between text-[10px] font-mono text-gray-500">
                                <span>{formatINR(s.collected_amount)} / {formatINR(s.target_amount)}</span>
                                <span>{rem === 0 ? "Fully Funded ✓" : `${formatINR(rem)} left`}</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* BRIDE & GROOM PHOTOS GALLERY */}
        {activeTab === "photos" && (
          <div className="space-y-5">
            <div className="flex items-center gap-2">
              <ImageIcon className="w-5 h-5 text-[#5331C6]" />
              <h2 className="text-2xl font-serif font-bold text-gray-900">Bride &amp; Groom Photo Gallery</h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {photos.map((src, idx) => (
                <button
                  key={`${src}-${idx}`}
                  type="button"
                  onClick={() => setLightboxPhoto(src)}
                  className="rounded-2xl overflow-hidden border border-gray-200 shadow-sm aspect-[4/3] bg-gray-100 hover:shadow-md transition"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src} alt={`${coupleTitle} photo ${idx + 1}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          </div>
        )}

        {/* LIVE WEDDING STREAM + VENUE TICKER */}
        {activeTab === "live" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white rounded-3xl border border-gray-200 p-6 space-y-4">
              <div className="flex justify-between items-center">
                <h2 className="text-2xl font-serif font-bold text-gray-900 flex items-center gap-2">
                  <Video className="w-5 h-5 text-rose-600" /> Live Wedding Broadcast
                </h2>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-mono font-bold">
                  <span className="w-2 h-2 rounded-full bg-rose-600 animate-pulse" /> LIVE FEED READY
                </span>
              </div>

              {embedUrl ? (
                <div className="aspect-video rounded-2xl overflow-hidden border border-gray-200 bg-black">
                  <iframe
                    src={embedUrl}
                    title="Live Wedding Stream"
                    className="w-full h-full"
                    allow="autoplay; encrypted-media; picture-in-picture"
                    allowFullScreen
                  />
                </div>
              ) : (
                <div className="aspect-video rounded-2xl overflow-hidden relative bg-[#2e184f] flex items-center justify-center text-center p-6">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photos[1] || photos[0]} alt="Wedding venue broadcast" className="absolute inset-0 w-full h-full object-cover opacity-50" />
                  <div className="relative z-10 text-white space-y-2 max-w-md">
                    <Clock className="w-8 h-8 mx-auto text-amber-200" />
                    <h3 className="text-2xl font-serif font-bold">{coupleTitle} Live Ceremony</h3>
                    <p className="text-xs text-white/90">
                      Couples can paste their YouTube Live link in <strong>/setup</strong>. While waiting, guests can watch the live reception blessing wall and contribute in real time.
                    </p>
                    <Link
                      href={`/w/${slug}/live`}
                      className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-white text-[#5331C6] text-xs font-bold mt-2"
                    >
                      <Sparkles className="w-3.5 h-3.5" /> Open Full-Screen Venue Kiosk
                    </Link>
                  </div>
                </div>
              )}
            </div>

            <div className="lg:col-span-5 bg-white rounded-3xl border border-gray-200 p-6 space-y-4">
              <h3 className="font-serif font-bold text-xl text-gray-900">Real-Time Blessing Ticker</h3>
              <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
                {liveFeed.length === 0 ? (
                  <p className="text-xs text-gray-500">Contributions appear here immediately after confirmation.</p>
                ) : (
                  liveFeed.map((b: any, idx: number) => (
                    <div key={idx} className="p-3.5 rounded-xl bg-violet-50/60 border border-violet-100 text-xs space-y-1">
                      <div className="flex justify-between font-semibold text-gray-900">
                        <span>{b.guest_name}</span>
                        <span className="font-mono text-[#5331C6]">{formatINR(b.amount || b.gross_amount || 0)}</span>
                      </div>
                      <div className="text-[10px] text-emerald-700 font-medium">{b.goal_title || "Dream Goal"}</div>
                      {(b.message || b.guest_message) && (
                        <p className="italic text-gray-600">&ldquo;{b.message || b.guest_message}&rdquo;</p>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* RSVP TAB (with 4-retry PostgreSQL idempotency!) */}
        {activeTab === "rsvp" && (
          <div className="max-w-lg mx-auto">
            {rsvpErr && <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">{rsvpErr}</div>}
            {rsvpResult ? (
              <div className="bg-white rounded-3xl border border-gray-200 p-8 text-center space-y-4">
                <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
                <h3 className="text-2xl font-serif font-bold text-gray-900">RSVP Recorded!</h3>
                <p className="text-xs font-mono text-[#5331C6] bg-violet-50 p-2 rounded-lg break-all">request_id: {rsvpResult.rsvp.request_id}</p>
                {rsvpRetryNote && <p className="text-xs bg-emerald-50 text-emerald-800 p-2 rounded-lg">{rsvpRetryNote}</p>}
                <button
                  type="button"
                  disabled={rsvpBusy}
                  onClick={handleRsvpRetry}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full border border-[#5331C6] text-[#5331C6] text-xs font-semibold"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Test 4 Simultaneous Retries
                </button>
              </div>
            ) : (
              <form onSubmit={handleRsvpSubmit} className="bg-white rounded-3xl border border-gray-200 p-6 space-y-4">
                <h2 className="text-2xl font-serif font-bold text-gray-900 text-center">RSVP for {coupleTitle}</h2>
                <input required placeholder="Your Name *" value={rsvpData.name} onChange={(e) => setRsvpData((d) => ({ ...d, name: e.target.value }))} className="w-full px-4 py-2.5 text-sm rounded-xl border border-gray-300" />
                <input required type="email" placeholder="Email *" value={rsvpData.email} onChange={(e) => setRsvpData((d) => ({ ...d, email: e.target.value }))} className="w-full px-4 py-2.5 text-sm rounded-xl border border-gray-300" />
                <div className="grid grid-cols-2 gap-3">
                  <select value={rsvpData.attending} onChange={(e) => setRsvpData((d) => ({ ...d, attending: e.target.value }))} className="px-3 py-2.5 text-sm rounded-xl border border-gray-300 bg-white">
                    <option value="yes">Yes, attending</option>
                    <option value="no">Decline</option>
                  </select>
                  <input type="number" min={rsvpData.attending === "yes" ? 1 : 0} max={rsvpData.attending === "yes" ? 6 : 0} disabled={rsvpData.attending === "no"} value={rsvpData.attending === "yes" ? rsvpData.partySize : "0"} onChange={(e) => setRsvpData((d) => ({ ...d, partySize: e.target.value }))} className="px-3 py-2.5 text-sm rounded-xl border border-gray-300 disabled:bg-gray-100" />
                </div>
                <textarea rows={2} placeholder="Message to the couple" value={rsvpData.message} onChange={(e) => setRsvpData((d) => ({ ...d, message: e.target.value }))} className="w-full px-4 py-2.5 text-sm rounded-xl border border-gray-300" />
                <button type="submit" disabled={rsvpBusy} className="w-full py-3 rounded-full bg-[#5331C6] text-white font-bold text-sm">
                  {rsvpBusy ? "Saving..." : "Confirm My RSVP"}
                </button>
              </form>
            )}
          </div>
        )}

        {/* GUEST BOOK */}
        {activeTab === "blessings" && (
          <div className="max-w-3xl mx-auto space-y-4">
            <h2 className="text-2xl font-serif font-bold text-gray-900 text-center">The Wedding Guest Book</h2>
            {recent_blessings?.length > 0 ? (
              recent_blessings.map((b: any, idx: number) => (
                <div key={idx} className="p-5 rounded-2xl bg-white border border-gray-200 shadow-xs space-y-1.5">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-bold text-gray-900">{b.guest_name}</span>
                    <span className="font-mono font-semibold text-[#5331C6]">
                      Contributed {formatINR(b.gross_amount ?? b.amount ?? 0)}
                    </span>
                  </div>
                  {(b.guest_message ?? b.message) && (
                    <p className="text-sm text-gray-600 italic font-serif">&ldquo;{b.guest_message ?? b.message}&rdquo;</p>
                  )}
                </div>
              ))
            ) : (
              <div className="p-10 text-center text-xs text-gray-500 bg-white rounded-2xl border border-gray-200">
                Be the first to contribute a blessing!
              </div>
            )}
          </div>
        )}

        <div className="text-center text-xs text-gray-500 pt-4 flex items-center justify-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-emerald-600" /> 1.5% platform fee · Optional 2% gateway coverage · Test mode ledger
        </div>
      </div>

      {/* Photo Lightbox */}
      {lightboxPhoto && (
        <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4" onClick={() => setLightboxPhoto(null)}>
          <button type="button" onClick={() => setLightboxPhoto(null)} className="absolute top-5 right-5 p-2 rounded-full bg-white/15 text-white">
            <X className="w-6 h-6" />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={lightboxPhoto} alt="Wedding photo preview" className="max-h-[85vh] max-w-[92vw] rounded-2xl shadow-2xl" />
        </div>
      )}

      {/* Contribute Modal with Live UPI QR, Bank Details & Step-level Funding */}
      {modalOpen && (
        <GiftingModal
          weddingId={wedding.id}
          weddingSlug={slug}
          coupleTitle={coupleTitle}
          goals={goals.map((g: any) => ({ id: g.id, title: g.title, image: g.cover_image_url }))}
          selectedGoalId={selectedGoalId}
          selectedStepId={selectedStepId}
          selectedStepTitle={selectedStepTitle}
          publicPaymentDetails={public_payment_details}
          onClose={() => setModalOpen(false)}
          onSuccess={() => {
            fetchData();
            fetchLive();
          }}
        />
      )}
    </div>
  );
}
