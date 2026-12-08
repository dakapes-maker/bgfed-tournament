// Build 2026-12-08.01 — run: node docs/tests/late-entry-2026-12-08.test.mjs
// «Καθυστερημένη είσοδος παίκτη» (lib/lateEntry.js) — plan docs/plan-late-entry-2026-12-07.md.
import { generatePairings, replayPlayersFromHistory, sortStandings, computeTiebreaks } from "../../src/lib/swiss.js";
import { eliminationState, pairingPool } from "../../src/lib/elimination.js";
import { seasonEntryFromMatchLog } from "../../src/lib/seasons.js";
import { canAddLatePlayer, playersPresentInRound, joinedRoundOf, lateEntryRound, missedRounds, isAbsentRound } from "../../src/lib/lateEntry.js";

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log("  ✓", m); } else { fail++; console.log("  ✗", m); } };

let seed = 1;
const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
Math.random = rnd;

const mk = (i, extra = {}) => ({ id: `p${i}`, name: `Π${String(i).padStart(2, "0")}`, wins: 0, opponents: [], hadBye: false, withdrawn: false, withdrawnRound: null, excludedFromTournament: false, matchLog: [], ...extra });
const mkPlayers = (n) => Array.from({ length: n }, (_, i) => mk(i));
// Deterministic results: the lower id wins (so the late player p9 can lose too).
const decide = (pairing, loseFor = new Set()) => ({
  ...pairing,
  pairs: pairing.pairs.map((pr) => {
    const p1First = loseFor.has(pr.p2) || (!loseFor.has(pr.p1) && pr.p1 < pr.p2);
    return { ...pr, result: p1First ? { winnerId: pr.p1, loserId: pr.p2, method: "normal" } : { winnerId: pr.p2, loserId: pr.p1, method: "normal" } };
  }),
});

/** Runs a 3-round Swiss: 9 players, p9 enters at round 2 (as App does:
 * add with joinedRound, then redraw the live round). */
function run({ N = null, loseFor = new Set() } = {}) {
  let players = mkPlayers(9);
  const history = [];
  // round 1
  let pairing = decide(generatePairings(pairingPool(players, N), 1), loseFor);
  history.push({ round: 1, pairs: pairing.pairs, bye: pairing.bye });
  players = replayPlayersFromHistory(players, history);
  // round 2 drawn, then p9 arrives (no result yet)
  pairing = generatePairings(pairingPool(players, N), 2);
  const canBefore = canAddLatePlayer({ phase: "tournament", round: 2, currentPairings: pairing });
  players = [...players, mk(9, { joinedRound: 2 })];
  const atJoin = players.find((p) => p.id === "p9");
  pairing = generatePairings(pairingPool(players, N), 2);
  const r2Ids = [...pairing.pairs.flatMap((pr) => [pr.p1, pr.p2]), pairing.bye].filter(Boolean);
  pairing = decide(pairing, loseFor);
  history.push({ round: 2, pairs: pairing.pairs, bye: pairing.bye });
  players = replayPlayersFromHistory(players, history);
  const afterR2 = players;
  pairing = decide(generatePairings(pairingPool(players, N), 3), loseFor);
  history.push({ round: 3, pairs: pairing.pairs, bye: pairing.bye });
  players = replayPlayersFromHistory(players, history);
  return { players, history, canBefore, atJoin, r2Ids, afterR2 };
}

console.log("lateEntry helpers");
ok(joinedRoundOf(mk(0)) === 1 && lateEntryRound(mk(0)) === null && missedRounds(mk(0)).length === 0, "χωρίς joinedRound = από την αρχή");
ok(joinedRoundOf(mk(0, { joinedRound: 3 })) === 3 && lateEntryRound(mk(0, { joinedRound: 3 })) === 3, "joinedRound 3");
ok(JSON.stringify(missedRounds(mk(0, { joinedRound: 3 }))) === "[1,2]", "missedRounds = [1,2]");
ok(isAbsentRound(mk(0, { joinedRound: 3 }), 2) && !isAbsentRound(mk(0, { joinedRound: 3 }), 3), "isAbsentRound");

console.log("(δ) canAddLatePlayer");
const pend = { pairs: [{ p1: "a", p2: "b", result: null }], bye: null };
const withRes = { pairs: [{ p1: "a", p2: "b", result: null }, { p1: "c", p2: "d", result: { winnerId: "c", loserId: "d", method: "retirement" } }], bye: null };
ok(canAddLatePlayer({ phase: "tournament", round: 2, currentPairings: pend }).ok, "γύρος 2 χωρίς αποτέλεσμα → ναι");
ok(canAddLatePlayer({ phase: "tournament", round: 1, currentPairings: pend }).reason === "round1", "γύρος 1 → όχι");
ok(canAddLatePlayer({ phase: "tournament", round: 3, currentPairings: withRes }).reason === "results", "με (αυτόματο) αποτέλεσμα → όχι");
ok(!canAddLatePlayer({ phase: "setup", round: 1, currentPairings: null }).ok, "εκτός τουρνουά → όχι");

