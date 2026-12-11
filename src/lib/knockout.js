import { sortStandings } from "./swiss.js";
import { eliminationState } from "./elimination.js";

/* ---------------------------------------------------------------------- */
/* Νοκ-άουτ με ταμπλό (build 2026-12-08.02, σχέδιο                         */
/* docs/plan-knockout-a-2026-12-08.md). Καθαρές συναρτήσεις: κλήρωση,       */
/* περάσματα, αποτελέσματα, εγγραφές `history`, κατάταξη.                   */
/*                                                                        */
/* Δεδομένα (στο έγγραφο του τουρνουά, μόνο με format "knockout"):         */
/*   knockout: { size, rounds, lengths: { base?, qf?, sf, final },          */
/*               matches: [{ id, round, slot, p1, p2, result }] }           */
/* id "r{round}m{slot}", μικρός τελικός id "third" (round = rounds, slot 0).*/
/* result: { winnerId, loserId, method } — normal / retirement /            */
/* double_retirement (από τον διαχειριστή), bye (1ος γύρος) / walkover      */
/* (αυτόματο πέρασμα όταν ο αντίπαλος δεν υπάρχει, π.χ. μετά από διπλή Α.Α.).*/
/* ---------------------------------------------------------------------- */

export const KO_MIN_PLAYERS = 4;
export const KO_MAX_PLAYERS = 128;
export const THIRD_ID = "third";

const MANUAL = new Set(["normal", "retirement", "double_retirement"]);
const AUTO = new Set(["bye", "walkover"]);

export const isKnockout = (data) => !!data && data.format === "knockout" && !!data.knockout;
export const isManualResult = (r) => !!r && MANUAL.has(r.method);
export const isPassResult = (r) => !!r && AUTO.has(r.method);

/** Smallest power of two ≥ n (at least 2). */
export function bracketSize(n) {
  let s = 2;
  while (s < n) s *= 2;
  return s;
}

/** Rounds of a bracket of `size` (the final is the last). */
export function roundCount(size) {
  return Math.round(Math.log2(size));
}

/** "final" | "sf" | "qf" | "r16" | "rN" (N = players in the round). */
export function roundKey(round, rounds) {
  const d = rounds - round;
  if (d === 0) return "final";
  if (d === 1) return "sf";
  if (d === 2) return "qf";
  return `r${2 ** (d + 1)}`;
}

/** Display name of a round («Προημιτελικοί», «Γύρος των 32» …, «Μικρός τελικός»). */
export function roundName(round, rounds, L, isThird = false) {
  if (isThird) return L.koThird;
  const key = roundKey(round, rounds);
  if (key === "final") return L.koFinal;
  if (key === "sf") return L.koSF;
  if (key === "qf") return L.koQF;
  const n = 2 ** (rounds - round + 1);
  return n === 16 ? L.koR16 : L.koRoundOf(n);
}

/** Which length fields a bracket of `size` has, in order: base (only before
 * the quarter-finals, size ≥ 16), qf (size ≥ 8), sf, final. */
export function lengthKeysFor(size) {
  const r = roundCount(size);
  return [...(r >= 4 ? ["base"] : []), ...(r >= 3 ? ["qf"] : []), "sf", "final"];
}

/** Match length of a round: final → final, semi-final and third place → sf,
 * quarter-final → qf, earlier → base. */
export function lengthOfRound(knockout, round, isThird = false) {
  const L = (knockout && knockout.lengths) || {};
  const key = isThird ? "sf" : roundKey(round, knockout.rounds);
  const v = key === "final" ? L.final : key === "sf" ? L.sf : key === "qf" ? L.qf : L.base;
  return Number(v) || Number(L.base) || 7;
}

/** Standard bracket seeding order of `m` positions: index = position, value
 * = seed ([1, 4, 2, 3] for 4). Seeds 1..k land evenly in halves and quarters. */
export function seedOrder(m) {
  let arr = [1];
  while (arr.length < m) {
    const len = arr.length * 2;
    arr = arr.flatMap((x) => [x, len + 1 - x]);
  }
  return arr;
}

/** Slots (1-based) of the first-round matches that get a bye, for `byes`
 * byes in a bracket of `size`: those of seeds 1..byes. */
