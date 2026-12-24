"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Heart, Calendar, MapPin, Video, Image as ImageIcon,
  Plus, Trash2, ArrowRight, ArrowLeft, Check, QrCode, Wallet
} from "lucide-react";
import { api, getAuthToken, setAuthToken } from "@/lib/api";

type StepDraft = { title: string; target_amount: number };
type GoalDraft = {
  key: string;
  enabled: boolean;
  title: string;
  category: string;
  cover_image_url: string;
  steps: StepDraft[];
};

const DEFAULT_TEMPLATES: GoalDraft[] = [
  {
    key: "house",
    enabled: true,
    title: "Build Our Dream House",
    category: "HOUSE",
    cover_image_url: "/photos/goal-house.svg",
    steps: [
      { title: "Land & Registration", target_amount: 400000 },
      { title: "Foundation & Cement", target_amount: 300000 },
      { title: "Brickwork & Roofing", target_amount: 350000 },
      { title: "Electrical & Plumbing", target_amount: 200000 },
      { title: "Interior & Furniture", target_amount: 250000 },
    ],
  },
  {
    key: "honeymoon",
    enabled: true,
    title: "Honeymoon Trip",
    category: "HONEYMOON",
    cover_image_url: "/photos/goal-honeymoon.svg",
    steps: [
      { title: "Return Flights", target_amount: 110000 },
      { title: "Resort & Villa Stay", target_amount: 110000 },
      { title: "Local Sightseeing & Transfers", target_amount: 45000 },
      { title: "Candlelight Dinners & Experiences", target_amount: 35000 },
    ],
  },
  {
    key: "car",
    enabled: true,
    title: "Buy Our New Car",
    category: "CAR",
    cover_image_url: "/photos/goal-car.svg",
    steps: [
      { title: "Booking & Down Payment", target_amount: 750000 },
      { title: "RTO Registration & Insurance", target_amount: 250000 },
      { title: "Safety Dashcam & Accessories", target_amount: 120000 },
      { title: "First Family Road Trip Fuel", target_amount: 80000 },
    ],
  },
];

