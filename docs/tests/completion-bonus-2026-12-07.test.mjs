// Build 2026-12-07.03 — run: node docs/tests/completion-bonus-2026-12-07.test.mjs
// «Μπόνους ολοκλήρωσης»: allRounds στις εγγραφές + εφαρμογή στη Βαθμολογία.
import { seasonEntryFromMatchLog, seasonEntriesFromImport, computeSeasonStandings, storedRules } from "../../src/lib/seasons.js";
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log("  ✓", m); } else { fail++; console.log("  ✗", m); } };
const lg = (...ms) => ms.map(([round, method, result]) => ({ round, method, result }));
const pl = (log, extra = {}) => ({ wins: log.filter((m) => m.result === "win").length, matchLog: log, ...extra });

console.log("1. seasonEntryFromMatchLog (3 γύροι)");
ok(seasonEntryFromMatchLog(pl(lg([1, "normal", "win"], [2, "normal", "loss"], [3, "normal", "win"])), 3).allRounds === true, "όλοι κανονικοί → true");
ok(seasonEntryFromMatchLog(pl(lg([1, "bye", "win"], [2, "normal", "loss"], [3, "normal", "win"])), 3).allRounds === true, "με bye → true");
ok(seasonEntryFromMatchLog(pl(lg([1, "normal", "win"], [2, "retirement_win", "win"], [3, "normal", "loss"])), 3).allRounds === true, "με νίκη Α.Α. → true");
ok(seasonEntryFromMatchLog(pl(lg([1, "normal", "win"], [2, "retirement_loss", "loss"], [3, "retirement_loss", "loss"])), 3).allRounds === false, "με ήττα Α.Α. → false");
ok(seasonEntryFromMatchLog(pl(lg([1, "normal", "win"], [2, "double_retirement", "loss"], [3, "normal", "win"])), 3).allRounds === false, "με διπλή Α.Α. → false");
ok(seasonEntryFromMatchLog(pl(lg([1, "normal", "win"], [2, "normal", "win"])), 3).allRounds === false, "λείπει γύρος → false");
ok(seasonEntryFromMatchLog(pl(lg([1, "normal", "win"], [2, "normal", "win"], [3, "normal", "win"]), { excludedFromTournament: true }), 3).allRounds === false, "excludedFromTournament → false");
ok(seasonEntryFromMatchLog(pl(lg([1, "normal", "win"], [2, "normal", "win"], [3, "normal", "win"]))).allRounds === false, "χωρίς totalRounds → false");
const e = seasonEntryFromMatchLog(pl(lg([1, "bye", "win"], [2, "normal", "win"], [3, "retirement_win", "win"])), 3);
ok(e.points === 3 && e.wins === 1 && e.bye === 1 && e.aa === 1 && e.matches === 1, "τα υπόλοιπα πεδία αμετάβλητα");

console.log("2. seasonEntriesFromImport");
const players = ["A", "B", "C", "D", "E"];
const personMap = { A: "a", B: "b", C: "c", D: "d", E: "e" };
const m = (round, p1, p2, winner, method = "normal") => ({ round, p1, p2, winner, method });
const swiss = { name: "Λάρισα 1", date: "2026-11-01", players, personMap, brackets: [{ id: "main" }], matches: [
  m(1, "A", "B", "A"), m(1, "C", "D", "C"), m(1, "E", null, "E", "bye"),
  m(2, "A", "C", "A"), m(2, "B", "E", "E", "retirement"), m(2, "D", null, "D", "bye"),
  m(3, "A", "E", "E"), m(3, "C", "D", "D"),
] };
let r = seasonEntriesFromImport(swiss);
ok(r.a.entry.allRounds && r.c.entry.allRounds && r.d.entry.allRounds && r.e.entry.allRounds, "Swiss: όσοι έπαιξαν και τους 3 γύρους (και με bye / νίκη Α.Α.) → true");
ok(r.b.entry.allRounds === false, "Swiss: ηττημένος με Α.Α. (και απών στον 3ο) → false");
ok(r.e.entry.points === 3 && r.e.entry.aa === 1 && r.e.entry.bye === 1, "Swiss: τα υπόλοιπα πεδία όπως πριν");
r = seasonEntriesFromImport({ ...swiss, brackets: [{ id: "w" }, { id: "l" }] });
ok(Object.values(r).every((v) => v.entry.allRounds === false), "πολλοί πίνακες → false για όλους");
r = seasonEntriesFromImport({ ...swiss, brackets: undefined });
ok(r.a.entry.allRounds === true, "χωρίς brackets (Swiss) → υπολογίζεται");

