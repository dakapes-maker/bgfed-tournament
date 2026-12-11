// Build 2026-12-11.02 — run: node docs/tests/season-ruleset-2027-2026-12-11.test.mjs
// Κανονισμός Βαθμολογίας 2027 (σχέδιο docs/plan-season-rules-2027-2026-12-11.md).
// Προαιρετικά: REAL=<Export All Data .json> → σύγκριση της σεζόν 2026 με την παλιά λογική.
import { readFileSync } from "node:fs";
import { computeSeasonStandings, fullTieMethod, staleTieOrders, storedRules, rulesetOf, standingsOptions } from "../../src/lib/seasons.js";
import { withTieOrder, withoutTieOrder } from "../../src/lib/seasonTieOrder.js";
import { displayNameFor } from "../../src/lib/persons.js";

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log("  ✓", m); } else { fail++; console.log("  ✗", m); } };

// ---- Αντίγραφο του computeSeasonStandings πριν από το build 2026-12-11.02 ----
const ratio = (w, m) => (m > 0 ? w / m : null);
const entryPct = (e) => ratio(e.wins ?? e.basePoints ?? e.points ?? 0, e.matches ?? 0);
function oldComputeSeasonStandings(season, bestOf, headToHead = null, completionBonus = 0) {
  const cb = Math.max(0, Math.round(Number(completionBonus) || 0));
  // Σ1: the name shown is the person's CURRENT name in the registry (the
  // stored copy may be older, e.g. after a rename) — no Recompute needed.
  const rows = Object.entries(season.players)
    .map(([key, p]) => {
      const entries = Object.entries(p.entries).map(([tid, e]) => {
        const bonus = cb > 0 && e.allRounds ? cb : 0;
        return { tournamentId: tid, ...e, basePoints: e.points, bonus, points: e.points + bonus };
      });
      // Best N: on equal points, the tournament with the higher win % and
      // then the more recent one counts (deterministic, in the player's favour).
      const sorted = [...entries].sort((a, b) =>
        b.points - a.points
        || (entryPct(b) ?? -1) - (entryPct(a) ?? -1)
        || String(b.date || "").localeCompare(String(a.date || "")));
      const counted = sorted.slice(0, bestOf);
      const countedIds = new Set(counted.map((e) => e.tournamentId));
      const total = counted.reduce((s, e) => s + e.points, 0);
      const sumAll = entries.reduce((s, e) => s + e.points, 0);
      const bonusPoints = counted.reduce((s, e) => s + e.bonus, 0);
      const normalWinsOnly = entries.reduce((s, e) => s + (e.wins ?? e.basePoints ?? e.points ?? 0), 0);
      const totalMatches = entries.reduce((s, e) => s + (e.matches ?? 0), 0);
      // % = regular wins ÷ total matches (the same numbers already shown in
      // the Wins and Matches columns). A player who retires still has that
      // match counted against them in Matches, so it drags their % down —
      // deliberately, so retiring isn't "free" for the percentage.
      const pctExact = ratio(normalWinsOnly, totalMatches);
      const pct = pctExact !== null ? Math.round(pctExact * 1000) / 10 : null;
      const bestWins = counted.reduce((s, e) => s + (e.wins ?? e.basePoints ?? e.points ?? 0), 0);
      const bestMatches = counted.reduce((s, e) => s + (e.matches ?? 0), 0);
      const pctBestExact = ratio(bestWins, bestMatches);
      const pctBest = pctBestExact !== null ? Math.round(pctBestExact * 1000) / 10 : null;
      return {
        key, name: displayNameFor(key, p.name), entries: sorted, countedIds, total, sumAll, bonusPoints,
        totalWins: normalWinsOnly, totalMatches, pct, pctExact, pctBest, pctBestExact, eventsPlayed: entries.length, tie: null,
      };
    });

  // Criteria 1–3: the first that tells a and b apart (> 0: a ahead), else 0.
  const crit = [
    (a, b) => b.sumAll - a.sumAll,
    (a, b) => (b.pctExact ?? -1) - (a.pctExact ?? -1),
    (a, b) => (b.pctBestExact ?? -1) - (a.pctBestExact ?? -1),
  ];
  const firstDiff = (a, b) => {
    for (let i = 0; i < crit.length; i++) {
      const d = crit[i](a, b);
      if (d !== 0) return { by: i + 1, d };
    }
    return null;
  };
  const byName = (a, b) => a.name.localeCompare(b.name, "el");

  const out = [];
  const byTotal = {};
  rows.forEach((r) => { (byTotal[r.total] = byTotal[r.total] || []).push(r); });
  Object.keys(byTotal).map(Number).sort((a, b) => b - a).forEach((total) => {
    const group = byTotal[total].sort((a, b) => (firstDiff(a, b)?.d ?? 0) || byName(a, b));
    // Players still level after 1–3: head-to-head only for exactly two.
    const sub = [];
    group.forEach((r) => {
      const last = sub[sub.length - 1];
      if (last && !firstDiff(last[0], r)) last.push(r);
      else sub.push([r]);
    });
    const h2h = new Map(); // row → { winsA (its own), winsB (the other's) }
    sub.forEach((s) => {
      if (s.length !== 2 || !headToHead) return;
      const [a, b] = s;
      const { winsA, winsB } = headToHead(a.key, b.key);
      h2h.set(a, { own: winsA, other: winsB });
      h2h.set(b, { own: winsB, other: winsA });
      if (winsB > winsA) s.reverse();
    });
    const ordered = sub.flat();
    if (ordered.length > 1) {
      const compare = (r, o, sideAbove) => {
        const f = firstDiff(r, o);
        const values = { sumAll: [r.sumAll, o.sumAll], pct: [r.pctExact, o.pctExact], pctBest: [r.pctBestExact, o.pctBestExact] };
        if (f) return { name: o.name, ahead: !sideAbove, decidedBy: f.by, values };
        const hh = h2h.get(r);
        if (hh && hh.own !== hh.other) return { name: o.name, ahead: hh.own > hh.other, decidedBy: 4, values: { ...values, h2h: [hh.own, hh.other] } };
        return { name: o.name, ahead: null, decidedBy: "full", values, h2hApplies: sub.find((s) => s.includes(r)).length === 2 };
      };
      ordered.forEach((r, i) => {
        const above = i > 0 ? compare(r, ordered[i - 1], true) : null;
        const below = i < ordered.length - 1 ? compare(r, ordered[i + 1], false) : null;
        r.tie = {
          withNames: ordered.filter((o) => o !== r).map((o) => o.name),
          decidedBy: (below || above).decidedBy,
          detail: { above, below },
        };
      });
    }
    out.push(...ordered);
  });
  return out;
}
// ------------------------------------------------------------------------------

