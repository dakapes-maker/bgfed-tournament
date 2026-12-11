// Build 2026-12-08.02 — run: node docs/tests/knockout-2026-12-08.test.mjs
// «Νοκ-άουτ με ταμπλό» (lib/knockout.js, lib/historyEntry.js) — plan docs/plan-knockout-a-2026-12-08.md.
// With REAL=<export.json> (Export All Data), also: the Swiss ELO of every
// official tournament is the same through eloBatchesOfEntry as before.
import fs from "node:fs";
import {
  bracketSize, roundCount, drawBracket, matchStates, setKnockoutResult, clearKnockoutResult, canEditResult,
  completedRounds, knockoutFinished, historyEntryOfRound, knockoutHistory, knockoutStandings, lengthOfRound,
  roundName, byeSlots, THIRD_ID, tournamentRanking, bonusRoundsOf, currentKnockoutRound,
} from "../../src/lib/knockout.js";
import { eloBatchesOfEntry, byesOf, pairMatchLength } from "../../src/lib/historyEntry.js";
import { replayPlayersFromHistory } from "../../src/lib/swiss.js";
import { applyEloRoundBatch, buildEloRoundMatches } from "../../src/lib/elo.js";
import { seasonEntryFromMatchLog } from "../../src/lib/seasons.js";
import { UI } from "../../src/config/i18nUi.js";

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log("  ✓", m); } else { fail++; console.log("  ✗", m); } };

let seed = 7;
const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };

const ids = (n) => Array.from({ length: n }, (_, i) => `p${String(i).padStart(3, "0")}`);
const mkPlayers = (n) => ids(n).map((id) => ({ id, name: `Π${id}`, wins: 0, opponents: [], hadBye: false, withdrawn: false, withdrawnRound: null, excludedFromTournament: false, matchLog: [] }));
const LENS = { base: 7, qf: 9, sf: 11, final: 13 };

/** Plays every ready match (lower id wins) until nothing is ready. */
function playAll(ko, pick = (m) => (m.p1 < m.p2 ? [m.p1, m.p2] : [m.p2, m.p1])) {
  for (;;) {
    const st = matchStates(ko);
    const m = ko.matches.find((x) => st[x.id].status === "ready");
    if (!m) return ko;
    const [w, l] = pick(m);
    ko = setKnockoutResult(ko, m.id, { winnerId: w, loserId: l, method: "normal" });
  }
}

console.log("1. Κλήρωση για n = 4…128");
{
  let allOk = true, halvesOk = true, quartersOk = true, noByeBye = true;
  for (let n = 4; n <= 128; n++) {
    const ko = drawBracket(ids(n), LENS, rnd);
    const size = bracketSize(n);
    const r1 = ko.matches.filter((m) => m.round === 1);
    const byes = r1.filter((m) => m.result && m.result.method === "bye");
    const seen = r1.flatMap((m) => [m.p1, m.p2]).filter(Boolean);
    if (ko.size !== size || ko.rounds !== roundCount(size) || byes.length !== size - n || seen.length !== n || new Set(seen).size !== n) allOk = false;
    if (r1.some((m) => !m.p1 && !m.p2)) noByeBye = false;
    const half = size / 4; // matches per half
    const inHalf = (lo, hi) => byes.filter((m) => m.slot > lo && m.slot <= hi).length;
    if (Math.abs(inHalf(0, half) - inHalf(half, 2 * half)) > 1) halvesOk = false;
    if (size >= 8) {
      const q = size / 8;
      const qs = [0, 1, 2, 3].map((i) => inHalf(i * q, (i + 1) * q));
      if (Math.max(...qs) - Math.min(...qs) > 1) quartersOk = false;
    }
  }
  ok(allOk, "μέγεθος, γύροι, bye = size − n, κάθε παίκτης ακριβώς μία φορά");
  ok(noByeBye, "κανένα bye με bye");
  ok(halvesOk, "bye ισομερώς στα δύο μισά (διαφορά ≤ 1)");
  ok(quartersOk, "bye ισομερώς στα τέταρτα (διαφορά ≤ 1)");
  ok(JSON.stringify(byeSlots(16, 3)) === JSON.stringify([1, 5, 7]), "θέσεις bye σε ταμπλό 16 με 3 bye: αγώνες 1, 5, 7 (σε τρία τέταρτα)");
}

