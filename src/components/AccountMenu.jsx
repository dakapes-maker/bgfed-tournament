import { useState } from "react";
import { LogOut } from "lucide-react";
import { AccessRequest } from "./AccessRequest.jsx";

/** Signed-in user in the top bar: email and «Αποσύνδεση». */
export function AccountMenu({ email, onSignOut }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
      <span className="account-email" style={{ fontSize: 12, color: "var(--muted)", maxWidth: 200, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={email}>
        {email}
      </span>
      <button className="btn-ghost account-signout" onClick={onSignOut} title="Αποσύνδεση" aria-label="Αποσύνδεση">
        <LogOut size={14} /> <span className="account-signout-label">Αποσύνδεση</span>
      </button>
    </span>
  );
}

/** Notice under the top bar for a signed-in user who is not (yet) an
 * administrator: email not verified, no rights (with the access request,
 * build 2026-12-07.02 — components/AccessRequest.jsx), a disabled
 * administrator account, or rights that could not be checked. */
export function AccountNotice({ state, uid, email, registry, clubs, loadMyRequest, submitRequest, onResend, onRefresh }) {
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  if (state === "unverified") {
    return (
      <div className="notice" style={{ margin: "12px 24px", flexWrap: "wrap", gap: 8 }}>
        <span style={{ flex: 1, minWidth: 220 }}>Επιβεβαίωσε το email σου από τον σύνδεσμο που σου στείλαμε.{sent ? " Στάλθηκε ξανά." : ""}</span>
        <button className="btn-secondary" disabled={busy} onClick={async () => { setBusy(true); try { await onResend(); setSent(true); } finally { setBusy(false); } }}>
          Αποστολή ξανά
        </button>
        <button className="btn-primary" disabled={busy} onClick={async () => { setBusy(true); try { await onRefresh(); } finally { setBusy(false); } }}>
          Το επιβεβαίωσα
        </button>
      </div>
    );
  }
  if (state === "none") {
    // Build 2026-12-07.02: the user asks for access from here (the uid stays,
    // small and grey, as a fallback).
    return <AccessRequest uid={uid} email={email} registry={registry} clubs={clubs} loadMine={loadMyRequest} submit={submitRequest} />;
  }
  if (state === "disabled") {
    return (
      <div className="notice" style={{ margin: "12px 24px", flexWrap: "wrap", gap: 8 }}>
        <span style={{ flex: 1, minWidth: 220 }}>Ο λογαριασμός διαχειριστή σας έχει απενεργοποιηθεί. Επικοινωνήστε με τον διαχειριστή της εφαρμογής.</span>
      </div>
    );
  }
  if (state === "error") {
    return (
      <div className="notice" style={{ margin: "12px 24px", flexWrap: "wrap", gap: 8 }}>
        <span style={{ flex: 1, minWidth: 220 }}>Δεν ήταν δυνατός ο έλεγχος των δικαιωμάτων σας. Ελέγξτε τη σύνδεση και ανανεώστε τη σελίδα.</span>
      </div>
    );
  }
  return null;
}
