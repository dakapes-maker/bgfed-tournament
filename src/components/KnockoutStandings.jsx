import React from "react";

import { normalizeName } from "../lib/persons.js";
import { roundName } from "../lib/knockout.js";
import { useL } from "../config/langContext.js";

/* ---------------------------------------------------------------------- */
/* Κατάταξη τουρνουά νοκ-άουτ (build 2026-12-08.02): Θέση, Παίκτης,        */
/* «Αποκλείστηκε σε», Νίκες, Ήττες. Οι γραμμές από knockoutStandings.       */
/* ---------------------------------------------------------------------- */

export function KnockoutStandings({ rows, rounds, onOpenPlayer }) {
  const L = useL();
  const pn = L.pn || ((x) => x);
  const stageText = (r) => {
    switch (r.stage) {
      case "champion": return L.koWinner;
      case "championShared": return L.koChampionShared;
      case "runnerUp": return L.koRunnerUp;
      case "third": return L.koThirdPlace;
      case "fourth": return L.koFourthPlace;
      case "thirdShared": return L.koThirdShared;
      case "round": return roundName(r.stageRound, rounds, L);
      default: return L.koStillIn;
    }
  };
  return (
    <div className="card table-scroll" style={{ padding: 0, overflowX: "auto" }}>
      <table className="std-table">
        <thead>
          <tr>
            <th className="rank std-sticky-rank">{L.koPlace}</th>
            <th className="std-sticky-name">{L.koPlayer}</th>
            <th>{L.koEliminatedIn}</th>
            <th style={{ textAlign: "center" }}>{L.koWins}</th>
            <th style={{ textAlign: "center" }}>{L.koLosses}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className={r.rank != null && r.stage === "round" ? "std-row-out" : undefined}>
              <td className="rank std-sticky-rank" style={{ whiteSpace: "nowrap" }}>{r.rank ?? "—"}{r.shared ? "=" : ""}</td>
              <td className="standings-name std-sticky-name" style={{ cursor: "pointer" }} onClick={() => onOpenPlayer && onOpenPlayer(normalizeName(r.name))}>
                {pn(r.name)}
              </td>
              <td>{stageText(r)}</td>
              <td style={{ textAlign: "center" }}><span className="wins-highlight">{r.koWins}</span></td>
              <td style={{ textAlign: "center" }}>{r.koLosses}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p style={{ fontSize: 12, color: "var(--muted)", padding: "8px 12px 12px 12px", margin: 0 }}>{L.koNote}</p>
    </div>
  );
}
