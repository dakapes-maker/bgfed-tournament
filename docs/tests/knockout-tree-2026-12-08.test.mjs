// Build 2026-12-08.03 — run: node docs/tests/knockout-tree-2026-12-08.test.mjs
// «Νοκ-άουτ β» — προσαρμογείς δέντρου (lib/knockoutTree.js, lib/bracketTree.js),
// σχέδιο docs/plan-knockout-b-2026-12-08.md. With IMPORT=<export.json>
// (Export All Data), also every bracket of every real import.
import fs from "node:fs";
import { drawBracket, matchStates, setKnockoutResult, THIRD_ID } from "../../src/lib/knockout.js";
import { bracketNodesFromKnockout, treeStartRounds, defaultTreeStart } from "../../src/lib/knockoutTree.js";
import { bracketNodesFromImport } from "../../src/lib/bracketTree.js";
import { UI } from "../../src/config/i18nUi.js";

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log("  ✓", m); } else { fail++; console.log("  ✗", m); } };
let seed = 11;
const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const L = UI.el;
const ids = (n) => Array.from({ length: n }, (_, i) => `p${String(i).padStart(3, "0")}`);
const nameOf = (id) => `Π${id}`;
const LENS = { base: 7, qf: 9, sf: 11, final: 13 };

console.log("1. Ταμπλό 4/8/16/128 με bye — κόμβοι, γονείς/παιδιά, αναμονή, μικρός τελικός");
for (const n of [4, 5, 8, 13, 16, 100, 128]) {
  const ko = drawBracket(ids(n), LENS, rnd);
  const t = bracketNodesFromKnockout(ko, nameOf, L);
  const perCol = t.columns.map((_, c) => t.nodes.filter((nd) => nd.col === c && nd.id !== THIRD_ID).length);
  const want = t.columns.map((_, c) => ko.size / 2 ** (c + 1));
  ok(JSON.stringify(perCol) === JSON.stringify(want), `n=${n}: κόμβοι ανά στήλη ${perCol.join("/")}`);
  const byId = Object.fromEntries(t.nodes.map((nd) => [nd.id, nd]));
  const linksOk = t.nodes.every((nd) => nd.children.every((c) => byId[c] && byId[c].col === nd.col - 1) && (nd.col === 0 || nd.id === THIRD_ID || nd.children.length === 2));
  ok(linksOk, `n=${n}: κάθε κόμβος μετά τον 1ο γύρο έχει δύο παιδιά στην προηγούμενη στήλη`);
  const yOk = t.nodes.every((nd) => nd.children.length === 0 || Math.abs(nd.y - (byId[nd.children[0]].y + byId[nd.children[1]].y) / 2) < 1e-9);
  ok(yOk, `n=${n}: θέση γονέα = μέσος όρος των παιδιών`);
  const third = byId[THIRD_ID];
  const fin = byId[`r${ko.rounds}m1`];
  ok(third && third.col === fin.col && third.y > fin.y && third.children.length === 0 && /Μικρός τελικός · 11/.test(third.caption), `n=${n}: μικρός τελικός κάτω από τον τελικό («${third && third.caption}»)`);
  ok(t.rows >= Math.ceil(third.y + 1) && t.rows >= ko.size / 2, `n=${n}: ύψος ${t.rows} σειρές`);
  const r2 = t.nodes.filter((nd) => nd.col === 1 && nd.id !== THIRD_ID);
  const st = matchStates(ko);
  const waitingOk = r2.every((nd) => nd.sides.every((sd, i) => {
    const s = st[nd.id][i === 0 ? "s1" : "s2"];
    if (s === "pending") return sd.muted && sd.key === null && sd.label === L.koWaitingFor(i === 0 ? 2 * Number(nd.id.split("m")[1]) - 1 : 2 * Number(nd.id.split("m")[1]));
    return sd.key === s;
  }));
  ok(waitingOk, `n=${n}: 2ος γύρος — «Νικητής Αx» όπου εκκρεμεί, ο παίκτης όπου πέρασε με bye`);
  const byes = t.nodes.filter((nd) => nd.col === 0 && nd.sides.some((sd) => sd.label === "—"));
  ok(byes.length === ko.size - n, `n=${n}: ${byes.length} bye με «—»`);
  ok(t.nodes.filter((nd) => nd.col === 0).every((nd) => nd.status !== "ready" || nd.sides.every((sd) => sd.key)), `n=${n}: οι αγώνες «ready» έχουν δύο παίκτες`);
  ok(t.columns[t.columns.length - 1].label === `${L.koFinal} · 13` && (ko.rounds < 2 || t.columns[t.columns.length - 2].label === `${L.koSF} · 11`), `n=${n}: στήλες «${t.columns.map((c) => c.label).join(" | ")}»`);
}

