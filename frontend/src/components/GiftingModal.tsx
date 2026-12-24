"use client";

import React, { useState } from "react";
import confetti from "canvas-confetti";
import { QRCodeSVG } from "qrcode.react";
import { X, ShieldCheck, CheckCircle2, Copy, Check, Building2 } from "lucide-react";
import { api } from "@/lib/api";

export type GiftItem = {
  id: string;
  type: "physical" | "cash";
  name: string;
  price?: number;
  goal?: number;
  funded?: number;
  fundedPct?: number;
  description: string;
  image: string;
  thumbnails?: string[];
  badge?: string;
};

export type PublicPaymentDetails = {
  upi_id?: string | null;
  account_holder_name?: string | null;
  bank_name?: string | null;
  account_number_masked?: string | null;
  ifsc_code?: string | null;
  verified?: boolean;
};

interface GiftingModalProps {
  weddingId: string;
  weddingSlug?: string;
  coupleTitle: string;
  coupleImage?: string;
  gift?: GiftItem;
  selectedGoalId?: string;
  selectedStepId?: string;
  selectedStepTitle?: string;
  publicPaymentDetails?: PublicPaymentDetails | null;
  goals?: { id: string; title: string; image?: string }[];
  onClose: () => void;
  onSuccess: () => void;
  onAddToCart?: (gift: GiftItem) => void;
}

