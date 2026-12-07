// Διαχειριστές μέσα στην εφαρμογή (build 2026-12-07.01, σχέδιο
// docs/plan-admins-2026-12-07.md). Καθαρή λογική της καρτέλας «Διαχειριστές»:
// ρόλοι, σειρά πίνακα, ταίριασμα παίκτη ↔ λογαριασμού σύνδεσης (accounts/{uid})
// και τα έγγραφα users/{uid} που γράφει ο υπερ-διαχειριστής. Καμία πρόσβαση
// στη βάση εδώ (αυτή γίνεται στο firebase.js).

export const ROLE_LABELS = {
  admin: "Υπερ-διαχειριστής",
  clubAdmin: "Διαχειριστής συλλόγου",
  disabled: "Απενεργοποιημένος",
};

export const RECENT_ACCOUNT_DAYS = 30;

export function normEmail(e) {
  return String(e || "").trim().toLowerCase();
}

/** clubIds of a users/{uid} document: an array, or a single string typed in
 * the console; spaces ignored (same reading as at sign-in). */
export function clubIdsOf(u) {
  const raw = Array.isArray(u?.clubIds) ? u.clubIds : typeof u?.clubIds === "string" ? [u.clubIds] : [];
  return raw.map((x) => String(x).trim()).filter(Boolean);
}

const ROLE_ORDER = { admin: 0, clubAdmin: 1, disabled: 2 };

/** Display name of a users/{uid} row: the registry name through personId,
 * else the email. */
export function adminDisplayName(u, registry) {
  const p = u?.personId ? registry?.players?.[u.personId] : null;
  return (p && p.name) || u?.email || u?.uid || "";
}

/** Super administrators, then active club administrators, then disabled;
 * alphabetical by name (or email) inside each group. Other roles last. */
export function sortAdminUsers(users, registry) {
  return [...(users || [])].sort((a, b) => {
    const ra = ROLE_ORDER[a.role] ?? 3;
    const rb = ROLE_ORDER[b.role] ?? 3;
    return ra - rb || adminDisplayName(a, registry).localeCompare(adminDisplayName(b, registry), "el");
  });
}

/** Clubs a club administrator may be given: every club that is not only an
 * organiser of competitions, by name. */
export function assignableClubs(clubs) {
  return [...(clubs || [])].filter((c) => !c.organiserOnly).sort((a, b) => String(a.name).localeCompare(String(b.name), "el"));
}

/** Finds the sign-in account(s) of a player by email.
 * → { status: "found", matches } (one or more verified accounts with that
 *   email), or { status: "noEmail" | "unverified" | "notSignedIn", matches: [] }. */
export function matchAccountsForEmail(email, accounts) {
  const e = normEmail(email);
  if (!e) return { status: "noEmail", matches: [] };
  const same = (accounts || []).filter((a) => normEmail(a.email) === e);
  const verified = same.filter((a) => a.emailVerified === true).sort((a, b) => String(b.lastSignInAt || "").localeCompare(String(a.lastSignInAt || "")));
  if (verified.length) return { status: "found", matches: verified };
  if (same.length) return { status: "unverified", matches: [] };
  return { status: "notSignedIn", matches: [] };
}

/** Verified accounts that signed in within the last `days` days and are not
 * already in users, newest first. */
export function recentAccounts(accounts, users, now = new Date(), days = RECENT_ACCOUNT_DAYS) {
  const taken = new Set((users || []).map((u) => u.uid));
  const since = now.getTime() - days * 24 * 60 * 60 * 1000;
  return (accounts || [])
    .filter((a) => a.emailVerified === true && !taken.has(a.uid) && a.lastSignInAt && new Date(a.lastSignInAt).getTime() >= since)
    .sort((a, b) => String(b.lastSignInAt).localeCompare(String(a.lastSignInAt)));
}

/** New club administrator document. */
export function newClubAdminDoc({ email, clubIds, personId, by, at = new Date().toISOString() }) {
  const d = { email: String(email || ""), role: "clubAdmin", clubIds: [...clubIds], createdAt: at, createdBy: by || "", updatedAt: at, updatedBy: by || "" };
  if (personId) d.personId = personId;
  return d;
}

const USER_FIELDS = ["email", "role", "clubIds", "personId", "createdAt", "createdBy", "updatedAt", "updatedBy"];

/** The whole users/{uid} document after a change, built from a strict read
 * made just before (`current`). Keeps every allowed field, normalises clubIds
 * to an array (the rules require a list), applies `changes`, stamps
 * updatedAt/updatedBy. Refuses (null) a missing document or one with role
 * "admin" — super administrators change only in the console. */
export function updatedAdminDoc(current, changes, by, at = new Date().toISOString()) {
  if (!current || current.role === "admin") return null;
  const d = {};
  for (const k of USER_FIELDS) if (current[k] !== undefined) d[k] = current[k];
  d.clubIds = clubIdsOf(current);
  Object.assign(d, changes, { updatedAt: at, updatedBy: by || "" });
  if (!d.email) d.email = "";
  return d;
}

/** Short uid for the table: first 6 … last 4. */
export function shortUid(uid) {
  const s = String(uid || "");
  return s.length > 12 ? `${s.slice(0, 6)}…${s.slice(-4)}` : s;
}
