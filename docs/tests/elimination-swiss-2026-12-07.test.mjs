// Build 2026-12-07.04 — run: node docs/tests/elimination-swiss-2026-12-07.test.mjs
// «Swiss με αποκλεισμό μετά από N ήττες» (lib/elimination.js + sortStandings).
// Optional: REAL=1 also compares the standings of real finished Premier League
// tournaments (public Firestore read) with the main-branch sortStandings,
// given as OLD_SWISS=<path to a copy of the old lib/swiss.js>.
import { generatePairings, replayPlayersFromHistory, sortStandings, computeTiebreaks } from "../../src/lib/swiss.js";
import { eliminationState, pairingPool, tournamentEndsAfterRound, loadedTotalRounds, cleanEliminateAfter } from "../../src/lib/elimination.js";

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log("  ✓", m); } else { fail++; console.log("  ✗", m); } };

// Seeded Math.random (generatePairings shuffles with it).
let seed = 1;
const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
Math.random = rnd;

const mkPlayers = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `Π${String(i).padStart(2, "0")}`, wins: 0, opponents: [], hadBye: false, withdrawn: false, withdrawnRound: null, excludedFromTournament: false, matchLog: [] }));

/** Plays a whole elimination tournament with random results. pRet/pDouble =
 * chance of a retirement / a double retirement. Returns { base, history,
 * players, rounds, violations }. */
function play(n, N, { limit = 0, pRet = 0, pDouble = 0, maxRounds = 60 } = {}) {
  const base = mkPlayers(n);
  let players = base;
  const history = [];
  const violations = [];
  for (let round = 1; round <= maxRounds; round++) {
    const st = eliminationState(players, N);
    const pool = pairingPool(players, N);
    if (pool.some((p) => !st[p.id].active)) violations.push(`R${round}: eliminated in pool`);
    const pairing = generatePairings(pool, round);
    const ids = [...pairing.pairs.flatMap((pr) => [pr.p1, pr.p2]), pairing.bye].filter(Boolean);
    if (ids.some((id) => !st[id].active)) violations.push(`R${round}: eliminated paired`);
    if (new Set(ids).size !== pool.length || ids.length !== pool.length) violations.push(`R${round}: pool not covered`);
    if (pairing.bye) {
      const b = players.find((p) => p.id === pairing.bye);
      if (b.hadBye && pool.some((p) => !p.hadBye && p.id !== b.id)) violations.push(`R${round}: second bye while another candidate had none`);
    }
    pairing.pairs.forEach((pr) => {
      const x = rnd();
      if (x < pDouble) pr.result = { winnerId: null, loserId: null, method: "double_retirement" };
      else {
        const [w, l] = rnd() < 0.5 ? [pr.p1, pr.p2] : [pr.p2, pr.p1];
        pr.result = { winnerId: w, loserId: l, method: x < pDouble + pRet ? "retirement" : "normal" };
      }
    });
    history.push({ round, pairs: pairing.pairs, bye: pairing.bye });
    players = replayPlayersFromHistory(base, history);
    if (tournamentEndsAfterRound({ n: N, totalRounds: limit, round, playersAfter: players })) return { base, history, players, rounds: round, violations };
  }
  violations.push("did not end");
  return { base, history, players, rounds: maxRounds, violations };
}
const activeOf = (players, N) => Object.values(eliminationState(players, N)).filter((e) => e.active).length;

console.log("1. N = 1, 16 παίκτες");
for (let t = 0; t < 50; t++) {
  const r = play(16, 1);
  if (t === 0) {
    ok(r.rounds === 4, `4 γύροι (${r.rounds})`);
    ok(activeOf(r.players, 1) === 1, "ένας νικητής");
    const rows = sortStandings(r.players, undefined, eliminationState(r.players, 1));
    ok(rows[0].elim.active && rows[0].rank === 1 && !rows[0].shared, "ο νικητής 1ος");
    ok(rows.slice(1).every((x) => !x.elim.active), "όλοι οι άλλοι αποκλεισμένοι");
    ok(rows[1].elim.eliminatedRound === 4 && rows[1].rank === 2, "ο φιναλίστ 2ος (αποκλ. Γ4)");
  }
  if (r.violations.length || r.rounds !== 4 || activeOf(r.players, 1) !== 1) { ok(false, `τουρνουά ${t}: ${r.violations.join("; ")} rounds=${r.rounds}`); break; }
  if (t === 49) ok(true, "50 τυχαία τουρνουά: πάντα 4 γύροι, ένας νικητής, κανείς αποκλεισμένος σε κλήρωση");
}