console.log("3. computeSeasonStandings");
const ent = (points, wins, matches, allRounds, date) => ({ tournamentName: date, date, points, wins, matches, aa: 0, bye: points - wins, normalMatches: matches, allRounds });
const season = { players: {
  p1: { name: "Πρώτος", entries: { t1: ent(2, 2, 3, true, "2026-01-01"), t2: ent(3, 3, 3, false, "2026-02-01"), t3: ent(1, 1, 3, true, "2026-03-01") } },
  p2: { name: "Δεύτερος", entries: { t1: ent(3, 3, 3, true, "2026-01-01"), t2: ent(1, 1, 3, false, "2026-02-01") } },
  p3: { name: "Τρίτος", entries: { t1: ent(0, 0, 1, false, "2026-01-01") } },
} };
const strip = (rows) => JSON.stringify(rows.map((x) => ({ ...x, countedIds: [...x.countedIds], entries: x.entries.map(({ basePoints, bonus, allRounds, ...rest }) => rest), bonusPoints: undefined })));
// «Πριν»: χωρίς allRounds στις εγγραφές = ακριβώς ό,τι υπολόγιζε ο παλιός κώδικας.
const noFlag = { players: Object.fromEntries(Object.entries(season.players).map(([k, p]) => [k, { ...p, entries: Object.fromEntries(Object.entries(p.entries).map(([t, x]) => { const { allRounds, ...rest } = x; return [t, rest]; })) }])) };
ok(strip(computeSeasonStandings(season, 2, null, 0)) === strip(computeSeasonStandings(noFlag, 2, null)), "bonus 0: ίδιο αποτέλεσμα με εγγραφές χωρίς allRounds (ο παλιός υπολογισμός)");
const r0 = computeSeasonStandings(season, 2, null);
ok(r0[0].key === "p1" && r0[0].total === 5 && r0[0].bonusPoints === 0, "bonus 0: Πρώτος 3+2 = 5");
const r1 = computeSeasonStandings(season, 2, null, 1);
const p1 = r1.find((x) => x.key === "p1");
// p1: t1 2+1=3, t2 3, t3 1+1=2 → best 2: t1 (3, %0.67) vs t2 (3, %1.0) — ίσοι στο όριο: μεγαλύτερο % (t2) πρώτο, μετά t1.
ok(p1.total === 6 && p1.countedIds.has("t1") && p1.countedIds.has("t2") && !p1.countedIds.has("t3"), "bonus 1: Πρώτος best 2 = t2 (3) + t1 (2+1) = 6");
ok(p1.entries[0].tournamentId === "t2" && p1.entries[1].tournamentId === "t1", "bonus 1: «2 νίκες + 1 μπόνους» ισοβαθμεί με «3 νίκες»· το όριο λύνεται με το ποσοστό");
ok(p1.sumAll === 8 && p1.bonusPoints === 1, "bonus 1: sumAll 8 (6+2 μπόνους), bonusPoints 1 (μέσα στα 2 καλύτερα)");
ok(p1.totalWins === 6 && p1.totalMatches === 9 && p1.pct === r0.find((x) => x.key === "p1").pct, "bonus 1: νίκες, αγώνες, ποσοστό αμετάβλητα");
ok(p1.entries.find((x) => x.tournamentId === "t1").bonus === 1 && p1.entries.find((x) => x.tournamentId === "t2").bonus === 0, "bonus ανά εγγραφή");
const p2 = r1.find((x) => x.key === "p2");
ok(p2.total === 5 && p2.bonusPoints === 1, "bonus 1: Δεύτερος 3+1 + 1 = 5");
const r2 = computeSeasonStandings(season, 2, null, 2);
ok(r2.find((x) => x.key === "p1").total === 7, "bonus 2: Πρώτος t1 4 + t2 3 = 7");

console.log("4. storedRules");
ok(!("completionBonus" in storedRules({ bestOf: 8, cutoffR32: 5, cutoffR48: 16, qualZones: false, completionBonus: 0 }, "x")), "0 → δεν αποθηκεύεται");
ok(storedRules({ bestOf: 8, cutoffR32: 5, cutoffR48: 16, qualZones: false, completionBonus: 1 }, "x").completionBonus === 1, "1 → αποθηκεύεται");

console.log(`\n${pass} ✓, ${fail} ✗`);
process.exit(fail ? 1 : 0);
