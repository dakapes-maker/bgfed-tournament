import { useCallback, useEffect, useMemo, useState } from "react";
import { Copy, Plus, RefreshCw } from "lucide-react";
import { REQUEST_STATUS_LABELS, olderRequests, pendingRequests } from "../lib/adminRequests.js";
import { ConfirmDialog } from "./ConfirmDialog.jsx";
import { PlayerSearch } from "./PlayerSearch.jsx";
import { formatDate } from "../lib/utils.js";
import {
  ROLE_LABELS,
  RECENT_ACCOUNT_DAYS,
  adminDisplayName,
  assignableClubs,
  clubIdsOf,
  matchAccountsForEmail,
  newClubAdminDoc,
  normEmail,
  recentAccounts,
  shortUid,
  sortAdminUsers,
  updatedAdminDoc,
} from "../lib/adminUsers.js";

/**
 * Καρτέλα «Διαχειριστές» της Διαχείρισης (build 2026-12-07.01, μόνο
 * υπερ-διαχειριστής). Ορισμός διαχειριστή συλλόγου με επιλογή παίκτη από το
 * μητρώο (ο λογαριασμός σύνδεσης βρίσκεται από το accounts/{uid} με το email
 * του παίκτη), αλλαγή συλλόγων, απενεργοποίηση, επανενεργοποίηση.
 *
 * Props: registry (ενωμένο με τα ιδιωτικά στοιχεία), clubs (sys-state.clubs),
 * me { uid, email }, loadUsers() / loadAccounts() / loadUserStrict(uid)
 * (αυστηρές: πετάνε σε αποτυχία), save(uid, doc) → true/false (αναφέρει μόνο
 * του την αποτυχία), onOpenPlayer(key), showToast(msg).
 *
 * Build 2026-12-07.02 — αιτήματα πρόσβασης: loadRequests() (αυστηρή),
 * decideRequest(uid, status) → true/false (αναφέρει μόνο του την αποτυχία),
 * onRequestsChanged(requests) (για την ένδειξη πλήθους στη Διαχείριση).
 * «Έγκριση» = η ροή «Νέος διαχειριστής συλλόγου» προσυμπληρωμένη· πρώτα το
 * users/{uid} και, μόνο αν πετύχει, η σήμανση του αιτήματος.
 */
