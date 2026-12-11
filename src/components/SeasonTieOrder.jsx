// Season standings, ruleset 2027 (build 2026-12-11.02): entering the result
// of a play-off / draw for a full tie. Admin screens only → Greek only.
import { useState } from "react";
import { ArrowUp, ArrowDown } from "lucide-react";
import { ConfirmDialog } from "./ConfirmDialog.jsx";
import { moveItem } from "../lib/seasonTieOrder.js";
import { formatDate } from "../lib/utils.js";

const METHOD = { playoff: "μπαράζ", draw: "κλήρωση" };

/** Row above a tied group (super-admin): what it is decided by and the
 * buttons. `group` from computeSeasonStandings (row.tie.group). */
export function TieGroupBar({ group, colSpan, locked, busy, onEnter, onUndo }) {
  const m = METHOD[group.method] || METHOD.playoff;
  return (
    <tr className="st-tiegroup">
      <td colSpan={colSpan}>
        <span>
          Θέσεις {group.from}–{group.to}: ισοβαθμία σε όλα τα κριτήρια ·{" "}
          {group.applied
            ? <>η σειρά ορίστηκε με {m}{group.at ? ` (${formatDate(group.at)})` : ""}</>
            : <>κρίνεται με {m}</>}
        </span>
        {!locked && (
          <span className="st-tiegroup-actions">
            <button className="btn-ghost" disabled={busy} onClick={(e) => { e.stopPropagation(); onEnter(group); }}>
              {group.applied ? "Αλλαγή" : group.method === "draw" ? "Καταχώριση κλήρωσης" : "Καταχώριση μπαράζ"}
            </button>
            {group.applied && (
              <button className="btn-ghost" disabled={busy} onClick={(e) => { e.stopPropagation(); onUndo(group); }}>Αναίρεση</button>
            )}
          </span>
        )}
      </td>
    </tr>
  );
}

/** Dialog: the final order of the tied players (up/down arrows). */
export function TieOrderDialog({ group, busy, onSave, onCancel }) {
  const [order, setOrder] = useState(group.keys.map((k, i) => ({ key: k, name: group.names[i] })));
  const m = METHOD[group.method] || METHOD.playoff;
  return (
    <ConfirmDialog
      title={`Αποτέλεσμα ${m} — θέσεις ${group.from}–${group.to}`}
      actions={
        <>
          <button className="btn-secondary" disabled={busy} onClick={onCancel}>Άκυρο</button>
          <button className="btn-primary" disabled={busy} onClick={() => onSave(order.map((o) => o.key))}>Αποθήκευση</button>
        </>
      }
    >
      <p style={{ margin: "0 0 10px 0" }}>Βάλε τους παίκτες στη σειρά που βγήκε από {group.method === "draw" ? "την κλήρωση" : "το μπαράζ"}.</p>
      <ol style={{ margin: 0, padding: 0, listStyle: "none" }}>
        {order.map((o, i) => (
          <li key={o.key} style={{ display: "flex", alignItems: "center", gap: 8, padding: "4px 0" }}>
            <span style={{ minWidth: 28, color: "var(--muted)" }}>{group.from + i}.</span>
            <span style={{ flex: 1 }}>{o.name}</span>
            <button className="btn-ghost" aria-label="Πάνω" disabled={busy || i === 0} onClick={() => setOrder(moveItem(order, i, -1))}><ArrowUp size={14} /></button>
            <button className="btn-ghost" aria-label="Κάτω" disabled={busy || i === order.length - 1} onClick={() => setOrder(moveItem(order, i, 1))}><ArrowDown size={14} /></button>
          </li>
        ))}
      </ol>
      <p style={{ fontSize: 13, color: "var(--muted)", margin: "10px 0 0 0" }}>
        Η σειρά ισχύει όσο ισοβαθμούν ακριβώς αυτοί οι παίκτες. Αν αλλάξει η ισοβαθμία (π.χ. νέα αγωνιστική), η καταχώριση δεν εφαρμόζεται πια.
      </p>
    </ConfirmDialog>
  );
}