console.log("2. Προώθηση, μικρός τελικός, waiting/ready/done");
{
  let ko = drawBracket(ids(8), LENS, rnd);
  let st = matchStates(ko);
  ok(ko.matches.filter((m) => m.round === 1).every((m) => st[m.id].status === "ready"), "1ος γύρος: όλοι ready");
  ok(st.r2m1.status === "waiting" && st[THIRD_ID].status === "waiting", "ημιτελικός και μικρός τελικός waiting");
  const m1 = ko.matches.find((m) => m.id === "r1m1");
  ko = setKnockoutResult(ko, "r1m1", { winnerId: m1.p2, loserId: m1.p1, method: "normal" });
  ok(ko.matches.find((m) => m.id === "r2m1").p1 === m1.p2, "ο νικητής του r1m1 πάει στο r2m1 (θέση p1)");
  const m2 = ko.matches.find((m) => m.id === "r1m2");
  ko = setKnockoutResult(ko, "r1m2", { winnerId: m2.p1, loserId: m2.p2, method: "normal" });
  st = matchStates(ko);
  ok(ko.matches.find((m) => m.id === "r2m1").p2 === m2.p1 && st.r2m1.status === "ready", "r1m2 → r2m1 (p2), ο αγώνας ανοίγει");
  ko = playAll(ko);
  const sf1 = ko.matches.find((m) => m.id === "r2m1");
  const sf2 = ko.matches.find((m) => m.id === "r2m2");
  const third = ko.matches.find((m) => m.id === THIRD_ID);
  ok(third.p1 === sf1.result.loserId && third.p2 === sf2.result.loserId, "οι ηττημένοι των ημιτελικών στον μικρό τελικό");
  ok(knockoutFinished(ko) && completedRounds(ko).join() === "1,2,3", "τέλος: όλοι οι γύροι ολοκληρωμένοι");
  ok(lengthOfRound(ko, 3) === 13 && lengthOfRound(ko, 3, true) === 11 && lengthOfRound(ko, 2) === 11 && lengthOfRound(ko, 1) === 9, "μήκη: τελικός 13, μικρός τελικός = ημιτελικοί 11, προημιτελικοί 9");
  const L = UI.el;
  ok(roundName(1, 3, L) === "Προημιτελικοί" && roundName(3, 3, L, true) === "Μικρός τελικός" && roundName(1, 5, L) === "Γύρος των 32" && roundName(2, 5, L) === "Φάση των 16", "ονόματα γύρων");
}

console.log("3. Διπλή Α.Α.");
{
  let ko = drawBracket(ids(8), LENS, rnd);
  ko = setKnockoutResult(ko, "r1m1", { method: "double_retirement" });
  let st = matchStates(ko);
  ok(st.r2m1.s1 === "void" && st.r2m1.status === "waiting", "κενή θέση στον επόμενο αγώνα");
  const m2 = ko.matches.find((m) => m.id === "r1m2");
  ko = setKnockoutResult(ko, "r1m2", { winnerId: m2.p1, loserId: m2.p2, method: "normal" });
  const sf = ko.matches.find((m) => m.id === "r2m1");
  ok(sf.result && sf.result.method === "walkover" && sf.result.winnerId === m2.p1, "ο άλλος περνά χωρίς αγώνα (walkover)");
  // both sides of a match void → void goes on
  let k2 = drawBracket(ids(8), LENS, rnd);
  k2 = setKnockoutResult(k2, "r1m1", { method: "double_retirement" });
  k2 = setKnockoutResult(k2, "r1m2", { method: "double_retirement" });
  st = matchStates(k2);
  ok(st.r2m1.status === "void" && st.r3m1.s1 === "void", "διπλό κενό: ο αγώνας κενός, η κενή θέση προχωρά στον τελικό");
  k2 = playAll(k2);
  const fin = k2.matches.find((m) => m.id === "r3m1");
  const th = k2.matches.find((m) => m.id === THIRD_ID);
  ok(fin.result && fin.result.method === "walkover", "τελικός με walkover");
  ok(th.result && th.result.method === "walkover", "ημιτελικός με κενό → ο μικρός τελικός με walkover");
  ok(knockoutFinished(k2), "το ταμπλό ολοκληρώνεται");
  // semi-final double retirement → third-place walkover
  let k3 = drawBracket(ids(8), LENS, rnd);
  for (const id of ["r1m1", "r1m2", "r1m3", "r1m4"]) { const m = k3.matches.find((x) => x.id === id); k3 = setKnockoutResult(k3, id, { winnerId: m.p1, loserId: m.p2, method: "normal" }); }
  k3 = setKnockoutResult(k3, "r2m1", { method: "double_retirement" });
  const s2 = k3.matches.find((x) => x.id === "r2m2");
  k3 = setKnockoutResult(k3, "r2m2", { winnerId: s2.p1, loserId: s2.p2, method: "normal" });
  const t3 = k3.matches.find((x) => x.id === THIRD_ID);
  ok(t3.result && t3.result.method === "walkover" && t3.result.winnerId === s2.p2, "ημιτελικός με διπλή Α.Α. → ο ηττημένος του άλλου 3ος χωρίς αγώνα");
  const fin3 = k3.matches.find((x) => x.id === "r3m1");
  ok(setKnockoutResult(k3, "r3m1", { method: "double_retirement" }) === null && fin3.result && fin3.result.method === "walkover", "όχι διπλή Α.Α. σε τελικό χωρίς αγώνα (πέρασμα)");
  // double retirement in the final (build 2026-12-12.01): allowed = shared 1st place
  let k5 = drawBracket(ids(4), { sf: 5, final: 7 }, rnd);
  for (const id of ["r1m1", "r1m2"]) { const m = k5.matches.find((x) => x.id === id); k5 = setKnockoutResult(k5, id, { winnerId: m.p1, loserId: m.p2, method: "normal" }); }
  {
    const kf = setKnockoutResult(k5, "r2m1", { method: "double_retirement" });
    const top = kf && knockoutStandings(kf, ids(4).map((id) => ({ id, name: id }))).filter((r) => r.rank === 1);
    ok(kf && top.length === 2 && top.every((r) => r.shared && r.stage === "championShared" && r.koLosses === 0), "διπλή Α.Α. στον τελικό → «1=», «1=», χωρίς ήττα");
  }
  k5 = setKnockoutResult(k5, THIRD_ID, { method: "double_retirement" });
  const fm = k5.matches.find((x) => x.id === "r2m1");
  k5 = setKnockoutResult(k5, "r2m1", { winnerId: fm.p1, loserId: fm.p2, method: "normal" });
  const rows = knockoutStandings(k5, mkPlayers(4));
  ok(rows.map((r) => `${r.rank}${r.shared ? "=" : ""}`).join(",") === "1,2,3=,3=", "μικρός τελικός με διπλή Α.Α. → «3=», «3=»");
}