console.log("2. N = 1, 13 παίκτες (bye)");
{
  let good = true;
  for (let t = 0; t < 100 && good; t++) {
    const r = play(13, 1);
    if (r.violations.length || activeOf(r.players, 1) !== 1 || r.rounds !== 4) { good = false; ok(false, `τουρνουά ${t}: ${r.violations.join("; ")} rounds=${r.rounds}`); }
  }
  if (good) ok(true, "100 τουρνουά: 4 γύροι, ένας νικητής, bye μόνο σε ενεργούς");
}

console.log("3. N = 3, 20 παίκτες (με Α.Α. και διπλές Α.Α.)");
{
  let good = true, maxR = 0;
  for (let t = 0; t < 300 && good; t++) {
    const r = play(20, 3, { pRet: 0.05, pDouble: 0.03 });
    maxR = Math.max(maxR, r.rounds);
    if (r.violations.length || activeOf(r.players, 3) > 1) { good = false; ok(false, `τουρνουά ${t}: ${r.violations.join("; ")}`); }
    // every eliminated player has exactly 3 losses (never played after)
    const st = eliminationState(r.players, 3);
    r.players.forEach((p) => {
      const e = st[p.id];
      if (!e.active && e.losses !== 3) { good = false; ok(false, `τουρνουά ${t}: ${p.name} με ${e.losses} ήττες`); }
      if (!e.active && p.matchLog.some((m) => m.round > e.eliminatedRound)) { good = false; ok(false, `τουρνουά ${t}: ${p.name} έπαιξε μετά τον αποκλεισμό`); }
    });
  }
  if (good) ok(true, `300 τουρνουά: τερματίζουν (έως ${maxR} γύροι), αποκλεισμένοι ποτέ ξανά, δεύτερο bye μόνο χωρίς άλλον υποψήφιο, ≤ 1 στο τέλος`);
}

console.log("4. Όριο γύρων");
{
  const r = play(20, 3, { limit: 3 });
  ok(r.rounds === 3 && activeOf(r.players, 3) > 1, `σταματά στον 3ο γύρο με ${activeOf(r.players, 3)} ενεργούς`);
  ok(tournamentEndsAfterRound({ n: null, totalRounds: 5, round: 4, playersAfter: [] }) === false && tournamentEndsAfterRound({ n: null, totalRounds: 5, round: 5, playersAfter: [] }) === true, "κανονικό Swiss: round ≥ totalRounds, όπως πριν");
}