export function AdminUsersPanel({ registry, clubs, me, loadUsers, loadAccounts, loadUserStrict, save, loadRequests, decideRequest, onRequestsChanged, onOpenPlayer, showToast }) {
  const [data, setData] = useState({ status: "loading", users: [], accounts: [] });
  const [busy, setBusy] = useState(false);
  const [clubsEdit, setClubsEdit] = useState(null); // { uid, clubIds, reactivate }
  const [confirmDisable, setConfirmDisable] = useState(null); // users row
  const [linking, setLinking] = useState(null); // uid of a row without personId
  const [adding, setAdding] = useState(null); // { personKey, accountUid, clubIds, request? }
  const [reqs, setReqs] = useState({ status: "loading", list: [] }); // access requests (2026-12-07.02)
  const [confirmReject, setConfirmReject] = useState(null); // request row
  const [olderOpen, setOlderOpen] = useState(false);

  // Requests are read on their own: a failure there does not block the table.
  const reload = useCallback(async () => {
    setData((d) => ({ ...d, status: "loading" }));
    const reqsP = loadRequests ? loadRequests().then(
      (list) => { setReqs({ status: "ready", list }); if (onRequestsChanged) onRequestsChanged(list); },
      (e) => setReqs({ status: "error", list: [], error: e?.code || String(e?.message || e) })
    ) : Promise.resolve();
    try {
      const [users, accounts] = await Promise.all([loadUsers(), loadAccounts()]);
      setData({ status: "ready", users, accounts });
    } catch (e) {
      setData({ status: "error", users: [], accounts: [], error: e?.code || String(e?.message || e) });
    }
    await reqsP;
  }, [loadUsers, loadAccounts, loadRequests, onRequestsChanged]);

  useEffect(() => { reload(); }, [reload]);

  const clubOptions = useMemo(() => assignableClubs(clubs), [clubs]);
  const clubName = (id) => (clubs || []).find((c) => c.id === id)?.name;
  const accountOf = (uid) => data.accounts.find((a) => a.uid === uid);
  const users = useMemo(() => sortAdminUsers(data.users, registry), [data.users, registry]);
  const adminByPerson = useMemo(() => {
    const m = {};
    for (const u of data.users) if (u.personId) m[u.personId] = u;
    return m;
  }, [data.users]);
  const searchPlayers = useMemo(
    () => Object.entries(registry?.players || {})
      .filter(([, p]) => p && p.name && !p.guest)
      .map(([key, p]) => ({ key, name: p.name, note: adminByPerson[key] ? "ήδη διαχειριστής" : "" })),
    [registry, adminByPerson]
  );

  function copyUid(uid) {
    try {
      navigator.clipboard?.writeText(uid).then(() => showToast("Το UID αντιγράφηκε."), () => showToast(uid));
    } catch {
      showToast(uid);
    }
  }

  /** Strict read → change → whole-document write → reload. */
  async function changeUser(uid, changes, what) {
    if (busy) return false;
    setBusy(true);
    try {
      let current;
      try {
        current = await loadUserStrict(uid);
      } catch {
        showToast("Δεν ήταν δυνατή η ανάγνωση του διαχειριστή· καμία αλλαγή. Δοκίμασε ξανά.");
        return false;
      }
      const next = updatedAdminDoc(current, changes, me.email);
      if (!next) {
        showToast(current ? "Οι υπερ-διαχειριστές αλλάζουν μόνο από το Firebase console." : "Ο διαχειριστής δεν υπάρχει πια.");
        await reload();
        return false;
      }
      const ok = await save(uid, next, what);
      if (ok) showToast("Αποθηκεύτηκε.");
      await reload();
      return ok;
    } finally {
      setBusy(false);
    }
  }

  /** The sign-in account of the «Νέος διαχειριστής» form: from accounts, or —
   * when approving a request — the requester (uid/email of the request). */
  function addingAccount() {
    if (!adding) return null;
    const a = data.accounts.find((x) => x.uid === adding.accountUid);
    if (a) return a;
    if (adding.request && adding.request.uid === adding.accountUid) return { uid: adding.request.uid, email: adding.request.email };
    return null;
  }

  /** Marks a request decided; on failure (already reported by decideRequest)
   * a toast. Returns true/false. */
  async function markRequest(req, status, failMsg) {
    const ok = await decideRequest(req.uid, status, `Αίτημα πρόσβασης ${req.email || req.uid} — ${REQUEST_STATUS_LABELS[status]}`);
    if (!ok) showToast(failMsg || "Το αίτημα δεν ενημερώθηκε. Δοκίμασε ξανά.");
    return ok;
  }

  async function saveNewAdmin() {
    if (busy || !adding) return;
    const account = addingAccount();
    if (!account || !adding.personKey || adding.clubIds.length === 0) return;
    setBusy(true);
    try {
      let current;
      try {
        current = await loadUserStrict(account.uid);
      } catch {
        showToast("Δεν ήταν δυνατή η ανάγνωση του λογαριασμού· καμία αλλαγή. Δοκίμασε ξανά.");
        return;
      }
      if (current && current.role === "admin") {
        showToast("Ο λογαριασμός είναι υπερ-διαχειριστής· αλλάζει μόνο από το Firebase console.");
        return;
      }
      if (current) {
        showToast(adding.request
          ? "Ο λογαριασμός υπάρχει ήδη στους διαχειριστές· άλλαξέ τον από τον πίνακα και σημείωσε το αίτημα ως εγκεκριμένο."
          : "Ο λογαριασμός υπάρχει ήδη στους διαχειριστές· άλλαξέ τον από τον πίνακα.");
        setAdding(null);
        await reload();
        return;
      }
      const docData = newClubAdminDoc({ email: account.email, clubIds: adding.clubIds, personId: adding.personKey, by: me.email });
      const ok = await save(account.uid, docData, `Νέος διαχειριστής συλλόγου (${account.email})`);
      if (ok) {
        if (adding.request) {
          const marked = await markRequest(adding.request, "approved", "Ο διαχειριστής προστέθηκε, αλλά το αίτημα δεν σημειώθηκε ως εγκεκριμένο — ξαναδοκίμασε από τη λίστα.");
          if (marked) showToast("Το αίτημα εγκρίθηκε· ο διαχειριστής συλλόγου προστέθηκε. Ισχύει όταν ανανεώσει τη σελίδα.");
        } else {
          showToast("Ο διαχειριστής συλλόγου προστέθηκε. Ισχύει όταν ανανεώσει τη σελίδα.");
        }
        setAdding(null);
      }
      await reload();
    } finally {
      setBusy(false);
    }
  }

  function clubChecks(value, onChange) {
    return (
      <div style={{ display: "flex", flexWrap: "wrap", gap: "6px 14px", margin: "6px 0" }}>
        {clubOptions.map((c) => (
          <label key={c.id} style={{ display: "inline-flex", gap: 6, alignItems: "center", fontSize: 14 }}>
            <input
              type="checkbox"
              checked={value.includes(c.id)}
              onChange={(e) => onChange(e.target.checked ? [...value, c.id] : value.filter((x) => x !== c.id))}
            />
            {c.name}
          </label>
        ))}
        {value.filter((id) => !clubOptions.some((c) => c.id === id)).map((id) => (
          <label key={id} style={{ display: "inline-flex", gap: 6, alignItems: "center", fontSize: 14 }} title="Άγνωστος ή μη επιλέξιμος σύλλογος">
            <input type="checkbox" checked onChange={() => onChange(value.filter((x) => x !== id))} />
            <code>{clubName(id) || id}</code> ⚠
          </label>
        ))}
      </div>
    );
  }

  if (data.status === "loading" && data.users.length === 0) {
    return <div className="card control-section"><h2 className="control-h">Διαχειριστές</h2><p className="control-sub">Φόρτωση…</p></div>;
  }
  if (data.status === "error") {
    return (
      <div className="card control-section">
        <h2 className="control-h">Διαχειριστές</h2>
        <p className="field-warning">Δεν ήταν δυνατή η ανάγνωση των διαχειριστών ή των συνδέσεων ({data.error}). Καμία αλλαγή δεν επιτρέπεται μέχρι να διαβαστούν.</p>
        <button className="btn-secondary" style={{ marginTop: 10 }} onClick={reload}><RefreshCw size={14} /> Ξαναδοκίμασε</button>
      </div>
    );
  }

  // ---- «Νέος διαχειριστής συλλόγου» ------------------------------------
  function renderAdding() {
    const person = adding.personKey ? registry?.players?.[adding.personKey] : null;
    const email = person?.email || "";
    const match = person ? matchAccountsForEmail(email, data.accounts) : null;
    const recent = recentAccounts(data.accounts, data.users);
    const request = adding.request || null;
    const chosen = addingAccount();
    const mismatch = chosen && normEmail(chosen.email) !== normEmail(email);
    const existing = adding.personKey ? adminByPerson[adding.personKey] : null;
    const pickPerson = (key) => {
      const p = registry?.players?.[key];
      if (request) { setAdding({ ...adding, personKey: key }); return; } // account and clubs come from the request
      const m = matchAccountsForEmail(p?.email, data.accounts);
      const own = p?.clubId && clubOptions.some((c) => c.id === p.clubId) ? [p.clubId] : [];
      setAdding({ personKey: key, accountUid: m.matches.length === 1 ? m.matches[0].uid : null, clubIds: own });
    };
    return (
      <div className="control-sub-card" style={{ marginTop: 14 }}>
        <strong>{request ? `Έγκριση αιτήματος — ${request.email}` : "Νέος διαχειριστής συλλόγου"}</strong>
        <p className="control-sub" style={{ marginTop: 6 }}>1. Παίκτης από το μητρώο</p>
        {!person ? (
          <PlayerSearch players={searchPlayers} onOpen={pickPerson} autoFocus />
        ) : (
          <div style={{ fontSize: 14 }}>
            <strong>{person.name}</strong>
            {person.clubId && <span className="cal-note"> · {clubName(person.clubId) || person.clubId}</span>}
            <span className="cal-note"> · email: {email || "—"}</span>
            <button className="btn-ghost" style={{ marginLeft: 8 }} onClick={() => setAdding(request ? { ...adding, personKey: null } : { personKey: null, accountUid: null, clubIds: [] })}>Αλλαγή</button>
            {existing && <p className="field-warning">Ο παίκτης είναι ήδη διαχειριστής ({ROLE_LABELS[existing.role] || existing.role}) — άλλαξέ τον από τον πίνακα.</p>}
          </div>
        )}

        {person && !existing && (
          <>
            <p className="control-sub" style={{ marginTop: 12 }}>2. Λογαριασμός σύνδεσης</p>
            {request ? (
              <p style={{ fontSize: 14, margin: "4px 0" }}>
                Ο λογαριασμός του αιτήματος: <strong>{request.email}</strong>
                {accountOf(request.uid)?.lastSignInAt && <>, τελευταία σύνδεση {formatDate(accountOf(request.uid).lastSignInAt)}</>}, UID <code>{shortUid(request.uid)}</code>
              </p>
            ) : (<>
            {match.status === "found" && match.matches.length === 1 && (
              <p style={{ fontSize: 14, margin: "4px 0" }}>
                ✓ Βρέθηκε λογαριασμός: <strong>{match.matches[0].email}</strong>, τελευταία σύνδεση {formatDate(match.matches[0].lastSignInAt) || "—"}, UID <code>{shortUid(match.matches[0].uid)}</code>
              </p>
            )}
            {match.status === "found" && match.matches.length > 1 && (
              <div style={{ fontSize: 14 }}>
                <p style={{ margin: "4px 0" }}>Βρέθηκαν {match.matches.length} λογαριασμοί με αυτό το email· διάλεξε:</p>
                {match.matches.map((a) => (
                  <label key={a.uid} style={{ display: "block", margin: "2px 0" }}>
                    <input type="radio" name="adm-acc" checked={adding.accountUid === a.uid} onChange={() => setAdding({ ...adding, accountUid: a.uid })} />{" "}
                    {a.email} · τελευταία σύνδεση {formatDate(a.lastSignInAt) || "—"} · UID <code>{shortUid(a.uid)}</code>
                  </label>
                ))}
              </div>
            )}
            {match.status !== "found" && (
              <>
                <p className="field-warning">
                  {match.status === "noEmail"
                    ? "Ο παίκτης δεν έχει email στο μητρώο. Πρόσθεσε το email του στην καρτέλα του ή διάλεξε από τις πρόσφατες συνδέσεις."
                    : match.status === "unverified"
                      ? "Υπάρχει λογαριασμός με αυτό το email, αλλά χωρίς επιβεβαίωση. Ο χρήστης πρέπει πρώτα να επιβεβαιώσει το email του."
                      : "Ο παίκτης δεν έχει συνδεθεί ακόμα στην εφαρμογή με αυτό το email."}
                </p>
                <p className="control-sub" style={{ marginTop: 10 }}>Πρόσφατες συνδέσεις (τελευταίες {RECENT_ACCOUNT_DAYS} ημέρες, μόνο επιβεβαιωμένοι, εκτός όσων είναι ήδη διαχειριστές)</p>
                {recent.length === 0 ? (
                  <p className="cal-note">Καμία.</p>
                ) : (
                  recent.map((a) => (
                    <label key={a.uid} style={{ display: "block", margin: "2px 0", fontSize: 14 }}>
                      <input type="radio" name="adm-recent" checked={adding.accountUid === a.uid} onChange={() => setAdding({ ...adding, accountUid: a.uid })} />{" "}
                      {a.email} · {formatDate(a.lastSignInAt)} · UID <code>{shortUid(a.uid)}</code>
                    </label>
                  ))
                )}
              </>
            )}
            </>)}
            {mismatch && <p className="field-warning" style={{ background: "#fff6d6", padding: "6px 8px", borderRadius: 6 }}>⚠ Το email του λογαριασμού διαφέρει από το email του παίκτη στο μητρώο.</p>}

            <p className="control-sub" style={{ marginTop: 12 }}>3. Σύλλογοι (τουλάχιστον ένας)</p>
            {clubChecks(adding.clubIds, (v) => setAdding({ ...adding, clubIds: v }))}
          </>
        )}

        <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
          <button className="btn-ghost" onClick={() => setAdding(null)}>Άκυρο</button>
          <button className="btn-primary" disabled={busy || !person || !!existing || !chosen || adding.clubIds.length === 0} onClick={saveNewAdmin}>
            Αποθήκευση
          </button>
        </div>
      </div>
    );
  }

  // ---- Αιτήματα πρόσβασης (build 2026-12-07.02) ------------------------
  function requestRow(r, decided) {
    const person = r.personId ? registry?.players?.[r.personId] : null;
    const already = data.users.find((u) => u.uid === r.uid);
    const startApprove = () => setAdding({
      personKey: person ? r.personId : null,
      accountUid: r.uid,
      clubIds: r.clubId ? [r.clubId] : [],
      request: r,
    });
    return (
      <tr key={r.uid}>
        <td>
          {person ? <button className="history-link" onClick={() => onOpenPlayer(r.personId)}>{person.name}</button> : <>—<div className="cal-note">δεν δήλωσε παίκτη</div></>}
          {r.personId && !person && <div className="cal-note">⚠ ο παίκτης {r.personId} δεν βρέθηκε στο μητρώο</div>}
        </td>
        <td>{r.email || "—"}<div className="cal-note"><code title={r.uid}>{shortUid(r.uid)}</code></div></td>
        <td>{r.clubId ? (clubName(r.clubId) || <span title="Άγνωστο id συλλόγου"><code>{r.clubId}</code> ⚠</span>) : "—"}</td>
        <td style={{ maxWidth: 260, whiteSpace: "pre-wrap" }}>{r.note || <span className="cal-note">—</span>}</td>
        <td>{formatDate(r.createdAt) || "—"}</td>
        <td style={{ whiteSpace: "nowrap" }}>
          {decided ? (
            <span className="cal-note">{REQUEST_STATUS_LABELS[r.status] || r.status}{r.decidedAt ? ` ${formatDate(r.decidedAt)}` : ""}{r.decidedBy ? ` · ${r.decidedBy}` : ""}</span>
          ) : already ? (
            <>
              <span className="cal-note">ήδη {already.role === "disabled" ? "απενεργοποιημένος " : ""}διαχειριστής</span>{" "}
              <button className="btn-ghost" disabled={busy} onClick={async () => {
                setBusy(true);
                try { if (await markRequest(r, "approved")) showToast("Το αίτημα σημειώθηκε ως εγκεκριμένο."); await reload(); } finally { setBusy(false); }
              }}>Σήμανση ως εγκεκριμένο</button>
              <button className="btn-ghost" disabled={busy} onClick={() => setConfirmReject(r)}>Απόρριψη</button>
            </>
          ) : (
            <>
              <button className="btn-secondary" disabled={busy || !!adding} onClick={startApprove}>Έγκριση</button>
              <button className="btn-ghost" disabled={busy} onClick={() => setConfirmReject(r)}>Απόρριψη</button>
            </>
          )}
        </td>
      </tr>
    );
  }

  function renderRequests() {
    if (reqs.status === "error") {
      return <p className="field-warning">Δεν ήταν δυνατή η ανάγνωση των αιτημάτων πρόσβασης ({reqs.error}).</p>;
    }
    const pending = pendingRequests(reqs.list);
    const older = olderRequests(reqs.list);
    const head = <thead><tr><th>Ονοματεπώνυμο</th><th>Email</th><th>Σύλλογος</th><th>Σχόλιο</th><th>Ημερομηνία</th><th></th></tr></thead>;
    return (
      <>
        {pending.length > 0 && (
          <div className="control-sub-card" style={{ margin: "12px 0" }}>
            <strong>Αιτήματα σε αναμονή ({pending.length})</strong>
            <div style={{ overflowX: "auto", marginTop: 8 }}>
              <table className="cal-table">{head}<tbody>{pending.map((r) => requestRow(r, false))}</tbody></table>
            </div>
            {adding?.request && renderAdding()}
          </div>
        )}
        {older.length > 0 && (
          <details style={{ margin: "8px 0 12px" }} open={olderOpen} onToggle={(e) => setOlderOpen(e.currentTarget.open)}>
            <summary className="control-sub" style={{ cursor: "pointer" }}>Παλαιότερα αιτήματα ({older.length})</summary>
            {olderOpen && (
              <div style={{ overflowX: "auto", marginTop: 8 }}>
                <table className="cal-table">{head}<tbody>{older.map((r) => requestRow(r, true))}</tbody></table>
              </div>
            )}
          </details>
        )}
      </>
    );
  }

  return (
    <div className="card control-section">
      <h2 className="control-h">Διαχειριστές</h2>
      <p className="control-sub">
        Οι υπερ-διαχειριστές ορίζονται μόνο από το Firebase console. Από εδώ ορίζονται, αλλάζουν και απενεργοποιούνται οι διαχειριστές συλλόγων.
      </p>
      {renderRequests()}
      <div style={{ overflowX: "auto" }}>
        <table className="cal-table">
          <thead>
            <tr><th>Ονοματεπώνυμο</th><th>Email</th><th>Ρόλος</th><th>Σύλλογοι</th><th>Τελευταία σύνδεση</th><th>Προστέθηκε</th><th>UID</th><th></th></tr>
          </thead>
          <tbody>
            {users.map((u) => {
              const person = u.personId ? registry?.players?.[u.personId] : null;
              const acc = accountOf(u.uid);
              const isMe = u.uid === me.uid;
              const readOnly = isMe || u.role === "admin";
              const ids = clubIdsOf(u);
              const editingClubs = clubsEdit && clubsEdit.uid === u.uid;
              return (
                <tr key={u.uid}>
                  <td>
                    {person ? <button className="history-link" onClick={() => onOpenPlayer(u.personId)}>{person.name}</button> : "—"}
                    {isMe && <span className="cal-note"> (εσύ)</span>}
                    {u.personId && !person && <div className="cal-note">⚠ ο παίκτης {u.personId} δεν βρέθηκε στο μητρώο</div>}
                  </td>
                  <td>{u.email || "—"}</td>
                  <td>{ROLE_LABELS[u.role] || <span className="cal-note">{String(u.role || "—")} (χωρίς δικαιώματα)</span>}</td>
                  <td>
                    {editingClubs ? (
                      clubChecks(clubsEdit.clubIds, (v) => setClubsEdit({ ...clubsEdit, clubIds: v }))
                    ) : u.role === "admin" ? "όλοι" : ids.length === 0 ? "—" : ids.map((id) => (
                      <div key={id}>{clubName(id) || <span title="Άγνωστο id συλλόγου"><code>{id}</code> ⚠</span>}</div>
                    ))}
                  </td>
                  <td>{acc?.lastSignInAt ? formatDate(acc.lastSignInAt) : "—"}</td>
                  <td>{u.createdAt ? <>{formatDate(u.createdAt)}{u.createdBy && <div className="cal-note">{u.createdBy}</div>}</> : "—"}</td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    <code title={u.uid}>{shortUid(u.uid)}</code>
                    <button className="btn-ghost" style={{ padding: "0 4px" }} title="Αντιγραφή UID" onClick={() => copyUid(u.uid)}><Copy size={12} /></button>
                  </td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    {readOnly ? (
                      <span className="cal-note">{isMe ? "εσύ" : "αλλάζει μόνο από το Firebase console"}</span>
                    ) : editingClubs ? (
                      <>
                        <button className="btn-ghost" onClick={() => setClubsEdit(null)}>Άκυρο</button>
                        <button
                          className="btn-secondary"
                          disabled={busy || clubsEdit.clubIds.length === 0}
                          onClick={async () => {
                            const changes = clubsEdit.reactivate ? { role: "clubAdmin", clubIds: clubsEdit.clubIds } : { clubIds: clubsEdit.clubIds };
                            if (await changeUser(u.uid, changes, `Διαχειριστής ${u.email || u.uid} — σύλλογοι`)) setClubsEdit(null);
                          }}
                        >
                          {clubsEdit.reactivate ? "Επανενεργοποίηση" : "Αποθήκευση"}
                        </button>
                      </>
                    ) : u.role === "clubAdmin" ? (
                      <>
                        <button className="btn-ghost" disabled={busy} onClick={() => setClubsEdit({ uid: u.uid, clubIds: ids, reactivate: false })}>Σύλλογοι</button>
                        <button className="btn-ghost" disabled={busy} onClick={() => setConfirmDisable(u)}>Απενεργοποίηση</button>
                        {!u.personId && <button className="btn-ghost" disabled={busy} onClick={() => setLinking(u.uid)}>Σύνδεση με παίκτη</button>}
                      </>
                    ) : u.role === "disabled" ? (
                      <>
                        <button
                          className="btn-ghost"
                          disabled={busy}
                          onClick={() => {
                            if (ids.length === 0) setClubsEdit({ uid: u.uid, clubIds: [], reactivate: true });
                            else changeUser(u.uid, { role: "clubAdmin" }, `Διαχειριστής ${u.email || u.uid} — επανενεργοποίηση`);
                          }}
                        >
                          Επανενεργοποίηση
                        </button>
                        {!u.personId && <button className="btn-ghost" disabled={busy} onClick={() => setLinking(u.uid)}>Σύνδεση με παίκτη</button>}
                      </>
                    ) : null}
                    {linking === u.uid && (
                      <div style={{ marginTop: 6, minWidth: 240 }}>
                        <PlayerSearch
                          players={searchPlayers}
                          autoFocus
                          onOpen={async (key) => {
                            if (adminByPerson[key]) { showToast("Ο παίκτης είναι ήδη συνδεδεμένος με άλλον διαχειριστή."); return; }
                            if (await changeUser(u.uid, { personId: key }, `Διαχειριστής ${u.email || u.uid} — σύνδεση με παίκτη`)) setLinking(null);
                          }}
                        />
                        <button className="btn-ghost" onClick={() => setLinking(null)}>Άκυρο</button>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {adding && !adding.request ? renderAdding() : !adding && (
        <button className="btn-secondary" style={{ marginTop: 12 }} disabled={busy} onClick={() => setAdding({ personKey: null, accountUid: null, clubIds: [] })}>
          <Plus size={14} /> Νέος διαχειριστής συλλόγου
        </button>
      )}

      <p className="cal-note" style={{ marginTop: 14 }}>
        Για να προστεθεί κάποιος, πρέπει να έχει συνδεθεί τουλάχιστον μία φορά στην εφαρμογή. Οι αλλαγές ισχύουν όταν ο χρήστης ανανεώσει τη σελίδα.
        Ο διαχειριστής συλλόγου δημιουργεί και διαχειρίζεται τουρνουά και διοργανώσεις των συλλόγων του και επεξεργάζεται τα στοιχεία των παικτών τους.
      </p>

      {confirmReject && (
        <ConfirmDialog
          title="Απόρριψη αιτήματος"
          actions={
            <>
              <button className="btn-secondary" onClick={() => setConfirmReject(null)}>Άκυρο</button>
              <button
                className="btn-primary"
                disabled={busy}
                onClick={async () => {
                  const r = confirmReject;
                  setConfirmReject(null);
                  setBusy(true);
                  try {
                    if (await markRequest(r, "rejected")) showToast("Το αίτημα απορρίφθηκε.");
                    if (adding?.request?.uid === r.uid) setAdding(null);
                    await reload();
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Απόρριψη
              </button>
            </>
          }
        >
          <p style={{ margin: 0 }}>
            Το αίτημα του/της <strong>{(confirmReject.personId && registry?.players?.[confirmReject.personId]?.name) || confirmReject.email}</strong> θα απορριφθεί. Μπορεί να στείλει νέο αίτημα.
          </p>
        </ConfirmDialog>
      )}

      {confirmDisable && (
        <ConfirmDialog
          title="Απενεργοποίηση διαχειριστή"
          actions={
            <>
              <button className="btn-secondary" onClick={() => setConfirmDisable(null)}>Άκυρο</button>
              <button
                className="btn-primary"
                disabled={busy}
                onClick={async () => {
                  const u = confirmDisable;
                  setConfirmDisable(null);
                  await changeUser(u.uid, { role: "disabled" }, `Διαχειριστής ${u.email || u.uid} — απενεργοποίηση`);
                }}
              >
                Απενεργοποίηση
              </button>
            </>
          }
        >
          <p style={{ margin: 0 }}>
            Ο/Η <strong>{adminDisplayName(confirmDisable, registry)}</strong> χάνει αμέσως τα δικαιώματα διαχειριστή. Μπορείς να τον/την επανενεργοποιήσεις.
          </p>
        </ConfirmDialog>
      )}
    </div>
  );
}