export default function SetupWeddingPage() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Step 1: Wedding profile, photos & live broadcast
  const [phone, setPhone] = useState("+919876543210");
  const [brideName, setBrideName] = useState("Priya Sharma");
  const [groomName, setGroomName] = useState("Rohit Verma");
  const [eventDate, setEventDate] = useState("2026-12-28");
  const [venue, setVenue] = useState("The Taj West End, Race Course Road, Bengaluru");
  const [story, setStory] = useState(
    "We are excited to start our new life together! Your blessings mean everything — help us build our dream home, plan our honeymoon, or get our first family car."
  );
  const [liveStreamUrl, setLiveStreamUrl] = useState("");
  const [galleryPhotos, setGalleryPhotos] = useState<string[]>([
    "/photos/couple-hero.svg",
    "/photos/ceremony.svg",
    "/photos/sangeet.svg",
    "/photos/reception.svg",
  ]);
  const [newPhotoUrl, setNewPhotoUrl] = useState("");
  const [slug, setSlug] = useState("priya-and-rohit");

  // Step 2: Dream Goals & small steps
  const [goals, setGoals] = useState<GoalDraft[]>(DEFAULT_TEMPLATES);

  // Step 3: Payment details (UPI + Bank)
  const [upiId, setUpiId] = useState("priyarohit@okhdfcbank");
  const [holderName, setHolderName] = useState("Priya Sharma and Rohit Verma");
  const [bankName, setBankName] = useState("HDFC Bank Ltd, Bengaluru");
  const [accountNumber, setAccountNumber] = useState("50100482914921");
  const [ifscCode, setIfscCode] = useState("HDFC0000053");

  useEffect(() => {
    api.getGoalTemplates()
      .then((res) => {
        if (res?.templates?.length) {
          setGoals(
            res.templates.map((t: any) => ({
              key: t.key,
              enabled: true,
              title: t.title,
              category: t.category,
              cover_image_url: t.cover_image_url,
              steps: (t.steps || []).map((s: any) => ({ title: s.title, target_amount: Number(s.target_amount) })),
            }))
          );
        }
      })
      .catch(() => {});
  }, []);

  const handleNamesChange = (bride: string, groom: string) => {
    setBrideName(bride);
    setGroomName(groom);
    const clean = `${bride.toLowerCase().trim()}-and-${groom.toLowerCase().trim()}`
      .replace(/[^a-z0-9\s\-]+/g, "")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-");
    setSlug(clean || "our-wedding");
    setHolderName(`${bride} and ${groom}`.trim());
  };

  const addPhoto = () => {
    const trimmed = newPhotoUrl.trim();
    if (!trimmed) return;
    setGalleryPhotos((prev) => [...prev, trimmed]);
    setNewPhotoUrl("");
  };

  const addCustomGoal = () => {
    setGoals((prev) => [
      ...prev,
      {
        key: `custom-${Date.now()}`,
        enabled: true,
        title: "Custom Dream Goal",
        category: "CUSTOM",
        cover_image_url: "/photos/couple-hero.svg",
        steps: [{ title: "Step 1", target_amount: 50000 }],
      },
    ]);
  };

  const updateGoalStep = (gIdx: number, sIdx: number, field: keyof StepDraft, value: string | number) => {
    setGoals((prev) =>
      prev.map((g, i) => {
        if (i !== gIdx) return g;
        return {
          ...g,
          steps: g.steps.map((s, j) => (j === sIdx ? { ...s, [field]: value } : s)),
        };
      })
    );
  };

  const addStepToGoal = (gIdx: number) => {
    setGoals((prev) =>
      prev.map((g, i) => (i === gIdx ? { ...g, steps: [...g.steps, { title: "New Step", target_amount: 25000 }] } : g))
    );
  };

  const removeStepFromGoal = (gIdx: number, sIdx: number) => {
    setGoals((prev) =>
      prev.map((g, i) => (i === gIdx ? { ...g, steps: g.steps.filter((_, j) => j !== sIdx) } : g))
    );
  };

  const handleSubmitAll = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      if (!getAuthToken()) {
        const authRes = await api.verifyOTP(phone.trim() || "+919876543210", "123456");
        setAuthToken(authRes.access_token);
      }

      await api.createOrUpdateWedding({
        bride_name: brideName,
        groom_name: groomName,
        event_date: eventDate,
        venue,
        story,
        cover_image_url: galleryPhotos[0] || "/photos/couple-hero.svg",
        gallery_photos: galleryPhotos,
        live_stream_url: liveStreamUrl.trim() || undefined,
        slug,
      });

      await api.updatePayoutKYC({
        account_number: accountNumber.trim(),
        ifsc_code: ifscCode.trim(),
        account_holder_name: holderName.trim(),
        bank_name: bankName.trim(),
        upi_id: upiId.trim(),
      });

      let existingTitles = new Set<string>();
      try {
        const existing = await api.listMyGoals();
        existingTitles = new Set((existing || []).map((g: any) => String(g.title).toLowerCase()));
      } catch {
        existingTitles = new Set();
      }

      for (const g of goals) {
        if (!g.enabled) continue;
        if (existingTitles.has(g.title.trim().toLowerCase())) continue;
        const cleanSteps = g.steps
          .filter((s) => s.title.trim() && Number(s.target_amount) > 0)
          .map((s, idx) => ({
            title: s.title.trim(),
            target_amount: Number(s.target_amount),
            sort_order: idx,
          }));
        const total = cleanSteps.reduce((sum, s) => sum + s.target_amount, 0) || 100000;
        await api.createGoal({
          title: g.title.trim(),
          category: g.category,
          target_amount: total,
          cover_image_url: g.cover_image_url,
          show_target_amount: true,
          is_active: true,
          steps: cleanSteps,
        });
      }

      router.push("/dashboard/qr-kit?created=1");
    } catch (err: any) {
      setError(err.message || "Registration failed. Please verify your details.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-10">
      <div className="bg-white rounded-3xl shadow-xl border border-violet-100 p-6 sm:p-10 space-y-8">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 bg-[#5331C6] text-white rounded-full flex items-center justify-center mx-auto shadow-md">
            <Heart className="w-6 h-6 fill-white" />
          </div>
          <h1 className="text-3xl font-serif font-bold text-[#212121]">
            Register Your Wedding &amp; Generate QR Scanner
          </h1>
          <p className="text-sm text-gray-500 max-w-xl mx-auto">
            Add bride &amp; groom photos, live stream, dream goals (House, Honeymoon, New Car) with every small step budget, and UPI payment details — then get your instant scannable wedding QR code.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {([
            [1, "1. Wedding, Photos & Live"],
            [2, "2. Dream Goals & Steps"],
            [3, "3. Payment & QR Code"],
          ] as const).map(([num, label]) => (
            <button
              key={num}
              type="button"
              onClick={() => setStep(num)}
              className={`py-2.5 px-3 rounded-xl text-xs font-semibold border transition ${
                step === num
                  ? "bg-[#5331C6] text-white border-[#5331C6]"
                  : step > num
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : "bg-gray-50 text-gray-500 border-gray-200"
              }`}
            >
              {step > num ? "✓ " : ""}{label}
            </button>
          ))}
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-red-50 text-red-700 text-xs border border-red-200">{error}</div>
        )}

        <form onSubmit={handleSubmitAll} className="space-y-6">
          {step === 1 && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Organizer Mobile *</label>
                  <input required value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-gray-300" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Bride&apos;s Name *</label>
                  <input required value={brideName} onChange={(e) => handleNamesChange(e.target.value, groomName)} className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-gray-300" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Groom&apos;s Name *</label>
                  <input required value={groomName} onChange={(e) => handleNamesChange(brideName, e.target.value)} className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-gray-300" />
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-violet-50 border border-violet-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <span className="font-mono text-gray-800">
                  QR redirects guests to: <strong className="text-[#5331C6]">/w/{slug}</strong>
                </span>
                <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold"><Check className="w-3.5 h-3.5" /> Ready</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Wedding Date *</label>
                  <div className="relative">
                    <Calendar className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
                    <input type="date" required value={eventDate} onChange={(e) => setEventDate(e.target.value)} className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl border border-gray-300" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Venue &amp; City</label>
                  <div className="relative">
                    <MapPin className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
                    <input value={venue} onChange={(e) => setVenue(e.target.value)} className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl border border-gray-300" />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Live Wedding Stream URL (Optional YouTube Live)</label>
                <div className="relative">
                  <Video className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    placeholder="https://www.youtube.com/watch?v=... (optional)"
                    value={liveStreamUrl}
                    onChange={(e) => setLiveStreamUrl(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl border border-gray-300"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Our Story / Message to Guests</label>
                <textarea rows={2} value={story} onChange={(e) => setStory(e.target.value)} className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-gray-300" />
              </div>

              <div className="space-y-2.5">
                <label className="block text-xs font-semibold text-gray-700 flex items-center gap-1.5">
                  <ImageIcon className="w-4 h-4 text-[#5331C6]" /> Bride &amp; Groom Photo Gallery ({galleryPhotos.length})
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {galleryPhotos.map((src, idx) => (
                    <div key={`${src}-${idx}`} className="relative rounded-xl overflow-hidden border border-gray-200 aspect-[4/3] bg-gray-100">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={src} alt={`Wedding photo ${idx + 1}`} className="w-full h-full object-cover" />
                      {galleryPhotos.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setGalleryPhotos((p) => p.filter((_, i) => i !== idx))}
                          className="absolute top-1.5 right-1.5 p-1 rounded-full bg-black/70 text-white"
                          aria-label="Remove photo"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Paste additional photo URL (https://... or /photos/...)"
                    value={newPhotoUrl}
                    onChange={(e) => setNewPhotoUrl(e.target.value)}
                    className="flex-1 px-3.5 py-2 text-xs rounded-xl border border-gray-300"
                  />
                  <button type="button" onClick={addPhoto} className="px-4 py-2 rounded-xl border border-[#5331C6] text-[#5331C6] text-xs font-semibold">
                    + Add Photo
                  </button>
                </div>
              </div>

              <div className="flex justify-end">
                <button type="button" onClick={() => setStep(2)} className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#5331C6] text-white text-sm font-semibold hover:bg-[#4225a8]">
                  Next: Dream Goals &amp; Steps <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <div className="flex flex-wrap justify-between items-center gap-2">
                <p className="text-xs text-gray-600">
                  Enable the dream goals you want on your QR page and customize every single small step budget (in ₹ INR).
                </p>
                <button type="button" onClick={addCustomGoal} className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full border border-[#5331C6] text-[#5331C6] text-xs font-semibold">
                  <Plus className="w-3.5 h-3.5" /> Add Custom Goal
                </button>
              </div>

              <div className="space-y-4">
                {goals.map((g, gIdx) => {
                  const total = g.steps.reduce((s, st) => s + (Number(st.target_amount) || 0), 0);
                  return (
                    <div key={g.key} className={`rounded-2xl border p-5 space-y-4 ${g.enabled ? "border-[#5331C6]/40 bg-violet-50/30" : "border-gray-200 bg-gray-50 opacity-70"}`}>
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <label className="flex items-center gap-3 cursor-pointer flex-1">
                          <input
                            type="checkbox"
                            checked={g.enabled}
                            onChange={(e) =>
                              setGoals((prev) => prev.map((x, i) => (i === gIdx ? { ...x, enabled: e.target.checked } : x)))
                            }
                            className="w-4 h-4 accent-[#5331C6]"
                          />
                          <input
                            type="text"
                            value={g.title}
                            onChange={(e) =>
                              setGoals((prev) => prev.map((x, i) => (i === gIdx ? { ...x, title: e.target.value } : x)))
                            }
                            className="font-serif font-bold text-lg text-[#212121] bg-transparent border-b border-transparent focus:border-[#5331C6] focus:outline-none flex-1"
                          />
                        </label>
                        <div className="text-right">
                          <span className="text-[10px] font-mono uppercase text-gray-500 block">Fixed Goal Budget</span>
                          <strong className="font-mono text-base text-[#5331C6]">₹{total.toLocaleString("en-IN")}</strong>
                        </div>
                      </div>

                      {g.enabled && (
                        <div className="space-y-2 pl-2 sm:pl-7">
                          <div className="text-[11px] font-semibold text-gray-600 uppercase tracking-wider">Small Step-by-Step Breakdown</div>
                          {g.steps.map((s, sIdx) => (
                            <div key={sIdx} className="grid grid-cols-12 gap-2 items-center">
                              <input
                                type="text"
                                required
                                value={s.title}
                                onChange={(e) => updateGoalStep(gIdx, sIdx, "title", e.target.value)}
                                className="col-span-7 px-3 py-2 text-xs rounded-lg border border-gray-300 bg-white"
                              />
                              <input
                                type="number"
                                min={100}
                                required
                                value={s.target_amount}
                                onChange={(e) => updateGoalStep(gIdx, sIdx, "target_amount", Number(e.target.value))}
                                className="col-span-4 px-3 py-2 text-xs font-mono rounded-lg border border-gray-300 bg-white"
                              />
                              <button
                                type="button"
                                onClick={() => removeStepFromGoal(gIdx, sIdx)}
                                className="col-span-1 p-2 text-gray-400 hover:text-red-600"
                                aria-label="Remove step"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                          <button type="button" onClick={() => addStepToGoal(gIdx)} className="text-xs font-semibold text-[#5331C6] hover:underline pt-1">
                            + Add small step
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex justify-between">
                <button type="button" onClick={() => setStep(1)} className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full border border-gray-300 text-sm font-semibold text-gray-700">
                  <ArrowLeft className="w-4 h-4" /> Back
                </button>
                <button type="button" onClick={() => setStep(3)} className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#5331C6] text-white text-sm font-semibold hover:bg-[#4225a8]">
                  Next: Payment Details <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-start gap-2.5">
                <Wallet className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Guests who scan your wedding QR will see this UPI ID, live scannable UPI payment QR, and masked bank details so they can contribute instantly (demo test mode — no real charges).
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">UPI ID (GPay / PhonePe / Paytm) *</label>
                  <input required value={upiId} onChange={(e) => setUpiId(e.target.value)} placeholder="name@okicici" className="w-full px-3.5 py-2.5 text-sm font-mono rounded-xl border border-gray-300" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Account Holder Name *</label>
                  <input required value={holderName} onChange={(e) => setHolderName(e.target.value)} className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-gray-300" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Bank Name *</label>
                  <input required value={bankName} onChange={(e) => setBankName(e.target.value)} className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-gray-300" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">IFSC Code *</label>
                  <input required value={ifscCode} onChange={(e) => setIfscCode(e.target.value)} className="w-full px-3.5 py-2.5 text-sm font-mono rounded-xl border border-gray-300" />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Bank Account Number *</label>
                  <input required value={accountNumber} onChange={(e) => setAccountNumber(e.target.value)} className="w-full px-3.5 py-2.5 text-sm font-mono rounded-xl border border-gray-300" />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row justify-between gap-3 pt-2">
                <button type="button" onClick={() => setStep(2)} className="inline-flex items-center justify-center gap-1.5 px-5 py-3 rounded-full border border-gray-300 text-sm font-semibold text-gray-700">
                  <ArrowLeft className="w-4 h-4" /> Back
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-full bg-[#5331C6] text-white text-sm font-bold hover:bg-[#4225a8] shadow-lg disabled:opacity-50"
                >
                  <QrCode className="w-4 h-4" />
                  {loading ? "Saving Wedding & Generating QR..." : "Register Wedding & Generate QR Scanner"}
                </button>
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