const NUM_TO_KEY = { 1: "sumAll", 2: "pct", 3: "pctBest", 4: "h2h", full: "full" };
const normTie = (t, mapNum) => {
  if (!t) return null;
  const c = (x) => x && ({ ...x, decidedBy: mapNum ? NUM_TO_KEY[x.decidedBy] : x.decidedBy });
  return JSON.stringify({ withNames: t.withNames, decidedBy: mapNum ? NUM_TO_KEY[t.decidedBy] : t.decidedBy, detail: { above: c(t.detail.above), below: c(t.detail.below) } });
};
const sameAsOld = (season, bestOf, h2h, bonus, opts) => {
  const a = oldComputeSeasonStandings(season, bestOf, h2h, bonus);
  const b = opts === undefined ? computeSeasonStandings(season, bestOf, h2h, bonus) : computeSeasonStandings(season, bestOf, h2h, bonus, opts);
  if (a.length !== b.length) return false;
  return a.every((r, i) => r.key === b[i].key && r.total === b[i].total && normTie(r.tie, true) === normTie(b[i].tie, false));
};

let seed = 12345;
const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const ri = (n) => Math.floor(rnd() * n);
function randomSeason() {
  const players = {};
  const n = 3 + ri(25);
  const events = 1 + ri(8);
  for (let i = 0; i < n; i++) {
    const entries = {};
    for (let t = 0; t < events; t++) {
      if (rnd() < 0.3) continue;
      const matches = 2 + ri(3);
      const wins = ri(matches + 1);
      const bye = rnd() < 0.15 ? 1 : 0;
      entries["t" + t] = { tournamentName: "T" + t, date: "2026-0" + (1 + (t % 9)) + "-01", points: wins + bye, wins, matches, aa: 0, bye, normalMatches: matches, allRounds: rnd() < 0.5 };
    }
    if (Object.keys(entries).length) players["p" + i] = { name: "Παίκτης " + i, entries };
  }
  return { players };
}
const randomH2h = () => { const memo = {}; return (a, b) => { const k = [a, b].sort().join("|"); if (!memo[k]) memo[k] = [ri(3), ri(3)]; const [x, y] = memo[k]; return a < b ? { winsA: x, winsB: y } : { winsA: y, winsB: x }; }; };

