/* ---------------------------------------------------------------------- */
/* Swiss with elimination after N losses (build 2026-12-07.04)            */
/* Plan: docs/plan-elimination-swiss-2026-12-07.md                        */
/*                                                                        */
/* Tournament fields:                                                     */
/*   eliminateAfterLosses — 1..5, or absent (= an ordinary Swiss).        */
/*   totalRounds — with elimination: the round limit («at most X rounds»),*/
/*     or 0 while it runs «until one is left»; when the tournament ends   */
/*     it becomes the number of rounds actually played, so every reader   */
/*     of a finished tournament sees a real number.                       */
/*                                                                        */
/* Nothing about who is out is stored: it is always worked out from the   */
/* players' matchLog (replayed from the history), so a corrected result,  */
/* an undone round or a redraw puts it right by itself.                   */
/* ---------------------------------------------------------------------- */

export const ELIMINATION_MAX = 5;

/** 1..5, or null (no elimination). */
export function cleanEliminateAfter(v) {
  const n = Number(v);
  return Number.isInteger(n) && n >= 1 && n <= ELIMINATION_MAX ? n : null;
}

/** totalRounds as stored → as used: 0 stays 0 only for an elimination
 * tournament «until one is left»; otherwise the old fallback of 5. */
export function loadedTotalRounds(data) {
  if (data && cleanEliminateAfter(data.eliminateAfterLosses) && Number(data.totalRounds) === 0) return 0;
  return (data && data.totalRounds) || 5;
}

/** A loss = a normal loss, a loss by retirement, a double retirement (a loss
 * for both). A bye and a win by retirement are wins. */
const isLoss = (m) => m.result === "loss";

/** Per player id: { losses, eliminatedRound (null while still in), byLosses
 * (reached N losses), withdrew (switched off with «Active»), active }.
 * - eliminatedRound for N losses = the round of the Nth loss;
 * - a player switched off (excludedFromTournament) who hasn't reached N
 *   losses has withdrawn after the last round they played (0 if none).
 * Without n (ordinary Swiss) returns null. */
export function eliminationState(players, n) {
  const N = cleanEliminateAfter(n);
  if (!N) return null;
  const out = {};
  (players || []).forEach((p) => {
    const log = [...(p.matchLog || [])].sort((a, b) => a.round - b.round);
    let losses = 0;
    let eliminatedRound = null;
    log.forEach((m) => {
      if (!isLoss(m)) return;
      losses += 1;
      if (losses === N && eliminatedRound === null) eliminatedRound = m.round;
    });
    const byLosses = eliminatedRound !== null;
    let withdrew = false;
    if (!byLosses && p.excludedFromTournament) {
      withdrew = true;
      eliminatedRound = log.length ? log[log.length - 1].round : 0;
    }
    out[p.id] = { losses, eliminatedRound, byLosses, withdrew, active: eliminatedRound === null };
  });
  return out;
}

/** The players who go into the next draw: everyone in an ordinary Swiss
 * (unchanged), only those still in with elimination. */
export function pairingPool(players, n) {
  const st = eliminationState(players, n);
  return st ? players.filter((p) => st[p.id].active) : players;
}

/** How many are still in (null without elimination). */
export function activeCount(players, n) {
  const st = eliminationState(players, n);
  return st ? Object.values(st).filter((s) => s.active).length : null;
}

/** True when the tournament ends after the round just closed:
 * ordinary Swiss → round ≥ totalRounds (as before); with elimination →
 * one or nobody left, or the round limit reached. `playersAfter` = the
 * players replayed with this round included. */
export function tournamentEndsAfterRound({ n, totalRounds, round, playersAfter }) {
  if (!cleanEliminateAfter(n)) return round >= totalRounds;
  if (activeCount(playersAfter, n) <= 1) return true;
  return totalRounds > 0 && round >= totalRounds;
}
