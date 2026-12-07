import { useCallback, useEffect, useMemo, useState } from "react";
import { Copy, Check, X } from "lucide-react";
import { PlayerSearch } from "./PlayerSearch.jsx";
import { assignableClubs } from "../lib/adminUsers.js";
import { REQUEST_NOTE_MAX, defaultRequestClub, formatRequestDate, requestablePlayers } from "../lib/adminRequests.js";

/**
 * Αίτημα πρόσβασης διαχειριστή (build 2026-12-07.02, σχέδιο
 * docs/plan-admin-requests-2026-12-07.md). Εμφανίζεται από το AccountNotice
 * στον συνδεδεμένο χρήστη με επιβεβαιωμένο email χωρίς δικαιώματα.
 * Διαβάζει αυστηρά το δικό του adminRequests/{uid}: σε αποτυχία καμία φόρμα.
 * Χωρίς αίτημα → «Αίτημα πρόσβασης»· pending → αναμονή· rejected → «Νέο
 * αίτημα»· approved → «ανανεώστε τη σελίδα». Μόνο ελληνικά (οθόνη λογαριασμού).
 *
 * Props: uid, email (του token), registry (δημόσιο μητρώο), clubs
 * (sys-state.clubs), loadMine(uid) (αυστηρή), submit(uid, { clubId, personId,
 * note }, email) → true/false.
 */