console.log("α. ruleset 2026 / χωρίς opts = πανομοιότυπο με την παλιά λογική");
let same0 = 0, same26 = 0, same26z = 0, tied = 0;
for (let k = 0; k < 1000; k++) {
  const season = randomSeason();
  const bestOf = 1 + ri(6);
  const h2h = rnd() < 0.7 ? randomH2h() : null;
  const bonus = rnd() < 0.3 ? 1 : 0;
  if (sameAsOld(season, bestOf, h2h, bonus)) same0++;
  if (sameAsOld(season, bestOf, h2h, bonus, { ruleset: "2026" })) same26++;
  // Με αποθηκευμένη σειρά μπαράζ: στο 2026 αγνοείται.
  if (sameAsOld(season, bestOf, h2h, bonus, { ruleset: "2026", qualCutoff: 5, tieOrder: [{ keys: Object.keys(season.players).reverse(), method: "playoff" }] })) same26z++;
  if (computeSeasonStandings(season, bestOf, h2h, bonus).some((r) => r.tie)) tied++;
}
ok(same0 === 1000, `χωρίς opts: ${same0}/1000 ίδια (σειρά + tie)`);
ok(same26 === 1000, `ruleset "2026": ${same26}/1000 ίδια`);
ok(same26z === 1000, `ruleset "2026" με tieOrder/qualCutoff: ${same26z}/1000 ίδια (αγνοούνται)`);
ok(tied > 500, `οι τυχαίες σεζόν έχουν ισοβαθμίες (${tied}/1000)`);
ok(rulesetOf({}) === "2026" && rulesetOf({ ruleset: "2027" }) === "2027" && rulesetOf(null) === "2026", "rulesetOf: απουσία = 2026");
ok(!("ruleset" in storedRules({ bestOf: 12, cutoffR32: 5, cutoffR48: 16, qualZones: true }, "x")) && !("ruleset" in storedRules({ bestOf: 12, ruleset: "2026" }, "x")), "storedRules: 2026 δεν γράφεται");
ok(storedRules({ bestOf: 12, ruleset: "2027" }, "x").ruleset === "2027", "storedRules: 2027 γράφεται");
const so = standingsOptions({ seasonRules: { 2027: { bestOf: 10, cutoffR32: 5, cutoffR48: 16, qualZones: true, ruleset: "2027" } }, seasonTieOrder: { 2027: [{ keys: ["a"] }] } }, 2027);
ok(so.ruleset === "2027" && so.qualCutoff === 16 && so.tieOrder.length === 1, "standingsOptions: ruleset, όριο, καταχωρίσεις");
ok(standingsOptions({}, 2026).ruleset === "2026" && standingsOptions({ seasonRules: { 100003: { bestOf: 8, qualZones: false } } }, 100003).qualCutoff === null, "standingsOptions: χωρίς ζώνες → χωρίς όριο");

