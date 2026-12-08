import { buildEloRoundMatches } from "./elo.js";

/* ---------------------------------------------------------------------- */
/* Κοινοί βοηθοί για τις εγγραφές `history` ενός τουρνουά (build           */
/* 2026-12-08.02, νοκ-άουτ α). Το Ελβετικό γράφει ένα `bye` ανά γύρο και   */
/* κανένα `matchLength` ανά αγώνα· το νοκ-άουτ γράφει `byes: [...]` και    */
/* `matchLength` σε κάθε pair (μήκος ανά γύρο). Για το Ελβετικό οι βοηθοί  */
/* δίνουν ακριβώς ό,τι ο παλιός κώδικας.                                   */
/* ---------------------------------------------------------------------- */

/** Ids of the players who passed a round without an opponent: the
 * knockout's `byes` list, else the Swiss single `bye`. */
export function byesOf(entry) {
  if (!entry) return [];
  if (Array.isArray(entry.byes)) return entry.byes.filter(Boolean);
  return entry.bye ? [entry.bye] : [];
}

/** Match length of one pair of the history: its own (knockout), else the
 * tournament's (Swiss), else 7 — the same fallback as `data.matchLength || 7`. */
export function pairMatchLength(pair, data) {
  if (pair && pair.matchLength != null) return pair.matchLength;
  return (data && data.matchLength) || 7;
}

/** The pairs of a history entry grouped by match length, in order of first
 * appearance: [{ matchLength, pairs }]. A Swiss entry gives one group with
 * the tournament's length. */
export function pairsByLength(entry, data) {
  const groups = [];
  const byLen = new Map();
  ((entry && entry.pairs) || []).forEach((pr) => {
    const ml = pairMatchLength(pr, data);
    if (!byLen.has(ml)) {
      const g = { matchLength: ml, pairs: [] };
      byLen.set(ml, g);
      groups.push(g);
    }
    byLen.get(ml).pairs.push(pr);
  });
  return groups;
}

/** ELO batches of one history entry: [{ matches, matchLength }] — one
 * applyEloRoundBatch per match length (Swiss: exactly one, as before). */
export function eloBatchesOfEntry(entry, byId, data) {
  return pairsByLength(entry, data).map((g) => ({ matchLength: g.matchLength, matches: buildEloRoundMatches(g.pairs, byId) }));
}