console.log("4. canEditResult");
{
  let ko = drawBracket(ids(8), LENS, rnd);
  for (const id of ["r1m1", "r1m2"]) { const m = ko.matches.find((x) => x.id === id); ko = setKnockoutResult(ko, id, { winnerId: m.p1, loserId: m.p2, method: "normal" }); }
  ok(canEditResult(ko, "r1m1"), "διόρθωση όσο ο επόμενος αγώνας δεν έχει αποτέλεσμα");
  const sf = ko.matches.find((x) => x.id === "r2m1");
  ko = setKnockoutResult(ko, "r2m1", { winnerId: sf.p1, loserId: sf.p2, method: "normal" });
  ok(!canEditResult(ko, "r1m1") && clearKnockoutResult(ko, "r1m1") === null, "μπλοκάρει όταν ο επόμενος έχει αποτέλεσμα");
  const m1 = ko.matches.find((x) => x.id === "r1m1");
  ok(setKnockoutResult(ko, "r1m1", { winnerId: m1.p2, loserId: m1.p1, method: "normal" }) === null, "αλλαγή αποτελέσματος επίσης μπλοκάρει");
  // through an automatic pass
  let k2 = drawBracket(ids(8), LENS, rnd);
  k2 = setKnockoutResult(k2, "r1m1", { method: "double_retirement" });
  for (const id of ["r1m2", "r1m3", "r1m4"]) { const m = k2.matches.find((x) => x.id === id); k2 = setKnockoutResult(k2, id, { winnerId: m.p1, loserId: m.p2, method: "normal" }); }
  ok(canEditResult(k2, "r1m1"), "με πέρασμα (walkover) στον επόμενο: επιτρέπεται");
  const s2 = k2.matches.find((x) => x.id === "r2m2");
  k2 = setKnockoutResult(k2, "r2m2", { winnerId: s2.p1, loserId: s2.p2, method: "normal" });
  const fin = k2.matches.find((x) => x.id === "r3m1");
  k2 = setKnockoutResult(k2, "r3m1", { winnerId: fin.p1, loserId: fin.p2, method: "normal" });
  ok(!canEditResult(k2, "r1m1"), "μπλοκάρει μέσα από πέρασμα όταν ο τελικός έχει αποτέλεσμα");
  const cleared = clearKnockoutResult(drawBracket(ids(8), LENS, rnd), "r1m1");
  ok(cleared === null, "δεν «καθαρίζεται» αγώνας χωρίς αποτέλεσμα");
  let k3 = drawBracket(ids(8), LENS, rnd);
  for (const id of ["r1m1", "r1m2", "r1m3", "r1m4"]) { const m = k3.matches.find((x) => x.id === id); k3 = setKnockoutResult(k3, id, { winnerId: m.p1, loserId: m.p2, method: "normal" }); }
  for (const id of ["r2m1", "r2m2"]) { const m = k3.matches.find((x) => x.id === id); k3 = setKnockoutResult(k3, id, { winnerId: m.p1, loserId: m.p2, method: "normal" }); }
  const th = k3.matches.find((x) => x.id === THIRD_ID);
  k3 = setKnockoutResult(k3, THIRD_ID, { winnerId: th.p1, loserId: th.p2, method: "normal" });
  ok(!canEditResult(k3, "r2m2"), "ημιτελικός: μπλοκάρει όταν ο μικρός τελικός έχει αποτέλεσμα");
  k3 = clearKnockoutResult(k3, THIRD_ID);
  ok(k3 && canEditResult(k3, "r2m2"), "…και επιτρέπεται όταν ο μικρός τελικός καθαριστεί");
}

