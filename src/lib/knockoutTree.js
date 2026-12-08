import { matchStates, lengthOfRound, roundName, THIRD_ID } from "./knockout.js";

/* ---------------------------------------------------------------------- */
/* Δέντρο ταμπλό τουρνουά νοκ-άουτ (build 2026-12-08.03, σχέδιο             */
/* docs/plan-knockout-b-2026-12-08.md). Κόμβοι για το κοινό                 */
/* components/BracketTree.jsx (ίδια μορφή με lib/bracketTree.js). Μόνο      */
/* εμφάνιση· τίποτα δεν αλλάζει στο ταμπλό.                                  */
/* ---------------------------------------------------------------------- */

/** Rounds from which the tree may start («Από: …»): rounds 1 … semi-finals,
 * only when the bracket has ≥ 4 rounds (otherwise none: the whole tree). */
export function treeStartRounds(knockout) {
  if (!knockout || knockout.rounds < 4) return [];
  return Array.from({ length: knockout.rounds - 1 }, (_, i) => i + 1);
}

/** Default first round on a small screen: the current round in progress
 * (at most the semi-finals), the quarter-finals in a finished bracket. */
export function defaultTreeStart(knockout, currentRound, finished) {
  if (!knockout || knockout.rounds < 4) return 1;
  const qf = Math.max(1, knockout.rounds - 2);
  if (finished) return qf;
  return Math.max(1, Math.min(currentRound || 1, knockout.rounds - 1));
}

/** Nodes of a knockout bracket from round `fromRound` on. `nameOf(id)` gives
 * the shown name; `L` the texts (roundName, koWaitingFor, koLoserOf,
 * koMatchLabel, koThird). Sides: winner bold, «Α.Α.» for a retirement
 * (both sides in a double one), «—» for the missing side of a bye/pass or
 * a side nobody reaches, «Νικητής Α3» (muted) for a side still to come. */
export function bracketNodesFromKnockout(knockout, nameOf, L, fromRound = 1) {
  const rounds = knockout.rounds;
  const from = Math.max(1, Math.min(fromRound, rounds));
  const states = matchStates(knockout);
  const byId = {};
  knockout.matches.forEach((m) => { byId[m.id] = m; });
  const columns = [];
  for (let r = from; r <= rounds; r++) {
    columns.push({ key: `r${r}`, label: `${roundName(r, rounds, L)} · ${lengthOfRound(knockout, r)}` });
  }
  const sidesOf = (m) => {
    const st = states[m.id];
    const r = m.result;
    const isThird = m.id === THIRD_ID;
    return ["s1", "s2"].map((which, i) => {
      const pid = i === 0 ? m.p1 : m.p2;
      if (pid) {
        let score = "";
        if (r && r.method === "double_retirement") score = "Α.Α.";
        else if (r && r.method === "retirement" && r.loserId === pid) score = "Α.Α.";
        return { key: pid, label: nameOf(pid), score, win: !!r && r.winnerId === pid };
      }
      const s = st ? st[which] : "void";
      if (s === "pending") {
        const label = isThird ? L.koLoserOf(i + 1) : L.koWaitingFor(i === 0 ? 2 * m.slot - 1 : 2 * m.slot);
        return { key: null, label, muted: true, pending: true };
      }
      return { key: null, label: "—", muted: true };
    });
  };
  const nodes = [];
  for (let r = from; r <= rounds; r++) {
    knockout.matches
      .filter((m) => m.round === r && m.id !== THIRD_ID)
      .sort((a, b) => a.slot - b.slot)
      .forEach((m) => {
        const children = r > from ? [`r${r - 1}m${2 * m.slot - 1}`, `r${r - 1}m${2 * m.slot}`].filter((id) => byId[id]) : [];
        nodes.push({ id: m.id, col: r - from, children, sides: sidesOf(m), status: states[m.id].status, no: L.koMatchLabel(m.slot), title: `${roundName(r, rounds, L)} · ${L.koMatchLabel(m.slot)}` });
      });
  }
  // Layout: leaves (first shown round) one row each, parents at the mean of their children.
  const pos = {};
  nodes.forEach((nd) => {
    if (nd.children.length === 0) {
      const m = byId[nd.id];
      nd.y = m.round === from ? m.slot - 1 : 0;
    } else {
      nd.y = nd.children.reduce((a, id) => a + pos[id], 0) / nd.children.length;
    }
    pos[nd.id] = nd.y;
  });
  let rows = 2 ** (rounds - from);
  const third = byId[THIRD_ID];
  if (third) {
    const fin = nodes.find((nd) => nd.id === `r${rounds}m1`);
    const y = (fin ? fin.y : 0) + 1.5;
    nodes.push({ id: THIRD_ID, col: rounds - from, y, children: [], sides: sidesOf(third), status: states[THIRD_ID].status, caption: `${roundName(rounds, rounds, L, true)} · ${lengthOfRound(knockout, rounds, true)}`, title: roundName(rounds, rounds, L, true) });
    rows = Math.max(rows, Math.ceil(y + 1));
  }
  return { columns, nodes, rows };
}