console.log("5. Διπλή Α.Α., αποχώρηση με «Active», αναίρεση γύρου");
{
  const base = mkPlayers(4);
  const h = [{ round: 1, pairs: [
    { p1: "p0", p2: "p1", result: { winnerId: null, loserId: null, method: "double_retirement" } },
    { p1: "p2", p2: "p3", result: { winnerId: "p2", loserId: "p3", method: "retirement" } },
  ], bye: null }];
  let pl = replayPlayersFromHistory(base, h);
  let st = eliminationState(pl, 1);
  ok(!st.p0.active && !st.p1.active && st.p0.eliminatedRound === 1 && st.p1.losses === 1, "διπλή Α.Α. = ήττα και για τους δύο");
  ok(st.p2.active && !st.p3.active, "νίκη με Α.Α. = νίκη, ήττα με Α.Α. = ήττα");
  ok(tournamentEndsAfterRound({ n: 1, totalRounds: 0, round: 1, playersAfter: pl }), "ένας έμεινε → τέλος");
  // double retirement in the final → nobody left, shared place on equal criteria
  const h2 = [{ round: 1, pairs: [{ p1: "p0", p2: "p1", result: { winnerId: null, loserId: null, method: "double_retirement" } }], bye: null }];
  const pl2 = replayPlayersFromHistory(mkPlayers(2), h2);
  ok(tournamentEndsAfterRound({ n: 1, totalRounds: 0, round: 1, playersAfter: pl2 }), "κανείς δεν έμεινε → τέλος");
  const rows2 = sortStandings(pl2, undefined, eliminationState(pl2, 1));
  ok(rows2.every((x) => x.rank === 1 && x.shared), "διπλή Α.Α. στον τελικό → κοινή 1η θέση");
  // Active switch: a withdrawn player leaves the pool, after the last round played
  const base6 = mkPlayers(6);
  const h6 = [{ round: 1, pairs: [
    { p1: "p0", p2: "p1", result: { winnerId: "p0", loserId: "p1", method: "normal" } },
    { p1: "p2", p2: "p3", result: { winnerId: "p2", loserId: "p3", method: "normal" } },
    { p1: "p4", p2: "p5", result: { winnerId: "p4", loserId: "p5", method: "normal" } },
  ], bye: null }];
  let pl6 = replayPlayersFromHistory(base6, h6).map((p) => (p.id === "p0" ? { ...p, excludedFromTournament: true } : p));
  const st6 = eliminationState(pl6, 2);
  ok(!st6.p0.active && st6.p0.withdrew && st6.p0.eliminatedRound === 1, "απενεργοποιημένος = αποχώρησε μετά τον Γ1");
  ok(pairingPool(pl6, 2).map((p) => p.id).join() === "p1,p2,p3,p4,p5", "βγαίνει από την κλήρωση (με αποκλεισμό)");
  ok(pairingPool(pl6, null).length === 6, "χωρίς αποκλεισμό μένει στο pool (σημερινή λογική)");
  // undo the last round: the player eliminated in it is back
  const r = play(16, 1);
  const before = replayPlayersFromHistory(r.base, r.history.slice(0, -1));
  const out = r.players.find((p) => !eliminationState(r.players, 1)[p.id].active && eliminationState(r.players, 1)[p.id].eliminatedRound === r.rounds);
  ok(out && eliminationState(before, 1)[out.id].active && activeOf(before, 1) === 2, "αναίρεση τελευταίου γύρου → ο φιναλίστ ξανά ενεργός (2 ενεργοί)");
}

console.log("6. Κατάταξη: ενεργοί πάνω, μετά κατά γύρο αποκλεισμού");
{
  let good = true;
  for (let t = 0; t < 200 && good; t++) {
    const r = play(20, 3, { limit: 4, pRet: 0.05 });
    const st = eliminationState(r.players, 3);
    const rows = sortStandings(r.players, undefined, st);
    const stage = (x) => (x.elim.active ? Infinity : x.elim.eliminatedRound);
    for (let i = 1; i < rows.length; i++) {
      if (stage(rows[i]) > stage(rows[i - 1])) { good = false; ok(false, `τουρνουά ${t}: σειρά σταδίων`); break; }
      if (stage(rows[i]) === stage(rows[i - 1]) && rows[i].wins > rows[i - 1].wins) { good = false; ok(false, `τουρνουά ${t}: νίκες μέσα στο στάδιο`); break; }
      if (rows[i].rank < rows[i - 1].rank) { good = false; ok(false, `τουρνουά ${t}: θέσεις`); break; }
    }
    // a tie only inside one stage
    rows.forEach((x) => { if (x.tie && x.tie.withNames.some((nm) => stage(rows.find((y) => y.name === nm)) !== stage(x))) { good = false; ok(false, `τουρνουά ${t}: ισοβαθμία ανάμεσα σε στάδια`); } });
  }
  if (good) ok(true, "200 τουρνουά: σειρά σταδίων, νίκες μέσα σε κάθε στάδιο, ισοβαθμίες μόνο στο ίδιο στάδιο");
}