export function byeSlots(size, byes) {
  const order = seedOrder(size / 2);
  const out = [];
  order.forEach((seed, i) => { if (seed <= byes) out.push(i + 1); });
  return out;
}

function shuffled(arr, rng) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** A random draw (Fisher–Yates) of `playerIds` into a new bracket; at most
 * one bye per first-round match, spread by the seeding order. */
export function drawBracket(playerIds, lengths = {}, rng = Math.random) {
  const n = playerIds.length;
  const size = bracketSize(n);
  const rounds = roundCount(size);
  const byes = size - n;
  const byeSet = new Set(byeSlots(size, byes));
  const order = shuffled(playerIds, rng);
  const matches = [];
  let k = 0;
  for (let slot = 1; slot <= size / 2; slot++) {
    if (byeSet.has(slot)) {
      const p1 = order[k++];
      matches.push({ id: `r1m${slot}`, round: 1, slot, p1, p2: null, result: { winnerId: p1, loserId: null, method: "bye" } });
    } else {
      matches.push({ id: `r1m${slot}`, round: 1, slot, p1: order[k++], p2: order[k++], result: null });
    }
  }
  for (let r = 2; r <= rounds; r++) {
    for (let slot = 1; slot <= size / 2 ** r; slot++) matches.push({ id: `r${r}m${slot}`, round: r, slot, p1: null, p2: null, result: null });
  }
  matches.push({ id: THIRD_ID, round: rounds, slot: 0, p1: null, p2: null, result: null });
  return recomputeBracket({ size, rounds, lengths: cleanLengths(lengths, size), matches });
}

/** Lengths kept for a bracket: only the keys it has, integers 1–25. */
export function cleanLengths(lengths, size) {
  const out = {};
  const fallback = Number(lengths && (lengths.base || lengths.qf || lengths.sf || lengths.final)) || 7;
  lengthKeysFor(size).forEach((k) => {
    const v = Math.round(Number(lengths && lengths[k]) || fallback);
    out[k] = Math.max(1, Math.min(25, v));
  });
  return out;
}

const matchMap = (knockout) => {
  const m = {};
  ((knockout && knockout.matches) || []).forEach((x) => { m[x.id] = x; });
  return m;
};

/** Outcome of a match: pending (not decided), void (no one goes on: double
 * retirement, or both sides empty) or won ({ winner, loser|null }). */
function outcomeOf(match, slots) {
  const r = match.result;
  if (r) {
    if (r.method === "double_retirement") return { kind: "void", dr: true };
    return { kind: "won", winner: r.winnerId, loser: r.loserId || null };
  }
  const s = slots[match.id];
  if (s && s.s1 === VOID && s.s2 === VOID) return { kind: "void" };
  return { kind: "pending" };
}

const VOID = "__void__";
const PENDING = "__pending__";

/** The players (or VOID / PENDING) arriving at each match from its feeders. */
function slotFrom(outcome, take) {
  if (outcome.kind === "pending") return PENDING;
  if (outcome.kind === "void") return VOID;
  const v = take === "winner" ? outcome.winner : outcome.loser;
  return v || VOID;
}

/** Recomputes every later match from the results: who arrives where, the
 * automatic passes (walkover) and which manual results still stand. */
export function recomputeBracket(knockout) {
  const rounds = knockout.rounds;
  const byId = {};
  const matches = knockout.matches.map((m) => ({ ...m }));
  matches.forEach((m) => { byId[m.id] = m; });
  const slots = {};
  const settle = (m, s1, s2) => {
    slots[m.id] = { s1, s2 };
    const p1 = s1 === VOID || s1 === PENDING ? null : s1;
    const p2 = s2 === VOID || s2 === PENDING ? null : s2;
    const kept = m.result && isManualResult(m.result) && m.p1 === p1 && m.p2 === p2 && p1 && p2 ? m.result : null;
    m.p1 = p1;
    m.p2 = p2;
    if (kept) m.result = kept;
    else if (p1 && s2 === VOID) m.result = { winnerId: p1, loserId: null, method: "walkover" };
    else if (p2 && s1 === VOID) m.result = { winnerId: p2, loserId: null, method: "walkover" };
    else m.result = null;
  };
  // Round 1: as drawn.
  matches.filter((m) => m.round === 1 && m.id !== THIRD_ID).forEach((m) => {
    slots[m.id] = { s1: m.p1 || VOID, s2: m.p2 || VOID };
  });
  for (let r = 2; r <= rounds; r++) {
    matches.filter((m) => m.round === r && m.id !== THIRD_ID).sort((a, b) => a.slot - b.slot).forEach((m) => {
      const f1 = byId[`r${r - 1}m${2 * m.slot - 1}`];
      const f2 = byId[`r${r - 1}m${2 * m.slot}`];
      settle(m, slotFrom(outcomeOf(f1, slots), "winner"), slotFrom(outcomeOf(f2, slots), "winner"));
    });
  }
  const third = byId[THIRD_ID];
  if (third && rounds >= 2) {
    const s1 = byId[`r${rounds - 1}m1`];
    const s2 = byId[`r${rounds - 1}m2`];
    settle(third, slotFrom(outcomeOf(s1, slots), "loser"), slotFrom(outcomeOf(s2, slots), "loser"));
  }
  return { ...knockout, matches };
}