export function AccessRequest({ uid, email, registry, clubs, loadMine, submit }) {
  const [mine, setMine] = useState({ status: "loading", request: null });
  const [form, setForm] = useState(null); // { personKey, clubId, note }
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    try {
      const request = await loadMine(uid);
      setMine({ status: "ready", request });
    } catch {
      setMine({ status: "error", request: null });
    }
  }, [loadMine, uid]);

  useEffect(() => { load(); }, [load]);

  const clubOptions = useMemo(() => assignableClubs(clubs), [clubs]);
  const players = useMemo(() => requestablePlayers(registry), [registry]);
  const clubName = (id) => (clubs || []).find((c) => c.id === id)?.name || id;

  function openForm(prev) {
    const personKey = prev?.personId && registry?.players?.[prev.personId] ? prev.personId : null;
    setFailed(false);
    setForm({
      personKey,
      clubId: defaultRequestClub({ previousClubId: prev?.clubId, person: personKey ? registry.players[personKey] : null, clubOptions }),
      note: prev?.note || "",
    });
  }

  async function send() {
    if (busy || !form || !form.clubId) return;
    setBusy(true);
    setFailed(false);
    try {
      const ok = await submit(uid, { clubId: form.clubId, personId: form.personKey, note: form.note.trim() }, email);
      if (ok) {
        setForm(null);
        await load();
      } else {
        setFailed(true);
      }
    } finally {
      setBusy(false);
    }
  }

  const uidLine = (
    <div className="cal-note" style={{ flexBasis: "100%", marginTop: 6, fontSize: 12 }}>
      Αναγνωριστικό λογαριασμού: <code style={{ userSelect: "all" }} data-testid="account-uid">{uid}</code>
      <button
        className="btn-ghost"
        style={{ padding: "0 4px", fontSize: 12 }}
        title="Αντιγραφή"
        onClick={() => {
          try {
            navigator.clipboard.writeText(uid).then(() => setCopied(true), () => {});
          } catch {
            /* copying is a convenience; the id stays selectable */
          }
        }}
      >
        {copied ? <Check size={12} /> : <Copy size={12} />}
      </button>
    </div>
  );

  let body;
  if (mine.status === "loading") {
    body = <span style={{ flex: 1, minWidth: 220 }}>Δεν έχετε δικαιώματα διαχειριστή.</span>;
  } else if (mine.status === "error") {
    body = <span style={{ flex: 1, minWidth: 220 }}>Δεν έχετε δικαιώματα διαχειριστή. Δεν ήταν δυνατή η ανάγνωση του αιτήματός σας· ανανεώστε τη σελίδα.</span>;
  } else if (form) {
    const person = form.personKey ? registry?.players?.[form.personKey] : null;
    body = (
      <div style={{ flex: 1, minWidth: 260, maxWidth: 560, display: "grid", gap: 10 }}>
        <strong>Αίτημα πρόσβασης διαχειριστή συλλόγου</strong>
        <div>
          <div className="control-sub" style={{ marginBottom: 4 }}>Ποιος είσαι; (προαιρετικό — αναζήτηση στο μητρώο παικτών)</div>
          {person ? (
            <span style={{ fontSize: 14 }}>
              <strong>{person.name}</strong>
              {person.clubId && <span className="cal-note"> · {clubName(person.clubId)}</span>}
              <button className="btn-ghost" style={{ padding: "0 6px" }} title="Αφαίρεση" aria-label="Αφαίρεση" onClick={() => setForm({ ...form, personKey: null })}><X size={14} /></button>
            </span>
          ) : (
            <PlayerSearch
              players={players}
              onOpen={(key) => {
                const p = registry?.players?.[key];
                setForm((f) => ({ ...f, personKey: key, clubId: f.clubId || defaultRequestClub({ person: p, clubOptions }) }));
              }}
            />
          )}
        </div>
        <label style={{ display: "grid", gap: 4 }}>
          <span className="control-sub">Σύλλογος</span>
          <select value={form.clubId} onChange={(e) => setForm({ ...form, clubId: e.target.value })}>
            <option value="">— Διάλεξε σύλλογο —</option>
            {clubOptions.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <label style={{ display: "grid", gap: 4 }}>
          <span className="control-sub">Σχόλιο (προαιρετικό)</span>
          <textarea
            rows={3}
            maxLength={REQUEST_NOTE_MAX}
            value={form.note}
            onChange={(e) => setForm({ ...form, note: e.target.value.slice(0, REQUEST_NOTE_MAX) })}
            placeholder="π.χ. ποιος είσαι στον σύλλογο"
          />
          <span className="cal-note" style={{ textAlign: "right", fontSize: 12 }}>{form.note.length}/{REQUEST_NOTE_MAX}</span>
        </label>
        {failed && <p className="field-warning" style={{ margin: 0 }}>Το αίτημα δεν στάλθηκε. Ελέγξτε τη σύνδεση και δοκιμάστε ξανά.</p>}
        <div style={{ display: "flex", gap: 8 }}>
          <button className="btn-ghost" disabled={busy} onClick={() => setForm(null)}>Άκυρο</button>
          <button className="btn-primary" disabled={busy || !form.clubId} onClick={send}>Αποστολή</button>
        </div>
      </div>
    );
  } else if (!mine.request) {
    body = (
      <>
        <span style={{ flex: 1, minWidth: 220 }}>Δεν έχετε δικαιώματα διαχειριστή.</span>
        <button className="btn-primary" onClick={() => openForm(null)}>Αίτημα πρόσβασης</button>
      </>
    );
  } else if (mine.request.status === "pending") {
    body = (
      <span style={{ flex: 1, minWidth: 220 }}>
        Το αίτημά σας στάλθηκε στις {formatRequestDate(mine.request.createdAt)} και περιμένει έγκριση από τον διαχειριστή της εφαρμογής.
        {mine.request.clubId && <> Σύλλογος: <strong>{clubName(mine.request.clubId)}</strong>.</>}
      </span>
    );
  } else if (mine.request.status === "rejected") {
    body = (
      <>
        <span style={{ flex: 1, minWidth: 220 }}>Το αίτημά σας δεν εγκρίθηκε.</span>
        <button className="btn-secondary" onClick={() => openForm(mine.request)}>Νέο αίτημα</button>
      </>
    );
  } else if (mine.request.status === "approved") {
    body = <span style={{ flex: 1, minWidth: 220 }}>Το αίτημά σας εγκρίθηκε — ανανεώστε τη σελίδα.</span>;
  } else {
    body = <span style={{ flex: 1, minWidth: 220 }}>Δεν έχετε δικαιώματα διαχειριστή.</span>;
  }

  return (
    <div className="notice" style={{ margin: "12px 24px", flexWrap: "wrap", gap: 8 }}>
      {body}
      {uidLine}
    </div>
  );
}