console.log("7. Χωρίς αποκλεισμό: πανομοιότυπα");
{
  ok(eliminationState(mkPlayers(3), null) === null && eliminationState(mkPlayers(3), 0) === null, "eliminationState → null");
  const pls = mkPlayers(9);
  ok(pairingPool(pls, null) === pls, "pairingPool → ο ίδιος πίνακας");
  ok(loadedTotalRounds({ totalRounds: 0 }) === 5 && loadedTotalRounds({}) === 5 && loadedTotalRounds({ totalRounds: 7 }) === 7, "loadedTotalRounds: όπως το παλιό «|| 5»");
  ok(loadedTotalRounds({ totalRounds: 0, eliminateAfterLosses: 2 }) === 0 && loadedTotalRounds({ totalRounds: 4, eliminateAfterLosses: 2 }) === 4, "loadedTotalRounds: 0 = μέχρι να μείνει ένας");
  ok(cleanEliminateAfter("3") === 3 && cleanEliminateAfter(0) === null && cleanEliminateAfter(6) === null && cleanEliminateAfter("") === null, "cleanEliminateAfter");
}

// Old sortStandings (main) vs new without elimination, on random Swiss tournaments.
if (process.env.OLD_SWISS) {
  console.log("8. sortStandings: main ↔ νέο (χωρίς αποκλεισμό)");
  const old = await import(process.env.OLD_SWISS);
  const strip = (rows) => JSON.stringify(rows.map((r) => ({ id: r.id, rank: r.rank, shared: r.shared, tie: r.tie })));
  let good = true;
  for (let t = 0; t < 1000 && good; t++) {
    const n = 5 + (t % 20);
    const base = mkPlayers(n);
    let players = base;
    const history = [];
    const rounds = 3 + (t % 4);
    for (let round = 1; round <= rounds; round++) {
      const pairing = generatePairings(players, round);
      pairing.pairs.forEach((pr) => {
        if (pr.result) return;
        const x = rnd();
        if (x < 0.03) pr.result = { winnerId: null, loserId: null, method: "double_retirement" };
        else { const [w, l] = rnd() < 0.5 ? [pr.p1, pr.p2] : [pr.p2, pr.p1]; pr.result = { winnerId: w, loserId: l, method: x < 0.08 ? "retirement" : "normal" }; }
      });
      history.push({ round, pairs: pairing.pairs, bye: pairing.bye });
      players = replayPlayersFromHistory(base, history);
    }
    const tb = computeTiebreaks(players);
    if (strip(old.sortStandings(players, tb)) !== strip(sortStandings(players, tb)) || strip(old.sortStandings(players, tb)) !== strip(sortStandings(players, tb, null))) { good = false; ok(false, `τουρνουά ${t} διαφέρει`); }
  }
  if (good) ok(true, "1000 τυχαία τουρνουά: ίδια κατάταξη (θέσεις, κοινές θέσεις, ισοβαθμίες)");

  if (process.env.REAL) {
    console.log("9. Πραγματικά ολοκληρωμένα τουρνουά Premier League");
    const BASE = "https://firestore.googleapis.com/v1/projects/bgfed-tournament-application/databases/(default)/documents";
    const val = (v) => {
      if (v == null) return null;
      if ("stringValue" in v) return v.stringValue;
      if ("integerValue" in v) return Number(v.integerValue);
      if ("doubleValue" in v) return v.doubleValue;
      if ("booleanValue" in v) return v.booleanValue;
      if ("nullValue" in v) return null;
      if ("arrayValue" in v) return (v.arrayValue.values || []).map(val);
      if ("mapValue" in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, val(x)]));
      if ("timestampValue" in v) return v.timestampValue;
      return null;
    };
    const get = async (path) => { const r = await fetch(`${BASE}/${path}`); return r.ok ? val({ mapValue: { fields: (await r.json()).fields } }) : null; };
    const index = await get("meta/tournamentsIndex");
    const done = (index.list || []).filter((t) => t.status === "Completed" && t.isOfficial);
    let same = 0;
    for (const t of done) {
      const d = await get(`tournaments/${t.id}`);
      if (!d || !d.players) continue;
      const a = strip(old.sortStandings(d.players)), b = strip(sortStandings(d.players, undefined, eliminationState(d.players, d.eliminateAfterLosses)));
      if (a === b) same++; else ok(false, `${t.name} διαφέρει`);
    }
    ok(same === done.length, `${same}/${done.length} ολοκληρωμένα επίσημα τουρνουά: ίδια κατάταξη`);
  }
}

console.log(`\n${pass} επιτυχίες, ${fail} αποτυχίες`);
process.exit(fail ? 1 : 0);