/** Per match: { status: waiting | ready | done | void, s1, s2 } where s1/s2
 * are "pending" / "void" / a player id. */
export function matchStates(knockout) {
  const byId = matchMap(knockout);
  const rounds = knockout.rounds;
  const slots = {};
  const out = {};
  const put = (m, s1, s2) => {
    slots[m.id] = { s1, s2 };
    let status;
    if (m.result) status = "done";
    else if (s1 === VOID && s2 === VOID) status = "void";
    else if (m.p1 && m.p2) status = "ready";
    else status = "waiting";
    out[m.id] = { status, s1: s1 === VOID ? "void" : s1 === PENDING ? "pending" : s1, s2: s2 === VOID ? "void" : s2 === PENDING ? "pending" : s2 };
  };
  knockout.matches.filter((m) => m.round === 1 && m.id !== THIRD_ID).forEach((m) => put(m, m.p1 || VOID, m.p2 || VOID));
  for (let r = 2; r <= rounds; r++) {
    knockout.matches.filter((m) => m.round === r && m.id !== THIRD_ID).forEach((m) => {
      const f1 = byId[`r${r - 1}m${2 * m.slot - 1}`];
      const f2 = byId[`r${r - 1}m${2 * m.slot}`];
      put(m, slotFrom(outcomeOf(f1, slots), "winner"), slotFrom(outcomeOf(f2, slots), "winner"));
    });
  }
  const third = byId[THIRD_ID];
  if (third) {
    put(third, slotFrom(outcomeOf(byId[`r${rounds - 1}m1`], slots), "loser"), slotFrom(outcomeOf(byId[`r${rounds - 1}m2`], slots), "loser"));
  }
  return out;
}

/** The match the winner of `matchId` goes to (null for the final / third). */
export function nextMatchId(knockout, matchId) {
  const m = matchMap(knockout)[matchId];
  if (!m || m.id === THIRD_ID || m.round >= knockout.rounds) return null;
  return `r${m.round + 1}m${Math.ceil(m.slot / 2)}`;
}

/** May the result of `matchId` be changed or cleared? Only while no later
 * match it feeds (through automatic passes) has a result given by the
 * administrator; for a semi-final the third-place match counts too. */
export function canEditResult(knockout, matchId) {
  const byId = matchMap(knockout);
  const m = byId[matchId];
  if (!m || !isManualResult(m.result)) return false;
  const blocked = (id) => {
    const nx = byId[id];
    if (!nx) return false;
    if (isManualResult(nx.result)) return true;
    if (isPassResult(nx.result)) {
      const after = nextMatchId(knockout, id);
      return after ? blocked(after) : false;
    }
    return false;
  };
  const next = nextMatchId(knockout, matchId);
  if (next && blocked(next)) return false;
  if (m.round === knockout.rounds - 1 && m.id !== THIRD_ID && isManualResult(byId[THIRD_ID]?.result)) return false;
  return true;
}

/** New knockout with the result of a ready match (or a changed one where
 * canEditResult); null when not allowed. A double retirement in the final
 * (build 2026-12-12.01) = the final was not played: shared 1st place. */