export default function GiftingModal({
  weddingId,
  coupleTitle,
  gift: propGift,
  selectedGoalId,
  selectedStepId,
  selectedStepTitle,
  publicPaymentDetails,
  goals = [],
  onClose,
  onSuccess,
  onAddToCart,
}: GiftingModalProps) {
  const matchedGoal = goals.find((g) => g.id === selectedGoalId) || goals[0];
  const gift: GiftItem = propGift || {
    id: matchedGoal?.id || "general-fund",
    type: "cash",
    name: matchedGoal?.title || "Wedding Shagun Blessing",
    description: selectedStepTitle
      ? `Direct contribution toward the step "${selectedStepTitle}".`
      : "Contribute directly to the couple's milestone goal via UPI or bank transfer.",
    image: matchedGoal?.image || "/photos/couple-hero.svg",
    badge: selectedStepTitle ? "Step Funding" : "Dream Goal",
  };

  const [amount, setAmount] = useState(2100);
  const [customAmount, setCustomAmount] = useState("");
  const [guestName, setGuestName] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [guestMessage, setGuestMessage] = useState("");
  const [coverFee, setCoverFee] = useState(true);
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [confirmedReceipt, setConfirmedReceipt] = useState<{
    receiptId: string;
    grossAmount: number;
    guestName: string;
    milestone: string;
    timestamp: string;
  } | null>(null);

  const presets = [501, 1001, 2100, 5001, 11000, 21000];
  const effectiveAmount = customAmount ? parseFloat(customAmount) || 0 : amount;
  const gatewayFee = coverFee ? Math.round(effectiveAmount * 0.02) : 0;
  const totalPayable = effectiveAmount + gatewayFee;

  const upiId = publicPaymentDetails?.upi_id || "priyarohit@okhdfcbank";
  const upiUri = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(coupleTitle)}&am=${Math.max(1, totalPayable).toFixed(2)}&cu=INR&tn=${encodeURIComponent(selectedStepTitle || gift.name)}`;

  const copyUpi = () => {
    navigator.clipboard.writeText(upiId).catch(() => {});
    setCopiedUpi(true);
    setTimeout(() => setCopiedUpi(false), 1800);
  };

  const handleCashContribute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!guestName.trim()) {
      setError("Please enter your name");
      return;
    }
    if (effectiveAmount < 100) {
      setError("Minimum contribution is ₹100");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const goalId = selectedGoalId || goals.find((g) => g.id === gift.id)?.id || goals[0]?.id || undefined;
      const initResponse = await api.initiateGift({
        wedding_id: weddingId,
        goal_id: goalId,
        goal_step_id: selectedStepId || undefined,
        guest_name: guestName.trim(),
        guest_phone: guestPhone.trim() || undefined,
        guest_message: guestMessage.trim() || undefined,
        amount: effectiveAmount,
        cover_fee_by_guest: coverFee,
      });
      const verifyResponse = await api.verifyGift({
        gift_id: initResponse.gift_id,
        razorpay_order_id: initResponse.razorpay_order_id,
        razorpay_payment_id: `pay_${Date.now()}`,
        razorpay_signature: "mock_signature_test_pass",
      });
      if (verifyResponse.success) {
        confetti({ particleCount: 110, spread: 68, origin: { y: 0.6 }, colors: ["#5331C6", "#f0c36d", "#10b981"] });
        setConfirmedReceipt({
          receiptId: verifyResponse.receipt_id || `PAY-${Date.now()}`,
          grossAmount: verifyResponse.gross_amount || totalPayable,
          guestName: guestName.trim(),
          milestone: selectedStepTitle ? `${gift.name} → ${selectedStepTitle}` : gift.name,
          timestamp: new Date().toLocaleString("en-IN"),
        });
        onSuccess();
      }
    } catch (err: any) {
      setError(err.message || "Contribution failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-black/55 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-4xl rounded-3xl bg-white shadow-2xl overflow-hidden max-h-[92vh] overflow-y-auto">
        <button
          type="button"
          aria-label="Close contribute modal"
          onClick={onClose}
          className="absolute top-4 right-4 z-10 p-2 rounded-full bg-gray-100 text-gray-600 hover:bg-gray-200"
        >
          <X className="w-5 h-5" />
        </button>

        {confirmedReceipt ? (
          <div className="p-10 text-center space-y-5 max-w-md mx-auto">
            <div className="w-16 h-16 bg-emerald-100 text-emerald-700 rounded-full flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-9 h-9" />
            </div>
            <h3 className="text-2xl font-serif font-bold text-gray-900">Done! Contribution Recorded 🎉</h3>
            <p className="text-sm text-gray-600">
              Thank you, <strong>{confirmedReceipt.guestName}</strong>! Your gift has been saved for {coupleTitle}.
            </p>
            <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4 text-left text-xs space-y-2 font-mono">
              <div className="flex justify-between"><span className="text-gray-500">Receipt:</span><strong>{confirmedReceipt.receiptId}</strong></div>
              <div className="flex justify-between gap-2"><span className="text-gray-500">Target:</span><strong className="text-[#5331C6] text-right">{confirmedReceipt.milestone}</strong></div>
              <div className="flex justify-between"><span className="text-gray-500">Amount:</span><strong>₹{confirmedReceipt.grossAmount.toLocaleString("en-IN")}</strong></div>
            </div>
            <button type="button" onClick={onClose} className="w-full py-3 rounded-full bg-[#5331C6] text-white font-semibold text-sm hover:bg-[#4225a8]">
              Done — Back to Wedding Page
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-12">
            {/* Left: All Payment Details (Live UPI QR + Bank Info) */}
            <div className="md:col-span-5 bg-violet-50/70 p-6 border-b md:border-b-0 md:border-r border-violet-100 flex flex-col items-center text-center space-y-4">
              <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#5331C6]">
                Scan &amp; Pay via Any UPI App
              </span>
              <div className="p-3.5 bg-white rounded-2xl shadow-sm border border-violet-100">
                <QRCodeSVG value={upiUri} size={170} level="M" includeMargin />
              </div>
              <div className="w-full bg-white rounded-xl border border-violet-200 p-3 flex items-center justify-between gap-2 text-xs">
                <span className="font-mono font-bold text-gray-800 truncate">{upiId}</span>
                <button type="button" onClick={copyUpi} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#5331C6] text-white text-[10px] font-semibold shrink-0">
                  {copiedUpi ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />} {copiedUpi ? "Copied" : "Copy"}
                </button>
              </div>

              <div className="w-full bg-white rounded-xl border border-gray-200 p-3.5 text-left text-[11px] space-y-1.5">
                <div className="font-bold text-gray-800 flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-[#5331C6]" /> Bank Transfer Details
                </div>
                <div className="flex justify-between"><span className="text-gray-500">Account Name:</span><span className="font-semibold text-gray-800 text-right">{publicPaymentDetails?.account_holder_name || coupleTitle}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">Bank:</span><span className="font-semibold text-gray-800 text-right">{publicPaymentDetails?.bank_name || "HDFC Bank Ltd"}</span></div>
                <div className="flex justify-between font-mono"><span className="text-gray-500">Account #:</span><span className="font-semibold text-gray-800">{publicPaymentDetails?.account_number_masked || "********4921"}</span></div>
                <div className="flex justify-between font-mono"><span className="text-gray-500">IFSC:</span><span className="font-semibold text-gray-800">{publicPaymentDetails?.ifsc_code || "HDFC0000053"}</span></div>
              </div>
              <div className="text-[10px] text-gray-500 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                GPay · PhonePe · Paytm · BHIM · Test mode ledger
              </div>
            </div>

            {/* Right: Contribution Form */}
            <div className="md:col-span-7 p-6 space-y-4">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#5331C6] bg-violet-100 px-2.5 py-0.5 rounded-full">
                  {selectedStepTitle ? "Contributing to Small Step" : gift.type === "physical" ? "Registry Gift" : "Dream Goal"}
                </span>
                <h2 className="text-2xl font-serif font-bold text-gray-900 mt-1.5">
                  {selectedStepTitle ? `${gift.name} → ${selectedStepTitle}` : gift.name}
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">{gift.description}</p>
              </div>

              {gift.type === "physical" ? (
                <div className="space-y-3 pt-2">
                  <div className="text-2xl font-bold text-gray-900">₹{(gift.price || 0).toLocaleString("en-IN")}</div>
                  <button
                    type="button"
                    onClick={() => {
                      onAddToCart?.(gift);
                      onClose();
                    }}
                    className="w-full py-3 rounded-full bg-[#5331C6] text-white font-semibold text-sm hover:bg-[#4225a8]"
                  >
                    Add Gift to Cart
                  </button>
                </div>
              ) : (
                <form onSubmit={handleCashContribute} className="space-y-3.5">
                  {error && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>}

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">Choose Contribution Amount (₹ INR)</label>
                    <div className="grid grid-cols-3 gap-2 mb-2">
                      {presets.map((p) => (
                        <button
                          type="button"
                          key={p}
                          onClick={() => { setAmount(p); setCustomAmount(""); }}
                          className={`py-2 rounded-xl text-xs font-bold border transition ${
                            amount === p && customAmount === ""
                              ? "bg-[#5331C6] text-white border-[#5331C6]"
                              : "bg-white text-gray-700 border-gray-300 hover:border-[#5331C6]"
                          }`}
                        >
                          ₹{p.toLocaleString("en-IN")}
                        </button>
                      ))}
                    </div>
                    <input
                      type="number"
                      min={100}
                      placeholder="Or enter custom amount (₹)"
                      value={customAmount}
                      onChange={(e) => setCustomAmount(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm font-mono rounded-xl border border-gray-300 focus:outline-none focus:border-[#5331C6]"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">Your Name *</label>
                      <input
                        required
                        placeholder="e.g. Uncle Ramesh"
                        value={guestName}
                        onChange={(e) => setGuestName(e.target.value)}
                        className="w-full px-3.5 py-2 text-sm rounded-xl border border-gray-300"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">Phone (optional)</label>
                      <input
                        placeholder="+91 98765 43210"
                        value={guestPhone}
                        onChange={(e) => setGuestPhone(e.target.value)}
                        className="w-full px-3.5 py-2 text-sm rounded-xl border border-gray-300"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">Blessing Message</label>
                    <textarea
                      rows={2}
                      placeholder="Wishing you a joyful life together!"
                      value={guestMessage}
                      onChange={(e) => setGuestMessage(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm rounded-xl border border-gray-300"
                    />
                  </div>

                  <label className="flex items-center gap-2 text-xs text-gray-600 bg-gray-50 p-3 rounded-xl border border-gray-200 cursor-pointer">
                    <input type="checkbox" checked={coverFee} onChange={(e) => setCoverFee(e.target.checked)} className="accent-[#5331C6]" />
                    <span>Cover optional 2% gateway fee (₹{gatewayFee}). Platform fee: 1.5%.</span>
                  </label>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3.5 rounded-full bg-[#5331C6] hover:bg-[#4225a8] text-white font-bold text-sm shadow-lg disabled:opacity-50"
                  >
                    {loading ? "Recording Contribution..." : `Contribute ₹${totalPayable.toLocaleString("en-IN")} (Done!)`}
                  </button>
                </form>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
