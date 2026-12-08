/* ---------------------------------------------------------------------- */
/* Δέντρο ταμπλό — προσαρμογέας των εισαγόμενων τουρνουά (build            */
/* 2026-12-08.03, σχέδιο docs/plan-knockout-b-2026-12-08.md). Παράγει τους  */
/* κόμβους του κοινού components/BracketTree.jsx με ακριβώς ό,τι έδειχνε η  */
/* παλιά renderBracketTree του App.jsx: στήλες/ετικέτες γύρων, διάταξη      */
/* (φύλλα ανά σειρά, γονέας = μέσος όρος των παιδιών), ετικέτες Ν123/↓85/   */
/* θέση πίνακα, σκορ, «α.α.», «*».                                          */
/*                                                                        */
/* Μορφή: { columns: [{ key, label }], nodes: [{ id, col, y (σε σειρές),    */
/*   children: [ids], sides: [{ key, label, tag?, tagTitle?, score?, win?,  */
/*   muted? }], status?, no?, title?, caption? }] }                         */
/* ---------------------------------------------------------------------- */

/** Nodes of one bracket of a knock-out import. `nameOf(sourceName)` gives
 * the label (the registry name when matched). Where each player comes from
 * is derived from the matches themselves: their previous match (won in this
 * bracket = a line from that match; lost elsewhere = «↓85»; none = their
 * seat, e.g. «Ο1»). null when the bracket has no matches. */
export function bracketNodesFromImport(doc, bracketId, nameOf = (n) => n) {
  const all = [...((doc && doc.matches) || [])].sort((a, b) => (a.slot ?? a.round) - (b.slot ?? b.round));
  const idx = new Map(all.map((m, i) => [m, i]));
  const prevOf = (m, name) => {
    for (let i = idx.get(m) - 1; i >= 0; i--) {
      const x = all[i];
      if (x.p1 === name || x.p2 === name) return x;
    }
    return null;
  };
  const inB = all.filter((m) => (m.bracket || "main") === bracketId);
  if (inB.length === 0) return null;
  const rounds = [...new Set(inB.map((m) => m.round))].sort((a, b) => a - b);
  const finalMatch = inB.filter((m) => m.round === rounds[rounds.length - 1]).slice(-1)[0];
  const scoreOf = (m, n) => {
    if (m.method === "retirement") return m.winner === n ? "" : "α.α.";
    const s = n === m.p1 ? m.score1 : m.score2;
    return s == null ? "" : `${s}${m.scoreRecorded === false ? "*" : ""}`;
  };
  const nodes = [];
  let leaf = 0;
  const visit = (m) => {
    const raw = [m.p1, m.p2].map((name) => {
      const pm = name ? prevOf(m, name) : null;
      if (pm && (pm.bracket || "main") === bracketId && pm.winner === name) return { name, child: pm };
      let tag = "";
      let title = "";
      if (pm) {
        tag = pm.winner === name ? `Ν${pm.match}` : `↓${pm.match}`;
        title = pm.winner === name ? `Νικητής αγώνα ${pm.match}` : `Χαμένος αγώνα ${pm.match}`;
      } else if (doc.seats && doc.seats[name]) {
        tag = doc.seats[name];
        title = `Θέση πίνακα ${doc.seats[name]}`;
      }
      return { name, tag, title };
    });
    const kids = raw.filter((sd) => sd.child).map((sd) => visit(sd.child));
    const y = kids.length === 0 ? leaf++ : kids.reduce((a, k) => a + k.y, 0) / kids.length;
    const node = {
      id: String(m.match),
      col: rounds.indexOf(m.round),
      y,
      children: kids.map((k) => k.id),
      sides: raw.map((sd) => ({
        key: sd.name,
        label: nameOf(sd.name),
        tag: sd.tag || "",
        tagTitle: sd.title || "",
        score: scoreOf(m, sd.name),
        win: m.winner === sd.name,
      })),
      no: m.match,
      title: `Αγώνας ${m.match}`,
    };
    nodes.push(node);
    return node;
  };
  visit(finalMatch);
  const columns = rounds.map((r) => ({ key: String(r), label: (inB.find((m) => m.round === r && m.roundLabel) || {}).roundLabel || `Γύρος ${r}` }));
  return { columns, nodes, rows: Math.max(leaf, 1) };
}