console.log("2. Αποτελέσματα: νικητής, Α.Α., διπλή Α.Α.");
{
  let ko = drawBracket(ids(8), LENS, rnd);
  const m1 = ko.matches.find((m) => m.id === "r1m1");
  ko = setKnockoutResult(ko, "r1m1", { winnerId: m1.p1, loserId: m1.p2, method: "normal" });
  const m2 = ko.matches.find((m) => m.id === "r1m2");
  ko = setKnockoutResult(ko, "r1m2", { winnerId: m2.p2, loserId: m2.p1, method: "retirement" });
  const m3 = ko.matches.find((m) => m.id === "r1m3");
  ko = setKnockoutResult(ko, "r1m3", { winnerId: null, loserId: null, method: "double_retirement" });
  const t = bracketNodesFromKnockout(ko, nameOf, L);
  const by = Object.fromEntries(t.nodes.map((nd) => [nd.id, nd]));
  ok(by.r1m1.sides[0].win && !by.r1m1.sides[1].win && by.r1m1.sides[1].score === "", "κανονική νίκη: νικητής έντονος");
  ok(by.r1m2.sides[1].win && by.r1m2.sides[0].score === "Α.Α.", "Α.Α. στον ηττημένο");
  ok(by.r1m3.sides.every((sd) => sd.score === "Α.Α." && !sd.win), "διπλή Α.Α.: «Α.Α.» και στους δύο");
  ok(by.r2m1.status === "ready" && by.r2m1.sides[0].key === m1.p1 && by.r2m1.sides[1].key === m2.p2, "ο αγώνας με δύο γνωστούς είναι «ready» (πλαίσιο)");
  ok(by.r2m2.sides[0].label === "—" && by.r2m2.sides[1].muted, "μετά από διπλή Α.Α. «—» στη θέση του");
  ok(by[THIRD_ID].sides.every((sd) => sd.label.startsWith("Ηττημένος ημιτελικού")), "μικρός τελικός σε αναμονή: «Ηττημένος ημιτελικού N»");
}

console.log("3. «Από: …» (ταμπλό ≥ 4 γύρων)");
{
  const ko8 = drawBracket(ids(8), LENS, rnd);
  ok(treeStartRounds(ko8).length === 0, "8 παίκτες: χωρίς καρτέλες «Από»");
  const ko = drawBracket(ids(30), LENS, rnd);
  ok(JSON.stringify(treeStartRounds(ko)) === "[1,2,3,4]", "32: Από γύρο 1–4 (μέχρι ημιτελικούς)");
  const t = bracketNodesFromKnockout(ko, nameOf, L, 3);
  ok(t.columns.length === 3 && t.nodes.filter((nd) => nd.col === 0).length === 4 && t.nodes.filter((nd) => nd.col === 0).every((nd) => nd.children.length === 0), "από τους προημιτελικούς: 3 στήλες, 4 φύλλα");
  ok(JSON.stringify(t.nodes.filter((nd) => nd.col === 0).map((nd) => nd.y)) === "[0,1,2,3]", "φύλλα ανά σειρά");
  ok(defaultTreeStart(ko, 2, false) === 2 && defaultTreeStart(ko, 5, false) === 4 && defaultTreeStart(ko, 5, true) === 3, "προεπιλογή κινητού: τρέχων γύρος (≤ ημιτελικοί), προημιτελικοί στο τέλος");
}