if (process.env.REAL) {
  const data = JSON.parse(readFileSync(process.env.REAL, "utf8"));
  const seasons = data.seasons || data.seasonStandings || {};
  const s26 = seasons["2026"] || seasons[2026];
  if (s26) {
    const bestOf = (data.sysState && data.sysState.seasonRules && data.sysState.seasonRules["2026"] && data.sysState.seasonRules["2026"].bestOf) || 12;
    ok(sameAsOld(s26, bestOf, null, 0) && sameAsOld(s26, bestOf, null, 0, { ruleset: "2026" }), `πραγματική σεζόν 2026 (${Object.keys(s26.players).length} παίκτες): ίδια`);
  } else console.log("  (REAL: δεν βρέθηκε σεζόν 2026 στο αρχείο)");
}

const E = (points, wins, matches, date = "2027-01-01") => ({ tournamentName: date, date, points, wins, matches, aa: 0, bye: points - wins, normalMatches: matches });
const evs = (list) => Object.fromEntries(list.map((e, i) => ["t" + i, { ...e, date: "2027-01-" + String(i + 1).padStart(2, "0") }]));

console.log("β. 2027: ποσοστό πριν από το σύνολο βαθμών");
// Α: 10 τουρνουά, 30 βαθμοί, 30/50 νίκες. Β: 12 τουρνουά, 30 στα 10, 33/60.
const A = evs(Array.from({ length: 10 }, () => E(3, 3, 5)));
const B = evs([...Array.from({ length: 10 }, () => E(3, 3, 5)), E(2, 2, 5), E(1, 1, 5)]);
const sAB = { players: { b: { name: "Β", entries: B }, a: { name: "Α", entries: A } } };
let rows = computeSeasonStandings(sAB, 10, null, 0, { ruleset: "2027" });
ok(rows[0].key === "a" && rows[0].tie.decidedBy === "pct", "2027: Α (60%) πριν από Β (55%), κριτήριο pct");
rows = computeSeasonStandings(sAB, 10, null, 0);
ok(rows[0].key === "b" && rows[0].tie.decidedBy === "sumAll", "2026: Β (33 σύνολο) πριν από Α — όπως πριν");
const sPB = { players: { a: { name: "Α", entries: evs([E(3, 3, 4), E(1, 1, 4)]) }, b: { name: "Β", entries: evs([E(3, 3, 6), E(1, 1, 2)]) } } };
rows = computeSeasonStandings(sPB, 1, null, 0, { ruleset: "2027" });
ok(rows[0].key === "a" && rows[0].tie.decidedBy === "pctBest", "2027: ίσο % σε όλα → % στα καλύτερα");
const sSum = { players: { a: { name: "Α", entries: evs([E(2, 2, 4), E(2, 2, 4), E(0, 0, 0)]) }, b: { name: "Β", entries: evs([E(2, 2, 4), E(2, 2, 4)]) } } };
sSum.players.a.entries.t2 = { ...E(1, 0, 0), bye: 1, date: "2027-01-03" };
rows = computeSeasonStandings(sSum, 2, null, 0, { ruleset: "2027" });
ok(rows[0].key === "a" && rows[0].tie.decidedBy === "sumAll", "2027: ίσα ποσοστά → σύνολο βαθμών (bye)");