console.log("5. Κατάταξη");
{
  const players = mkPlayers(16);
  let ko = playAll(drawBracket(ids(16), LENS, rnd));
  const rows = knockoutStandings(ko, players);
  const labels = rows.map((r) => `${r.rank}${r.shared ? "=" : ""}`);
  ok(labels.slice(0, 4).join(",") === "1,2,3,4", "1, 2, 3, 4");
  ok(labels.slice(4, 8).every((x) => x === "5=") && labels.slice(8).every((x) => x === "9="), "«5=» ×4, «9=» ×8 σε ταμπλό 16");
  ok(rows[0].stage === "champion" && rows[0].koWins === 4 && rows[0].koLosses === 0, "πρωταθλητής: 4 νίκες, 0 ήττες");
  // with byes (13 players)
  const p13 = mkPlayers(13);
  const k13 = playAll(drawBracket(ids(13), LENS, rnd));
  const r13 = knockoutStandings(k13, p13).map((r) => `${r.rank}${r.shared ? "=" : ""}`);
  ok(r13.length === 13 && r13.slice(0, 4).join(",") === "1,2,3,4" && r13.filter((x) => x === "5=").length === 4 && r13.filter((x) => x === "9=").length === 5, "με 3 bye: 1, 2, 3, 4, 5= ×4, 9= ×5");
  // while running: after round 1 of 16
  let run = drawBracket(ids(16), LENS, rnd);
  for (const m of run.matches.filter((x) => x.round === 1)) run = setKnockoutResult(run, m.id, { winnerId: m.p1, loserId: m.p2, method: "normal" });
  const rr = knockoutStandings(run, players);
  ok(rr.filter((r) => r.rank == null).length === 8 && rr.filter((r) => r.rank === 9).length === 8, "όσο τρέχει: 8 παραμένουν «—», 8 αποκλεισμένοι «9=»");
  ok(currentKnockoutRound(run) === 2, "τρέχων γύρος = 2");
  // double retirement in round 1 → after the losers of the same round
  let dr = drawBracket(ids(16), LENS, rnd);
  dr = setKnockoutResult(dr, "r1m1", { method: "double_retirement" });
  dr = playAll(dr);
  const rd = knockoutStandings(dr, players).map((r) => `${r.rank}${r.shared ? "=" : ""}`);
  ok(rd.filter((x) => x === "5=").length === 3 && rd.filter((x) => x === "8=").length === 7 && rd.slice(-2).join(",") === "15=,15=", "διπλή Α.Α. στον 1ο γύρο: «5=» ×3 (ένα πέρασμα), «8=» ×7, μετά «15=» ×2");
  const ranked = tournamentRanking({ format: "knockout", knockout: ko }, players);
  ok(ranked[0].id === rows[0].id, "tournamentRanking → knockoutStandings");
  ok(bonusRoundsOf({ format: "knockout", totalRounds: 4 }) === 0 && bonusRoundsOf({ totalRounds: 5 }) === 5, "κανένα μπόνους ολοκλήρωσης στο νοκ-άουτ");
}

