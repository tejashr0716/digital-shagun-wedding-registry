const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

const TOKEN_KEY = "dwg_auth_token";

export function getAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function setAuthToken(token: string): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(TOKEN_KEY, token);
}

export function clearAuthToken(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(TOKEN_KEY);
}

async function apiFetch<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token && !headers.Authorization) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (typeof body?.detail === "string") {
        detail = body.detail;
      } else if (Array.isArray(body?.detail)) {
        detail = body.detail.map((d: any) => d.msg || String(d)).join("; ");
      } else if (body?.message) {
        detail = body.message;
      }
    } catch {
      // ignore non-JSON error body
    }
    const err = new Error(detail) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }

  if (res.status === 204) return null as T;
  return res.json() as Promise<T>;
}

async function downloadAuthenticatedCsv(path: string, filename: string): Promise<void> {
  const token = getAuthToken();
  const res = await fetch(`${API_BASE}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    throw new Error(`CSV export failed (${res.status})`);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export const api = {
  baseUrl: API_BASE,

  requestOTP: (phoneNumber: string) =>
    apiFetch("/api/v1/auth/otp/request", {
      method: "POST",
      body: JSON.stringify({ phone_number: phoneNumber }),
    }),

  verifyOTP: (phoneNumber: string, otpCode: string) =>
    apiFetch("/api/v1/auth/otp/verify", {
      method: "POST",
      body: JSON.stringify({ phone_number: phoneNumber, otp_code: otpCode }),
    }),

  createOrUpdateWedding: (payload: {
    bride_name: string;
    groom_name: string;
    event_date: string;
    venue?: string;
    story?: string;
    cover_image_url?: string;
    gallery_photos?: string[];
    live_stream_url?: string;
    slug?: string;
  }) =>
    apiFetch("/api/v1/weddings/", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getMyWedding: () => apiFetch("/api/v1/weddings/me"),

  updatePayoutKYC: (payload: {
    account_number: string;
    ifsc_code: string;
    account_holder_name: string;
    bank_name?: string;
    upi_id?: string;
  }) =>
    apiFetch("/api/v1/weddings/payout-kyc", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  getPublicWedding: (slug: string) => apiFetch(`/api/v1/weddings/public/${encodeURIComponent(slug)}`),

  getLiveTicker: (slug: string) => apiFetch(`/api/v1/weddings/${encodeURIComponent(slug)}/live-ticker`),

  getGoalTemplates: () => apiFetch("/api/v1/goals/templates"),

  listMyGoals: () => apiFetch("/api/v1/goals/my-goals"),

  createGoal: (payload: {
    title: string;
    category: string;
    target_amount: number;
    cover_image_url?: string;
    show_target_amount?: boolean;
    is_active?: boolean;
    steps?: { title: string; target_amount: number; sort_order?: number }[];
  }) =>
    apiFetch("/api/v1/goals/", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  addGoalStep: (goalId: string, payload: { title: string; target_amount: number; sort_order?: number }) =>
    apiFetch(`/api/v1/goals/${encodeURIComponent(goalId)}/steps`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  deleteGoalStep: (goalId: string, stepId: string) =>
    apiFetch(`/api/v1/goals/${encodeURIComponent(goalId)}/steps/${encodeURIComponent(stepId)}`, {
      method: "DELETE",
    }),

  deleteGoal: (id: string) =>
    apiFetch(`/api/v1/goals/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),

  initiateGift: (payload: {
    wedding_id: string;
    goal_id?: string;
    goal_step_id?: string;
    guest_name: string;
    guest_phone?: string;
    guest_message?: string;
    amount: number;
    cover_fee_by_guest?: boolean;
  }) =>
    apiFetch("/api/v1/gifts/initiate", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  verifyGift: (payload: {
    gift_id: string;
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
  }) =>
    apiFetch("/api/v1/gifts/verify", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getDashboardOverview: () => apiFetch("/api/v1/analytics/overview"),

  getLedger: (statusFilter?: string) => {
    const query = statusFilter ? `?status_filter=${encodeURIComponent(statusFilter)}` : "";
    return apiFetch(`/api/v1/gifts/ledger${query}`);
  },

  getCSVExportUrl: () => `${API_BASE}/api/v1/gifts/export/csv`,

  downloadLedgerCsv: () => downloadAuthenticatedCsv("/api/v1/gifts/export/csv", "wedding-gifts-ledger.csv"),

  submitRSVP: (
    slug: string,
    payload: {
      request_id: string;
      guest_name: string;
      guest_email: string;
      attending: boolean;
      party_size: number;
      meal_preference: string;
      message?: string;
    }
  ) =>
    apiFetch(`/api/v1/rsvps/${encodeURIComponent(slug)}`, {
      method: "POST",
      headers: { "X-Request-Id": payload.request_id },
      body: JSON.stringify(payload),
    }),

  listRSVPs: (params?: { attending?: "yes" | "no"; search?: string }) => {
    const sp = new URLSearchParams();
    if (params?.attending) sp.set("attending", params.attending);
    if (params?.search) sp.set("search", params.search);
    const qs = sp.toString() ? `?${sp.toString()}` : "";
    return apiFetch(`/api/v1/rsvps/manage${qs}`);
  },

  downloadRSVPsCsv: () => downloadAuthenticatedCsv("/api/v1/rsvps/export/csv", "wedding-rsvps.csv"),
};
