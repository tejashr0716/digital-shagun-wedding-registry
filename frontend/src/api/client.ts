const baseUrl = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/$/, "");
const tokenKey = "digital-shagun-token";

export function getAuthToken() {
  return typeof window === "undefined" ? null : localStorage.getItem(tokenKey);
}

export function setAuthToken(token: string) {
  localStorage.setItem(tokenKey, token);
}

async function request(path: string, method = "GET", body?: object) {
  const token = getAuthToken();
  const response = await fetch(`${baseUrl}/api/v1${path}`, {
    method,
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(typeof error?.detail === "string" ? error.detail : `Request failed (${response.status})`);
  }
  return response;
}

async function json(path: string, method?: string, body?: object) {
  return (await request(path, method, body)).json();
}

export type RsvpInput = {
  request_id: string;
  guest_name: string;
  attending: boolean;
  party_size: number;
};

export type RsvpSummary = {
  responses: number;
  accepted: number;
  declined: number;
  expected_guests: number;
};

export const api = {
  submitRsvp: async (slug: string, body: RsvpInput): Promise<{ request_id: string }> =>
    json(`/weddings/public/${encodeURIComponent(slug)}/rsvps`, "POST", body),
  getRsvpSummary: async (): Promise<RsvpSummary> => json("/weddings/me/rsvps/summary"),
  requestOTP: (phone_number: string) => json("/auth/otp/request", "POST", { phone_number }),
  verifyOTP: (phone_number: string, otp_code: string) =>
    json("/auth/otp/verify", "POST", { phone_number, otp_code }),
  getPublicWedding: (slug: string) => json(`/weddings/public/${encodeURIComponent(slug)}`),
  getLiveTicker: (slug: string) => json(`/weddings/${encodeURIComponent(slug)}/live-ticker`),
  getMyWedding: () => json("/weddings/me"),
  createOrUpdateWedding: (body: object) => json("/weddings/", "POST", body),
  updatePayoutKYC: (body: object) => json("/weddings/payout-kyc", "PUT", body),
  listMyGoals: () => json("/goals/my-goals"),
  createGoal: (body: object) => json("/goals/", "POST", body),
  deleteGoal: (id: string) => json(`/goals/${encodeURIComponent(id)}`, "DELETE"),
  getDashboardOverview: () => json("/analytics/overview"),
  getLedger: (status?: string) => json(status ? `/gifts/ledger?status_filter=${encodeURIComponent(status)}` : "/gifts/ledger"),
  initiateGift: (body: object) => json("/gifts/initiate", "POST", body),
  verifyGift: (body: object) => json("/gifts/verify", "POST", body),
  async downloadCSV() {
    const url = URL.createObjectURL(await (await request("/gifts/export/csv")).blob());
    const link = document.createElement("a");
    link.href = url;
    link.download = "wedding_guest_ledger.csv";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
};