console.log("6. history και replay");
{
  const players = mkPlayers(13);
  const ko = playAll(drawBracket(ids(13), LENS, rnd));
  const h1 = historyEntryOfRound(ko, 1);
  ok(h1.byes.length === 3 && h1.pairs.length === 5 && h1.pairs.every((p) => p.matchLength === 7), "γύρος 1: 5 αγώνες στους 7, 3 bye");
  const last = historyEntryOfRound(ko, 4);
  ok(last.pairs.length === 2 && last.pairs.map((p) => p.matchLength).sort().join() === "11,13", "τελευταίος γύρος: τελικός (13) και μικρός τελικός (11)");
  const hist = knockoutHistory(ko);
  ok(hist.length === 4 && byesOf(hist[0]).length === 3 && byesOf({ bye: "x" }).join() === "x" && byesOf({ bye: null }).length === 0, "byesOf: λίστα ή μονό bye");
  const rep = replayPlayersFromHistory(players, hist);
  const champ = knockoutStandings(ko, players)[0];
  const repChamp = rep.find((p) => p.id === champ.id);
  const byeIds = new Set(h1.byes);
  ok(repChamp.wins === 4 && repChamp.matchLog.length === 4, "replay: ο πρωταθλητής με 4 νίκες στο matchLog");
  ok(rep.filter((p) => byeIds.has(p.id)).every((p) => p.matchLog[0].method === "bye"), "replay: τα bye ως νίκη bye του γύρου 1");
  const totalMatches = rep.reduce((s, p) => s + p.matchLog.filter((m) => m.method === "normal").length, 0);
  ok(totalMatches === 2 * (5 + 4 + 2 + 2), "replay: 13 αγώνες × 2 παίκτες");
  const se = seasonEntryFromMatchLog(repChamp, bonusRoundsOf({ format: "knockout", totalRounds: 4 }));
  ok(se.allRounds === false && se.points === 4, "Βαθμολογία: πόντοι = νίκες, χωρίς allRounds");
}

console.log("7. eloBatchesOfEntry");
{
  const byId = {};
  mkPlayers(8).forEach((p) => { byId[p.id] = p; });
  const swissEntry = { round: 1, pairs: [{ p1: "p000", p2: "p001", result: { winnerId: "p000", loserId: "p001", method: "normal" } }, { p1: "p002", p2: "p003", result: { winnerId: "p003", loserId: "p002", method: "normal" } }], bye: null };
  const b = eloBatchesOfEntry(swissEntry, byId, { matchLength: 9 });
  ok(b.length === 1 && b[0].matchLength === 9 && b[0].matches.length === 2, "Ελβετικό: ένα batch με το μήκος του τουρνουά");
  ok(pairMatchLength({}, {}) === 7 && pairMatchLength({ matchLength: 5 }, { matchLength: 9 }) === 5, "pairMatchLength: του αγώνα, του τουρνουά, 7");
  const a = { players: {} }, c = { players: {} };
  applyEloRoundBatch(a, buildEloRoundMatches(swissEntry.pairs, byId), 9);
  b.forEach((x) => applyEloRoundBatch(c, x.matches, x.matchLength));
  ok(JSON.stringify(a) === JSON.stringify(c), "Ελβετικό: ίδια ELO με πριν");
  const koEntry = { round: 3, pairs: [{ ...swissEntry.pairs[0], matchLength: 13 }, { ...swissEntry.pairs[1], matchLength: 11 }], byes: [] };
  const kb = eloBatchesOfEntry(koEntry, byId, { matchLength: 7 });
  ok(kb.length === 2 && kb[0].matchLength === 13 && kb[1].matchLength === 11, "νοκ-άουτ: ένα batch ανά μήκος");
  if (process.env.REAL) {
    const exp = JSON.parse(fs.readFileSync(process.env.REAL, "utf8"));
    const tours = Object.values(exp.tournaments || {}).filter((d) => d && Array.isArray(d.history) && Array.isArray(d.players));
    const e1 = { players: {} }, e2 = { players: {} };
    tours.forEach((d) => {
      const bi = {};
      d.players.forEach((p) => { bi[p.id] = p; });
      d.history.forEach((entry) => {
        applyEloRoundBatch(e1, buildEloRoundMatches(entry.pairs, bi), d.matchLength || 7);
        eloBatchesOfEntry(entry, bi, d).forEach((x) => applyEloRoundBatch(e2, x.matches, x.matchLength));
      });
    });
    ok(JSON.stringify(e1) === JSON.stringify(e2), `REAL: ${tours.length} τουρνουά, ίδια ELO`);
  }
}

console.log(`\n${pass} ✓, ${fail} ✗`);
process.exit(fail ? 1 : 0);
