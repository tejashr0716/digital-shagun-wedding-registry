"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Download, Users, CheckCircle2, XCircle, Utensils, Search } from "lucide-react";
import { api, getAuthToken } from "@/lib/api";

export default function RSVPDashboardPage() {
  const router = useRouter();
  const [data, setData] = useState<any>(null);
  const [filter, setFilter] = useState<"all" | "yes" | "no">("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [exportError, setExportError] = useState("");

  const loadRSVPs = useCallback(async (attendingFilter: "all" | "yes" | "no", query: string) => {
    try {
      setError("");
      const res = await api.listRSVPs({
        attending: attendingFilter === "all" ? undefined : attendingFilter,
        search: query.trim() || undefined,
      });
      setData(res);
    } catch (err: any) {
      setError(err.message || "Failed to load guest RSVPs");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!getAuthToken()) {
      router.push("/auth");
      return;
    }
    loadRSVPs(filter, search);
  }, [router, filter, search, loadRSVPs]);

  const handleExportCsv = async () => {
    setExportError("");
    try {
      await api.downloadRSVPsCsv();
    } catch (err: any) {
      setExportError(err.message || "Failed to export RSVP CSV");
    }
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center text-sm text-gray-500">
        Loading guest RSVP dashboard...
      </div>
    );
  }

  const summary = data?.summary || {
    total_responses: 0,
    attending_count: 0,
    declined_count: 0,
    expected_headcount: 0,
    meals: {},
  };
  const rsvps: any[] = data?.rsvps || [];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8 bg-[#FAF9F6] min-h-screen text-[#1A1A1A]">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="space-y-1">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5331C6] hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Organizer Dashboard
          </Link>
          <h1 className="text-3xl font-serif font-bold text-[#1A1A1A]">Guest RSVP Dashboard</h1>
          <p className="text-xs sm:text-sm text-[#757575]">
            PostgreSQL-backed guest attendance list with request-ID deduplication across simultaneous retries.
          </p>
        </div>

        <button
          onClick={handleExportCsv}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#1A1A1A] text-white text-xs font-semibold hover:bg-black transition-colors"
        >
          <Download className="w-4 h-4" /> Export RSVPs CSV
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">{error}</div>
      )}
      {exportError && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">{exportError}</div>
      )}

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-[#ECEAE5] space-y-1">
          <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#757575]">
            Total Responses
          </span>
          <div className="flex items-center justify-between">
            <span className="text-3xl font-serif font-bold">{summary.total_responses}</span>
            <Users className="w-5 h-5 text-[#5331C6]" />
          </div>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-[#ECEAE5] space-y-1">
          <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#284B43]">
            Attending
          </span>
          <div className="flex items-center justify-between">
            <span className="text-3xl font-serif font-bold text-[#284B43]">{summary.attending_count}</span>
            <CheckCircle2 className="w-5 h-5 text-[#284B43]" />
          </div>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-[#ECEAE5] space-y-1">
          <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-rose-700">
            Declined
          </span>
          <div className="flex items-center justify-between">
            <span className="text-3xl font-serif font-bold text-rose-700">{summary.declined_count}</span>
            <XCircle className="w-5 h-5 text-rose-700" />
          </div>
        </div>
        <div className="bg-[#EEF4F2] p-5 rounded-2xl border border-[#D5E4E0] space-y-1">
          <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#284B43]">
            Expected Headcount
          </span>
          <div className="flex items-center justify-between">
            <span className="text-3xl font-serif font-bold text-[#284B43]">{summary.expected_headcount}</span>
            <Utensils className="w-5 h-5 text-[#284B43]" />
          </div>
        </div>
      </div>

      {/* Meal breakdown */}
      <div className="bg-white p-5 rounded-2xl border border-[#ECEAE5] flex flex-wrap items-center gap-3">
        <span className="text-xs font-mono font-bold uppercase tracking-wider text-[#757575]">
          Meal Counts (Guests):
        </span>
        {Object.keys(summary.meals).length === 0 ? (
          <span className="text-xs text-[#757575]">No attending meals yet.</span>
        ) : (
          Object.entries(summary.meals).map(([meal, count]) => (
            <span
              key={meal}
              className="px-3 py-1 rounded-full bg-stone-100 border border-[#ECEAE5] text-xs font-semibold"
            >
              {meal}: {String(count)}
            </span>
          ))
        )}
      </div>

      {/* Filter & Search bar */}
      <div className="bg-white rounded-2xl border border-[#ECEAE5] overflow-hidden">
        <div className="p-5 border-b border-[#ECEAE5] flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-4">
          <div className="flex gap-2">
            {(["all", "yes", "no"] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                  filter === f
                    ? "bg-[#5331C6] text-white"
                    : "bg-stone-100 text-[#444444] hover:bg-stone-200"
                }`}
              >
                {f === "all" ? "All Responses" : f === "yes" ? "Attending" : "Declined"}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-[#757575] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search name, email, request ID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 pr-4 py-2 text-xs rounded-full border border-[#D1CFCA] w-full sm:w-72 focus:outline-none focus:border-[#5331C6]"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FAF9F6] border-b border-[#ECEAE5] text-[#757575] uppercase tracking-wider font-mono text-[10px]">
              <tr>
                <th className="py-3 px-5">Guest</th>
                <th className="py-3 px-5">Status</th>
                <th className="py-3 px-5">Party</th>
                <th className="py-3 px-5">Meal</th>
                <th className="py-3 px-5">Message</th>
                <th className="py-3 px-5">Request ID</th>
                <th className="py-3 px-5">Submitted</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ECEAE5]">
              {rsvps.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-[#757575]">
                    No guest RSVPs match the current filter.
                  </td>
                </tr>
              ) : (
                rsvps.map((r) => (
                  <tr key={r.id} className="hover:bg-stone-50/50">
                    <td className="py-3.5 px-5 font-semibold">
                      {r.guest_name}
                      <span className="block text-[11px] font-normal text-[#757575]">{r.guest_email}</span>
                    </td>
                    <td className="py-3.5 px-5">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase ${
                          r.attending
                            ? "bg-[#EEF4F2] text-[#284B43] border border-[#D5E4E0]"
                            : "bg-rose-50 text-rose-700 border border-rose-200"
                        }`}
                      >
                        {r.attending ? "Attending" : "Declined"}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 font-mono">{r.party_size}</td>
                    <td className="py-3.5 px-5">{r.meal_preference}</td>
                    <td className="py-3.5 px-5 max-w-xs truncate text-[#595959] italic font-serif">
                      {r.message || "—"}
                    </td>
                    <td className="py-3.5 px-5 font-mono text-[10px] text-[#595959]">{r.request_id}</td>
                    <td className="py-3.5 px-5 text-[#757575] whitespace-nowrap">
                      {new Date(r.created_at).toLocaleString("en-IN")}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
