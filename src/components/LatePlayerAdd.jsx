import React, { useState } from "react";
import { Plus } from "lucide-react";

import { matchesSearch } from "../lib/persons.js";

/* ---------------------------------------------------------------------- */
/* «Προσθήκη παίκτη» in a running Swiss (build 2026-12-08.01).            */
/* Admin only, Greek only. The name goes through the same flow as in      */
/* «Νέο τουρνουά» (onAdd → addPlayerCore), which then asks to confirm.    */
/* ---------------------------------------------------------------------- */

export function LatePlayerAdd({ value, onChange, onAdd, onCancel, registryNames, round }) {
  const [open, setOpen] = useState(false);
  const options = open && value.trim()
    ? registryNames.filter((name) => matchesSearch(name, value, { latin: true })).sort((a, b) => a.localeCompare(b, "el")).slice(0, 12)
    : [];
  return (
    <div className="card late-add" style={{ marginTop: 12 }}>
      <div style={{ fontWeight: 600, marginBottom: 6 }}>Προσθήκη παίκτη από τον γύρο {round}</div>
      <div className="cal-note" style={{ marginBottom: 8 }}>
        Οι γύροι 1–{round - 1} καταγράφονται ως απουσία (όχι ήττες). Μετά την επιβεβαίωση γίνεται ξανά η κλήρωση του γύρου {round}.
      </div>
      <div className="row" style={{ alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <div className="field" style={{ position: "relative", flex: "1 1 240px" }}>
          <input
            type="text"
            value={value}
            autoFocus
            autoComplete="off"
            placeholder="Γράψε όνομα — αναζήτηση στο μητρώο ή νέος παίκτης"
            onChange={(e) => { onChange(e.target.value); setOpen(true); }}
            onFocus={() => setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 150)}
            onKeyDown={(e) => e.key === "Enter" && onAdd()}
          />
          {options.length > 0 && (
            <div className="name-dropdown">
              {options.map((name) => (
                <div key={name} className="name-dropdown-option" onMouseDown={() => { onChange(name); setOpen(false); }}>{name}</div>
              ))}
            </div>
          )}
        </div>
        <button className="btn-primary" onClick={onAdd} disabled={!value.trim()}><Plus size={16} /> Προσθήκη</button>
        <button className="btn-ghost" onClick={onCancel}>Άκυρο</button>
      </div>
    </div>
  );
}