console.log("(α) replay");
const a = run();
ok(a.canBefore.ok, "επιτρέπεται πριν από τα αποτελέσματα του γύρου 2");
ok(a.atJoin.wins === 0 && a.atJoin.opponents.length === 0 && a.atJoin.matchLog.length === 0, "μπαίνει με 0 νίκες/αντιπάλους");
ok(a.r2Ids.includes("p9") && a.r2Ids.length === 10, "ο γύρος 2 κληρώνεται με 10 παίκτες, μαζί του");
const p9 = a.players.find((p) => p.id === "p9");
ok(p9.matchLog.length === 2 && !p9.matchLog.some((m) => m.round === 1), "κανένα γεγονός στον γύρο 1");
ok(p9.wins === p9.matchLog.filter((m) => m.result === "win").length, "σωστές νίκες στο τέλος");
const totalWins = a.players.reduce((s, p) => s + p.wins, 0);
ok(totalWins === 5 + 5 + 5, "σύνολο νικών = 4+1bye, 5, 5 (καμία νίκη από την απουσία)");

console.log("(β) Βαθμολογία σεζόν / μπόνους");
const e = seasonEntryFromMatchLog(p9, 3);
ok(e.points === p9.wins && e.matches === 2, "points = νίκες, matches = 2");
ok(e.allRounds === false, "allRounds: false (όχι μπόνους ολοκλήρωσης)");
const full = a.players.find((p) => p.id === "p0");
ok(seasonEntryFromMatchLog(full, 3).allRounds === true, "όποιος έπαιξε και τους 3 → allRounds: true");

console.log("(γ) αποκλεισμός N = 1");
const g = run({ N: 1, loseFor: new Set() });
const st2 = eliminationState(g.afterR2, 1);
const p9g = g.afterR2.find((p) => p.id === "p9");
const lostR2 = p9g.matchLog.some((m) => m.round === 2 && m.result === "loss");
ok(st2.p9.losses === (lostR2 ? 1 : 0), "η απουσία δεν μετρά ως ήττα");
ok(st2.p9.active === !lostR2, lostR2 ? "αποκλείστηκε μόνο με την ήττα του γύρου 2" : "παραμένει μετά τον γύρο 2");
const fresh = eliminationState([...g.afterR2.slice(0, 9), mk(10, { joinedRound: 3 })], 1).p10;
ok(fresh.active && fresh.losses === 0 && fresh.eliminatedRound === null, "μπαίνει στον γύρο 3 → ενεργός, 0 ήττες, στο pool");
ok(pairingPool([...g.afterR2, mk(10, { joinedRound: 3 })], 1).some((p) => p.id === "p10"), "μπαίνει στην κλήρωση με αποκλεισμό");

console.log("(ε) αναίρεση του γύρου 2");
// App: undo at round 3 → restores round 2 (p9 stays); undo at round 2 → restores round 1 (p9 goes).
const atR2 = playersPresentInRound(a.players, 2);
ok(atR2.some((p) => p.id === "p9"), "επαναφορά του γύρου 2: μένει (μπήκε στον 2)");
const atR1 = replayPlayersFromHistory(playersPresentInRound(a.players, 1), a.history.slice(0, 1));
ok(!atR1.some((p) => p.id === "p9") && atR1.length === 9, "επαναφορά του γύρου 1: αφαιρείται");

console.log("(στ) χωρίς καθυστερημένο = όπως πριν");
seed = 7;
const base = mkPlayers(10);
const refPair = generatePairings(base, 1);
seed = 7;
const viaHelper = generatePairings(playersPresentInRound(base, 1), 1);
ok(JSON.stringify(refPair) === JSON.stringify(viaHelper), "ίδια ζευγαρώματα (ίδιο seed)");
ok(playersPresentInRound(base, 5).length === 10, "κανείς δεν αφαιρείται σε αναίρεση");
const h = [{ round: 1, pairs: decide(refPair).pairs, bye: refPair.bye }];
const rp = replayPlayersFromHistory(base, h);
const s1 = sortStandings(rp, computeTiebreaks(rp));
const s2 = sortStandings(playersPresentInRound(rp, 1), computeTiebreaks(playersPresentInRound(rp, 1)));
ok(JSON.stringify(s1) === JSON.stringify(s2), "ίδια κατάταξη");

console.log(`\n${pass} ✓, ${fail} ✗`);
process.exit(fail ? 1 : 0);
