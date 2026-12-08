import React, { useEffect, useState } from "react";

import { BracketTree } from "./BracketTree.jsx";
import { bracketNodesFromKnockout, treeStartRounds, defaultTreeStart } from "../lib/knockoutTree.js";
import { roundName } from "../lib/knockout.js";
import { useL } from "../config/langContext.js";

/* ---------------------------------------------------------------------- */
/* Καρτέλα «Δέντρο» τουρνουά νοκ-άουτ (build 2026-12-08.03): το ταμπλό ως   */
/* δέντρο (κοινό BracketTree), φωτισμός πορείας με πάτημα σε όνομα, και σε */
/* ταμπλό ≥ 4 γύρων καρτέλες «Από: …». Στο κινητό (≤ 600px) πιο στενά       */
/* κουτιά και προεπιλογή ο τρέχων γύρος. Χωρίς καταχώρηση αποτελεσμάτων.   */
/* ---------------------------------------------------------------------- */

const MOBILE_Q = "(max-width: 600px)";
const isMobile = () => typeof window !== "undefined" && !!window.matchMedia && window.matchMedia(MOBILE_Q).matches;

export function KnockoutTree({ knockout, byId, currentRound, finished }) {
  const L = useL();
  const pn = L.pn || ((x) => x);
  const [compact, setCompact] = useState(isMobile);
  const [from, setFrom] = useState(() => (isMobile() ? defaultTreeStart(knockout, currentRound, finished) : 1));
  const [hl, setHl] = useState(null);
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return undefined;
    const mq = window.matchMedia(MOBILE_Q);
    const on = () => setCompact(mq.matches);
    if (mq.addEventListener) mq.addEventListener("change", on);
    return () => { if (mq.removeEventListener) mq.removeEventListener("change", on); };
  }, []);
  if (!knockout) return null;
  const starts = treeStartRounds(knockout);
  const start = starts.includes(from) ? from : 1;
  const tree = bracketNodesFromKnockout(knockout, (id) => pn(byId[id]?.name || "?"), L, start);
  return (
    <div className="ko-tree">
      {starts.length > 0 && (
        <div className="round-pills ko-tree-from">
          <span className="cal-note ko-tree-from-label">{L.koTreeFrom}</span>
          {starts.map((r) => (
            <button key={r} className={`round-pill ${start === r ? "active" : ""}`} onClick={() => setFrom(r)}>{roundName(r, knockout.rounds, L)}</button>
          ))}
        </div>
      )}
      <p className="cal-note" style={{ margin: "0 0 8px 0" }}>{L.koTreeNote}</p>
      <BracketTree columns={tree.columns} nodes={tree.nodes} rows={tree.rows} highlight={hl} onHighlight={setHl} compact={compact} />
    </div>
  );
}