export function setKnockoutResult(knockout, matchId, result) {
  const m = matchMap(knockout)[matchId];
  if (!m || !m.p1 || !m.p2 || !result || !MANUAL.has(result.method)) return null;
  if (m.result && !canEditResult(knockout, matchId)) return null;
  const clean = result.method === "double_retirement"
    ? { winnerId: null, loserId: null, method: "double_retirement" }
    : { winnerId: result.winnerId, loserId: result.loserId, method: result.method };
  if (clean.method !== "double_retirement" && !([m.p1, m.p2].includes(clean.winnerId) && [m.p1, m.p2].includes(clean.loserId) && clean.winnerId !== clean.loserId)) return null;
  return recomputeBracket({ ...knockout, matches: knockout.matches.map((x) => (x.id === matchId ? { ...x, result: clean } : x)) });
}

/** New knockout without the result of `matchId` (only a manual result,
 * only where canEditResult); null otherwise. */
export function clearKnockoutResult(knockout, matchId) {
  if (!canEditResult(knockout, matchId)) return null;
  return recomputeBracket({ ...knockout, matches: knockout.matches.map((x) => (x.id === matchId ? { ...x, result: null } : x)) });
}

/** Matches of a round, by slot; the last round has the final, then the third-place match. */
export function matchesOfRound(knockout, round) {
  const ms = knockout.matches.filter((m) => m.round === round).sort((a, b) => (a.id === THIRD_ID) - (b.id === THIRD_ID) || a.slot - b.slot);
  return ms;
}

/** Is every match of the round decided (done, or void)? */
export function roundComplete(knockout, round, states = matchStates(knockout)) {
  const ms = matchesOfRound(knockout, round);
  return ms.length > 0 && ms.every((m) => states[m.id].status === "done" || states[m.id].status === "void");
}

/** Rounds (ascending) whose every match is decided. */
export function completedRounds(knockout) {
  const states = matchStates(knockout);
  const out = [];
  for (let r = 1; r <= knockout.rounds; r++) if (roundComplete(knockout, r, states)) out.push(r);
  return out;
}

/** The round shown as current: the first one not complete (else the last). */
export function currentKnockoutRound(knockout) {
  const done = new Set(completedRounds(knockout));
  for (let r = 1; r <= knockout.rounds; r++) if (!done.has(r)) return r;
  return knockout.rounds;
}

/** Is the whole bracket decided (final and third-place match)? */
export function knockoutFinished(knockout) {
  return completedRounds(knockout).length === knockout.rounds;
}

/** Has any match a result given by the administrator? (A new draw is
 * offered only before that.) */
export function hasManualResults(knockout) {
  return ((knockout && knockout.matches) || []).some((m) => isManualResult(m.result));
}

/** The history entry of a round, in the Swiss shape: { round, pairs, byes }
 * — pairs = the matches played (with their matchLength), byes = those who
 * went on without an opponent (first-round bye or automatic pass). */
export function historyEntryOfRound(knockout, round) {
  const pairs = [];
  const byes = [];
  matchesOfRound(knockout, round).forEach((m) => {
    const r = m.result;
    if (!r) return;
    if (isPassResult(r)) {
      if (r.winnerId) byes.push(r.winnerId);
      return;
    }
    pairs.push({
      p1: m.p1,
      p2: m.p2,
      matchLength: lengthOfRound(knockout, m.round, m.id === THIRD_ID),
      result: { winnerId: r.winnerId ?? null, loserId: r.loserId ?? null, method: r.method },
    });
  });
  return { round, pairs, byes };
}

/** The whole history of the bracket: one entry per completed round. */
export function knockoutHistory(knockout) {
  return completedRounds(knockout).map((r) => historyEntryOfRound(knockout, r));
}

/** Knockout standings — rows { ...player, rank (null = still in), shared,
 * stage, stageRound, koWins, koLosses }. 1 winner of the final (a double
 * retirement there: «1=», «1=», the final not played), 2 its
 * loser, 3/4 the third-place match (a double retirement there: «3=»,
 * «3=»), then everyone else by the round they went out in (the later, the
 * higher), sharing the place; those out by a double retirement come after
 * the losers of the same round. Standard numbering (next place = players
 * above + 1). The name is only a technical order inside a shared place. */