console.log("γ. 2027: πλήρης ισοβαθμία → μπαράζ / κλήρωση / πλήρης");
ok(fullTieMethod(1, 2, 16) === "playoff" && fullTieMethod(7, 9, 16) === "draw" && fullTieMethod(15, 17, 16) === "playoff" && fullTieMethod(20, 21, 16) === null, "fullTieMethod: 1–2 μπαράζ, 7–9 κλήρωση, 15–17 μπαράζ, 20–21 πλήρης");
ok(fullTieMethod(16, 16, 16) === "playoff" && fullTieMethod(2, 15, 16) === "draw" && fullTieMethod(3, 4, null) === null && fullTieMethod(1, 3, null) === "playoff", "fullTieMethod: όρια και χωρίς ζώνες");
// 22 παίκτες με φθίνοντες βαθμούς· ομάδες ίσων: 1–2, 7–9, 15–17, 20–21.
const pts = [20, 20, 18, 17, 16, 15, 12, 12, 12, 11, 10, 9, 8, 7, 5, 5, 5, 4, 3, 2, 2, 1];
const big = { players: {} };
pts.forEach((p, i) => { big.players["k" + String(i).padStart(2, "0")] = { name: "Π" + String(i).padStart(2, "0"), entries: { t0: E(p, p, 30) } }; });
const tOf = (rs, pos) => rs[pos - 1].tie;
rows = computeSeasonStandings(big, 10, null, 0, { ruleset: "2027", qualCutoff: 16 });
ok(tOf(rows, 1).decidedBy === "full" && tOf(rows, 1).detail.below.settleBy === "playoff" && tOf(rows, 1).group.method === "playoff", "θέσεις 1–2 → μπαράζ (εκκρεμεί)");
ok(tOf(rows, 8).group.method === "draw" && tOf(rows, 8).group.from === 7 && tOf(rows, 8).group.to === 9, "θέσεις 7–9 → κλήρωση");
ok(tOf(rows, 15).group.method === "playoff" && tOf(rows, 17).group.from === 15, "θέσεις 15–17 → μπαράζ");
ok(tOf(rows, 20).decidedBy === "full" && !tOf(rows, 20).group && !tOf(rows, 20).detail.below.settleBy, "θέσεις 20–21 → πλήρης ισοβαθμία");
// Δύο παίκτες ισόβαθμοι που κρίνονται στα μεταξύ τους: όχι μπαράζ.
rows = computeSeasonStandings(big, 10, (a, b) => (a === "k01" ? { winsA: 1, winsB: 0 } : b === "k01" ? { winsA: 0, winsB: 1 } : { winsA: 0, winsB: 0 }), 0, { ruleset: "2027", qualCutoff: 16 });
ok(rows[0].key === "k01" && rows[0].tie.decidedBy === "h2h" && !rows[0].tie.group, "1–2 κρίνονται στα μεταξύ τους → χωρίς μπαράζ");

console.log("δ. καταχώριση μόνο σε ίδιο σύνολο παικτών");
const order = withTieOrder({}, 2027, ["k08", "k06", "k07"], "draw", "2027-06-01T10:00:00Z");
rows = computeSeasonStandings(big, 10, null, 0, { ruleset: "2027", qualCutoff: 16, tieOrder: order[2027] });
ok(rows[6].key === "k08" && rows[7].key === "k06" && rows[8].key === "k07", "η σειρά της κλήρωσης εφαρμόζεται (7–9)");
ok(rows[6].tie.decidedBy === "draw" && rows[6].tie.detail.below.ahead === true && rows[7].tie.detail.above.ahead === false && rows[6].tie.group.applied, "decidedBy draw, Μπροστά/Πίσω");
ok(staleTieOrders(rows, order[2027]).length === 0, "καμία παλιά καταχώριση");
const big2 = JSON.parse(JSON.stringify(big));
big2.players.k09.entries.t0 = E(12, 12, 30); // τέταρτος στην ισοβαθμία των 12
rows = computeSeasonStandings(big2, 10, null, 0, { ruleset: "2027", qualCutoff: 16, tieOrder: order[2027] });
ok(rows[6].key === "k06" && !rows[6].tie.group.applied, "άλλο σύνολο (4 παίκτες) → αγνοείται");
ok(staleTieOrders(rows, order[2027]).length === 1, "… και φαίνεται ως παλιά καταχώριση");
ok(computeSeasonStandings(big, 10, null, 0, { ruleset: "2027", qualCutoff: 16, tieOrder: [{ keys: ["k06", "k07"], method: "draw" }] })[6].key === "k06", "υποσύνολο → αγνοείται");
const o2 = withTieOrder(order, 2027, ["k07", "k06", "k08"], "draw");
ok(o2[2027].length === 1 && o2[2027][0].keys[0] === "k07", "withTieOrder: αντικαθιστά την ίδια ομάδα");
ok(!(2027 in withoutTieOrder(o2, 2027, ["k06", "k07", "k08"])), "withoutTieOrder: αφαιρεί (και τη σεζόν όταν αδειάσει)");

console.log(`\n${pass} ✓, ${fail} ✗`);
process.exit(fail ? 1 : 0);
