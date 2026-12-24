"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import { ArrowLeft, Download, Copy, Check, Printer, ExternalLink, MessageSquare } from "lucide-react";
import { api } from "@/lib/api";

export default function QRKitPage() {
  const [wedding, setWedding] = useState<any>(null);
  const [copied, setCopied] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState(false);
  const [origin, setOrigin] = useState("http://localhost:3000");

  useEffect(() => {
    setOrigin(window.location.origin);
    api.getMyWedding()
      .then((w) => setWedding(w))
      .catch(() => {});
  }, []);

  const slug = wedding?.slug || "priya-and-rohit";
  const bride = wedding?.bride_name || "Priya Sharma";
  const groom = wedding?.groom_name || "Rohit Verma";
  const upiId = wedding?.payout_bank_account?.upi_id || "priyarohit@okhdfcbank";
  const fullUrl = `${origin}/w/${slug}`;

  const whatsappMessage = `Namaste! Scan our wedding QR or open ${fullUrl} to view our wedding photos, live stream, dream goals (House, Honeymoon, New Car), and contribute your blessings.`;

  const copyUrl = () => {
    navigator.clipboard.writeText(fullUrl).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const copyWhatsApp = () => {
    navigator.clipboard.writeText(whatsappMessage).catch(() => {});
    setCopiedMsg(true);
    setTimeout(() => setCopiedMsg(false), 2000);
  };

  const downloadQR = () => {
    const svg = document.getElementById("qr-code-svg");
    if (!svg) return;
    const svgData = new XMLSerializer().serializeToString(svg);
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    const img = new Image();
    img.onload = () => {
      canvas.width = img.width + 80;
      canvas.height = img.height + 80;
      if (ctx) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 40, 40);
        const a = document.createElement("a");
        a.download = `wedding_qr_${slug}.png`;
        a.href = canvas.toDataURL("image/png");
        a.click();
      }
    };
    img.src = "data:image/svg+xml;base64," + btoa(svgData);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
        <div>
          <Link href="/dashboard" className="inline-flex items-center gap-1 text-xs font-semibold text-gray-500 hover:text-[#5331C6] mb-2">
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Dashboard
          </Link>
          <span className="text-xs uppercase tracking-widest font-bold text-[#5331C6] block">
            Auto-Generated Wedding Scanner
          </span>
          <h1 className="text-3xl font-serif font-bold text-gray-900">
            Your Wedding QR Code Is Ready
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Print this scanner at your wedding venue. When guests scan it, they open your photos, live broadcast, dream goals (with small step budgets), and payment details.
          </p>
        </div>
        <Link
          href={`/w/${slug}`}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#5331C6] text-white text-xs font-bold hover:bg-[#4225a8] shadow-md shrink-0"
        >
          <ExternalLink className="w-4 h-4" /> Simulate Guest Scan (Open Page)
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
        <div className="bg-gradient-to-b from-violet-50 via-white to-amber-50/40 p-8 rounded-3xl border border-violet-200 shadow-xl flex flex-col items-center text-center space-y-5">
          <div className="space-y-1">
            <span className="text-[10px] tracking-widest uppercase font-bold text-[#5331C6]">
              Reception Table Stand / Invitation Card
            </span>
            <h2 className="text-3xl font-serif font-bold text-gray-900">
              {bride} &amp; {groom}
            </h2>
            <p className="text-xs text-gray-500 italic">
              Scan to view our photos, watch live, and contribute to our dream goals
            </p>
          </div>

          <div className="p-5 bg-white rounded-2xl shadow-inner border border-gray-100">
            <QRCodeSVG id="qr-code-svg" value={fullUrl} size={220} level="H" includeMargin />
          </div>

          <div className="text-xs font-mono text-gray-700 bg-white px-4 py-2 rounded-full border border-gray-200 break-all">
            {fullUrl}
          </div>
          <div className="text-xs text-emerald-700 font-mono font-semibold">
            UPI ID: {upiId}
          </div>

          <div className="flex flex-wrap justify-center gap-2.5 w-full pt-2">
            <button type="button" onClick={downloadQR} className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#1A1A1A] text-white text-xs font-semibold hover:bg-black">
              <Download className="w-4 h-4" /> Download PNG
            </button>
            <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-gray-300 bg-white text-gray-800 text-xs font-semibold hover:bg-gray-50">
              <Printer className="w-4 h-4" /> Print Card
            </button>
          </div>
        </div>

        <div className="space-y-5">
          <div className="bg-white rounded-3xl border border-gray-200 p-6 space-y-4 shadow-sm">
            <h3 className="font-serif font-bold text-xl text-gray-900">What Happens When a Guest Scans?</h3>
            <ol className="space-y-2.5 text-sm text-gray-600 list-decimal list-inside">
              <li>Redirects directly to <strong>/w/{slug}</strong>.</li>
              <li>Displays <strong>bride &amp; groom photo gallery</strong> and venue story.</li>
              <li>Shows the <strong>live wedding broadcast</strong> and real-time blessing ticker.</li>
              <li>Lists every dream goal (<strong>House, Honeymoon, New Car</strong>) broken into small step budgets.</li>
              <li>Displays <strong>UPI QR, UPI ID, and Bank Details</strong> so guests contribute and finish in seconds.</li>
            </ol>
          </div>

          <div className="bg-white rounded-3xl border border-gray-200 p-6 space-y-3 shadow-sm">
            <h3 className="font-bold text-sm text-gray-900">Share Link &amp; WhatsApp Invite</h3>
            <div className="flex gap-2">
              <input readOnly value={fullUrl} className="flex-1 px-3 py-2 text-xs font-mono rounded-xl border border-gray-300 bg-gray-50" />
              <button type="button" onClick={copyUrl} className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-[#5331C6] text-white text-xs font-semibold">
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />} {copied ? "Copied" : "Copy"}
              </button>
            </div>
            <div className="p-3 rounded-xl bg-gray-50 border border-gray-200 text-xs text-gray-700">{whatsappMessage}</div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={copyWhatsApp} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-gray-300 text-xs font-semibold text-gray-800">
                <Copy className="w-3.5 h-3.5" /> {copiedMsg ? "Message Copied" : "Copy Message"}
              </button>
              <a
                href={`https://api.whatsapp.com/send?text=${encodeURIComponent(whatsappMessage)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
              >
                <MessageSquare className="w-3.5 h-3.5" /> Share on WhatsApp
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