/* ---- the old renderBracketTree (App.jsx before 2026-12-08.03), layout only ---- */
function oldTree(doc, bracketId, short) {
  const all = [...(doc.matches || [])].sort((a, b) => (a.slot ?? a.round) - (b.slot ?? b.round));
  const idx = new Map(all.map((m, i) => [m, i]));
  const prevOf = (m, name) => { for (let i = idx.get(m) - 1; i >= 0; i--) { const x = all[i]; if (x.p1 === name || x.p2 === name) return x; } return null; };
  const inB = all.filter((m) => (m.bracket || "main") === bracketId);
  if (inB.length === 0) return null;
  const rounds = [...new Set(inB.map((m) => m.round))].sort((a, b) => a - b);
  const finalMatch = inB.filter((m) => m.round === rounds[rounds.length - 1]).slice(-1)[0];
  const COLW = 250, ROWH = 62;
  const nodes = [];
  let leaf = 0;
  const visit = (m) => {
    const sides = [m.p1, m.p2].map((name) => {
      const pm = name ? prevOf(m, name) : null;
      if (pm && (pm.bracket || "main") === bracketId && pm.winner === name) return { name, child: pm };
      let tag = "", title = "";
      if (pm) { tag = pm.winner === name ? `Ν${pm.match}` : `↓${pm.match}`; title = pm.winner === name ? `Νικητής αγώνα ${pm.match}` : `Χαμένος αγώνα ${pm.match}`; }
      else if (doc.seats && doc.seats[name]) { tag = doc.seats[name]; title = `Θέση πίνακα ${doc.seats[name]}`; }
      return { name, tag, title };
    });
    const kids = sides.filter((sd) => sd.child).map((sd) => visit(sd.child));
    const y = kids.length === 0 ? leaf++ * ROWH : kids.reduce((a, k) => a + k.y, 0) / kids.length;
    const node = { m, sides, y, x: rounds.indexOf(m.round) * COLW, kids };
    nodes.push(node);
    return node;
  };
  visit(finalMatch);
  const scoreOf = (m, n) => { if (m.method === "retirement") return m.winner === n ? "" : "α.α."; const s = n === m.p1 ? m.score1 : m.score2; return s == null ? "" : `${s}${m.scoreRecorded === false ? "*" : ""}`; };
  return {
    height: Math.max(leaf, 1) * ROWH + 30,
    cols: rounds.map((r) => (inB.find((m) => m.round === r && m.roundLabel) || {}).roundLabel || `Γύρος ${r}`),
    nodes: nodes.map((nd) => ({ id: String(nd.m.match), x: nd.x, y: nd.y, kids: nd.kids.map((k) => String(k.m.match)), sides: nd.sides.map((sd) => [sd.name, short(sd.name), sd.tag || "", sd.title || "", scoreOf(nd.m, sd.name), nd.m.winner === sd.name]) })),
  };
}
const viaNew = (doc, b, short) => {
  const t = bracketNodesFromImport(doc, b, short);
  if (!t) return null;
  return {
    height: t.rows * 62 + 30,
    cols: t.columns.map((c) => c.label),
    nodes: t.nodes.map((nd) => ({ id: nd.id, x: nd.col * 250, y: nd.y * 62, kids: nd.children, sides: nd.sides.map((sd) => [sd.key, sd.label, sd.tag, sd.tagTitle, sd.score, sd.win]) })),
  };
};

console.log("4. Εισαγόμενα: ίδιοι κόμβοι με την παλιά renderBracketTree");
{
  // Synthetic double elimination: main 8 players + consolation with losers.
  const P = ids(8).map((x) => `Name ${x}`);
  const ms = [];
  let no = 0;
  const add = (bracket, round, roundLabel, p1, p2, w, extra = {}) => { no++; ms.push({ bracket, round, roundLabel, slot: no, match: no, p1, p2, winner: w, score1: w === p1 ? 7 : 3, score2: w === p2 ? 7 : 4, method: "normal", ...extra }); return w; };
  const r1 = [0, 2, 4, 6].map((i) => add("main", 1, "Α' γύρος", P[i], P[i + 1], P[i + (i % 4 === 0 ? 0 : 1)]));
  const r1l = [0, 2, 4, 6].map((i, k) => (r1[k] === P[i] ? P[i + 1] : P[i]));
  const s1 = add("main", 2, "Ημιτελικοί", r1[0], r1[1], r1[1], { method: "retirement" });
  const s2 = add("main", 2, "Ημιτελικοί", r1[2], r1[3], r1[2], { scoreRecorded: false });
  add("main", 3, null, s1, s2, s1);
  const c1 = add("cons", 1, "Παρηγορητικός", r1l[0], r1l[1], r1l[0]);
  const c2 = add("cons", 1, "Παρηγορητικός", r1l[2], r1l[3], r1l[3]);
  add("cons", 2, "Τελικός παρηγ.", c1, c2, c2);
  const doc = { matches: ms, seats: Object.fromEntries(P.map((p, i) => [p, `Κ${i + 1}`])), personMap: { [P[0]]: "pl_x" } };
  const short = (n) => (n === P[0] ? "Μητρώο Χ" : n);
  for (const b of ["main", "cons"]) {
    const a = JSON.stringify(oldTree(doc, b, short));
    const c = JSON.stringify(viaNew(doc, b, short));
    ok(a === c, `πίνακας «${b}»: πανομοιότυπο (${oldTree(doc, b, short).nodes.length} κόμβοι)`);
  }
  ok(viaNew(doc, "none", short) === null, "πίνακας χωρίς αγώνες → τίποτα");
  if (process.env.IMPORT) {
    const data = JSON.parse(fs.readFileSync(process.env.IMPORT, "utf8"));
    const docs = [];
    const walk = (o) => { if (!o || typeof o !== "object") return; if (Array.isArray(o.matches) && Array.isArray(o.brackets)) { docs.push(o); return; } Object.values(o).forEach(walk); };
    walk(data);
    let same = 0, all = 0;
    docs.forEach((d) => (d.brackets || []).forEach((br) => {
      const b = typeof br === "string" ? br : br.id;
      all++;
      if (JSON.stringify(oldTree(d, b, (n) => n)) === JSON.stringify(viaNew(d, b, (n) => n))) same++;
    }));
    ok(same === all, `πραγματικές εισαγωγές: ${same}/${all} πίνακες πανομοιότυποι`);
  }
}

console.log(`\n${pass} ✓, ${fail} ✗`);
process.exit(fail ? 1 : 0);
