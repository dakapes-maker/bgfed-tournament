// Αιτήματα πρόσβασης διαχειριστή (build 2026-12-07.02, σχέδιο
// docs/plan-admin-requests-2026-12-07.md). Καθαρή λογική: χωρισμός σε
// εκκρεμή / παλαιότερα, σειρά, όρια. Καμία πρόσβαση στη βάση εδώ (αυτή γίνεται
// στο firebase.js: loadMyAdminRequestStrict, submitAdminRequest,
// listAdminRequestsStrict, decideAdminRequest).

export const REQUEST_NOTE_MAX = 300;
export const OLDER_REQUESTS_SHOWN = 20;

export const REQUEST_STATUS_LABELS = {
  pending: "Σε αναμονή",
  approved: "Εγκρίθηκε",
  rejected: "Απορρίφθηκε",
};

/** Pending requests, oldest first (first come, first served). */
export function pendingRequests(requests) {
  return (requests || [])
    .filter((r) => r.status === "pending")
    .sort((a, b) => String(a.createdAt || "").localeCompare(String(b.createdAt || "")));
}

/** Decided requests (approved/rejected), newest decision first, at most `limit`. */
export function olderRequests(requests, limit = OLDER_REQUESTS_SHOWN) {
  return (requests || [])
    .filter((r) => r.status === "approved" || r.status === "rejected")
    .sort((a, b) => String(b.decidedAt || b.createdAt || "").localeCompare(String(a.decidedAt || a.createdAt || "")))
    .slice(0, limit);
}

export function pendingCount(requests) {
  return pendingRequests(requests).length;
}

/** Players a requester may say they are: named, not guests, by name. */
export function requestablePlayers(registry) {
  return Object.entries(registry?.players || {})
    .filter(([, p]) => p && p.name && !p.guest)
    .map(([key, p]) => ({ key, name: p.name }));
}

/** Initial club of the form: the previous request's club if still offered,
 * else the chosen player's club if offered, else none. */
export function defaultRequestClub({ previousClubId, person, clubOptions }) {
  const ok = (id) => id && (clubOptions || []).some((c) => c.id === id);
  if (ok(previousClubId)) return previousClubId;
  if (ok(person?.clubId)) return person.clubId;
  return "";
}

/** Date and time for the requester's messages (Greek). */
export function formatRequestDate(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d)) return "";
  return d.toLocaleString("el-GR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}