export function knockoutStandings(knockout, players) {
  const rounds = knockout.rounds;
  const byPid = {};
  (players || []).forEach((p) => { byPid[p.id] = p; });
  const stage = {}; // pid -> { group, stage, stageRound }
  const wins = {};
  const losses = {};
  const inc = (o, id) => { if (id) o[id] = (o[id] || 0) + 1; };
  const sfRound = rounds - 1;
  knockout.matches.forEach((m) => {
    const r = m.result;
    if (!isManualResult(r)) return;
    const isThird = m.id === THIRD_ID;
    const isFinal = !isThird && m.round === rounds;
    if (r.method === "double_retirement") {
      if (!isFinal) {
        inc(losses, m.p1);
        inc(losses, m.p2);
      }
      [m.p1, m.p2].forEach((id) => {
        if (isFinal) stage[id] = { group: "champion", stage: "championShared" };
        else if (isThird) stage[id] = { group: "third", stage: "thirdShared" };
        else stage[id] = { group: `dr${m.round}`, stage: "round", stageRound: m.round };
      });
      return;
    }
    inc(wins, r.winnerId);
    inc(losses, r.loserId);
    if (isFinal) {
      stage[r.winnerId] = { group: "champion", stage: "champion" };
      stage[r.loserId] = { group: "runnerUp", stage: "runnerUp" };
    } else if (isThird) {
      stage[r.winnerId] = { group: "third", stage: "third" };
      stage[r.loserId] = { group: "fourth", stage: "fourth" };
    } else if (m.round !== sfRound) {
      stage[r.loserId] = { group: `l${m.round}`, stage: "round", stageRound: m.round };
    }
  });
  // Passes in the final / third-place match decide places too.
  knockout.matches.forEach((m) => {
    if (!isPassResult(m.result)) return;
    const isThird = m.id === THIRD_ID;
    if (isThird) stage[m.result.winnerId] = { group: "third", stage: "third" };
    else if (m.round === rounds) stage[m.result.winnerId] = { group: "champion", stage: "champion" };
  });
  // A semi-final loser whose third-place match is not decided yet is still in.
  const order = ["champion", "runnerUp", "aliveMain", "third", "aliveThird", "fourth"];
  for (let r = rounds - 1; r >= 1; r--) order.push(`l${r}`, `dr${r}`);
  const states = matchStates(knockout);
  const thirdState = states[THIRD_ID];
  const thirdPlayers = new Set([thirdState?.s1, thirdState?.s2].filter((x) => x && x !== "pending" && x !== "void"));
  const groups = {};
  (players || []).forEach((p) => {
    let g = stage[p.id]?.group;
    if (!g) g = thirdPlayers.has(p.id) ? "aliveThird" : "aliveMain";
    (groups[g] = groups[g] || []).push(p);
  });
  const rows = [];
  let above = 0;
  order.forEach((g) => {
    const list = (groups[g] || []).sort((a, b) => String(a.name).localeCompare(String(b.name), "el"));
    if (list.length === 0) return;
    const alive = g === "aliveMain" || g === "aliveThird";
    list.forEach((p) => {
      const st = stage[p.id] || { stage: "alive" };
      rows.push({ ...p, rank: alive ? null : above + 1, shared: !alive && list.length > 1, stage: st.stage, stageRound: st.stageRound ?? null, koWins: wins[p.id] || 0, koLosses: losses[p.id] || 0 });
    });
    above += list.length;
  });
  return rows;
}

/** How many players are still in the main bracket or the third-place match. */
export function knockoutRemaining(rows) {
  return rows.filter((r) => r.rank == null).length;
}

/** The one place for a tournament's ranking from its data: the knockout
 * standings, else the Swiss order (tie-breaks, elimination). */
export function tournamentRanking(data, players, tiebreaks) {
  const ps = players || (data && data.players) || [];
  if (isKnockout(data)) return knockoutStandings(data.knockout, ps);
  return sortStandings(ps, tiebreaks, eliminationState(ps, data && data.eliminateAfterLosses));
}

/** totalRounds for the completion bonus (playedAllRounds): never in a knockout. */
export function bonusRoundsOf(data) {
  return data && data.format === "knockout" ? 0 : data && data.totalRounds;
}

/** Short summary for the setup: { size, byes, rounds }. */
export function bracketInfo(n) {
  const size = bracketSize(Math.max(2, n));
  return { size, byes: size - n, rounds: roundCount(size) };
}
