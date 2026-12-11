import React, { useState } from "react";
import { Check, UserX } from "lucide-react";

import { eloWinProbability } from "../lib/elo.js";
import { matchStates, matchesOfRound, roundName, lengthOfRound, canEditResult, THIRD_ID, isPassResult } from "../lib/knockout.js";
import { useL } from "../config/langContext.js";

/* ---------------------------------------------------------------------- */
/* Αγώνες τουρνουά νοκ-άουτ (build 2026-12-08.02): ενότητες ανά γύρο (στον  */
/* τελευταίο ο μικρός τελικός πριν από τον τελικό). Για τον διαχειριστή     */
/* κουμπιά αποτελέσματος (νίκη, Α.Α., διπλή Α.Α. — όχι στον τελικό),        */
/* «Αλλαγή» μόνο όπου επιτρέπεται (canEditResult).                          */
/* ---------------------------------------------------------------------- */

export function KnockoutMatches({ knockout, byId, ratingOf, canEdit = false, allowClear = true, onSet, onClear }) {
  const L = useL();
  const pn = L.pn || ((x) => x);
  const [open, setOpen] = useState(null);
  const states = matchStates(knockout);
  const rounds = knockout.rounds;
  const nameOf = (id) => pn(byId[id]?.name || "?");

  const slotText = (m, which) => {
    const st = states[m.id][which];
    if (st === "void") return L.koNoOne;
    if (m.id === THIRD_ID) return L.koLoserOf(which === "s1" ? 1 : 2);
    return L.koWaitingFor(which === "s1" ? 2 * m.slot - 1 : 2 * m.slot);
  };

  const card = (m) => {
    const isThird = m.id === THIRD_ID;
    const isFinal = !isThird && m.round === rounds;
    const st = states[m.id].status;
    const len = lengthOfRound(knockout, m.round, isThird);
    const label = isThird ? "3/4" : L.koMatchLabel(m.slot);
    const r = m.result;
    if (st === "void") {
      return (
        <div className="match-compact" key={m.id} style={{ opacity: 0.55 }}>
          <div className="match-compact-num">{label}</div>
          <div className="match-row-tag">{L.koVoid}</div>
        </div>
      );
    }
    if (r && isPassResult(r)) {
      return (
        <div className="match-compact decided" key={m.id}>
          <div className="match-compact-num">{label}</div>
          <div className="match-row-name winner"><span>{nameOf(r.winnerId)}</span><Check size={14} /></div>
          <div className="match-row-name" style={{ color: "var(--muted)", fontStyle: "italic" }}><span>{L.tNoOpponent}</span></div>
          <div className="match-row-tag">{L.koWalkover}</div>
        </div>
      );
    }
    if (st === "waiting") {
      return (
        <div className="match-compact" key={m.id} style={{ opacity: 0.6 }}>
          <div className="match-compact-num">{label}</div>
          <div className="match-row-name"><span style={{ fontStyle: m.p1 ? undefined : "italic" }}>{m.p1 ? nameOf(m.p1) : slotText(m, "s1")}</span></div>
          <div className="match-row-name"><span style={{ fontStyle: m.p2 ? undefined : "italic" }}>{m.p2 ? nameOf(m.p2) : slotText(m, "s2")}</span></div>
        </div>
      );
    }
    const p1 = byId[m.p1];
    const p2 = byId[m.p2];
    if (!p1 || !p2) return null;
    const isDouble = r && r.method === "double_retirement";
    const cls = (id) => (r ? (isDouble ? "loser" : r.winnerId === id ? "winner" : "loser") : "");
    const score = (id) => (!r || isDouble ? 0 : r.winnerId === id ? len : 0);
    const p1Prob = Math.round(eloWinProbability(ratingOf(p1.name), ratingOf(p2.name), len) * 100);
    const editable = canEdit && (!r || (canEditResult(knockout, m.id)));
    const expanded = open === m.id;
    return (
      <div className={`match-compact ${r ? "decided" : ""} ${editable ? "clickable" : ""}`} key={m.id} onClick={editable ? () => setOpen(expanded ? null : m.id) : undefined}>
        <div className="match-compact-num" style={{ display: "flex", justifyContent: "space-between" }}>
          <span>{label}</span>
          {!r && <span>Πρόβλεψη ELO {p1Prob}%-{100 - p1Prob}%</span>}
        </div>
        {[p1, p2].map((p) => (
          <div key={p.id} className={`match-row-name ${cls(p.id)}`}>
            <span>{pn(p.name)}</span>
            <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
              <span className="match-row-score">{score(p.id)}</span>
              {r && !isDouble && r.winnerId === p.id && <Check size={14} />}
            </span>
          </div>
        ))}
        {isDouble && <div className="match-row-tag">{isFinal ? L.koFinalDoubleRet : isThird ? L.koThirdDoubleRet : L.koDoubleRet}</div>}
        {r && !isDouble && r.method === "retirement" && <div className="match-row-tag">{nameOf(r.loserId)} {L.tRetiredTag}</div>}
        {!r && !canEdit && <div className="match-row-tag">{L.tInProgress}</div>}
        {editable && expanded && (
          <div className="match-expand" onClick={(e) => e.stopPropagation()}>
            {r && <p className="cal-note" style={{ margin: "0 0 6px" }}>Αλλαγή αποτελέσματος:</p>}
            <div className="match-actions">
              <button className="btn-secondary" onClick={() => { setOpen(null); onSet(m.id, p1.id, p2.id, "normal"); }}>Νίκη {p1.name}</button>
              <button className="btn-secondary" onClick={() => { setOpen(null); onSet(m.id, p2.id, p1.id, "normal"); }}>Νίκη {p2.name}</button>
            </div>
            <div className="retire-row">
              <button className="btn-ghost" onClick={() => { setOpen(null); onSet(m.id, p2.id, p1.id, "retirement"); }}><UserX size={13} /> {p1.name} Α.Α.</button>
              <button className="btn-ghost" onClick={() => { setOpen(null); onSet(m.id, p1.id, p2.id, "retirement"); }}><UserX size={13} /> {p2.name} Α.Α.</button>
            </div>
            <div className="retire-row">
              <button className="btn-ghost" style={{ color: "var(--muted)" }} onClick={() => { setOpen(null); onSet(m.id, null, null, "double_retirement"); }}>
                <UserX size={13} /> {isFinal ? "Ο τελικός δεν παίζεται — κοινή 1η θέση" : isThird ? "Και οι δύο Α.Α. — κοινή 3η θέση" : "Και οι δύο Α.Α. — κανείς δεν προχωρά"}
              </button>
            </div>
            {r && allowClear && <button className="btn-ghost" onClick={() => { setOpen(null); onClear(m.id); }}>Αναίρεση</button>}
          </div>
        )}
      </div>
    );
  };

  const sections = [];
  for (let rd = 1; rd <= rounds; rd++) {
    const ms = matchesOfRound(knockout, rd);
    if (rd === rounds) {
      const third = ms.find((m) => m.id === THIRD_ID);
      const fin = ms.filter((m) => m.id !== THIRD_ID);
      if (third) sections.push({ key: "third", title: roundName(rd, rounds, L, true), len: lengthOfRound(knockout, rd, true), ms: [third] });
      sections.push({ key: `r${rd}`, title: roundName(rd, rounds, L), len: lengthOfRound(knockout, rd), ms: fin });
    } else {
      sections.push({ key: `r${rd}`, title: roundName(rd, rounds, L), len: lengthOfRound(knockout, rd), ms });
    }
  }
  return (
    <div className="ko-rounds">
      {sections.map((sec) => (
        <section key={sec.key} style={{ marginBottom: 22 }}>
          <h3 className="profile-section-title" style={{ marginBottom: 10 }}>
            {sec.title} <span className="cal-note" style={{ fontWeight: 400 }}>· {L.koToPoints(sec.len)}</span>
          </h3>
          <div className="pairings-grid">{sec.ms.map(card)}</div>
        </section>
      ))}
    </div>
  );
}
