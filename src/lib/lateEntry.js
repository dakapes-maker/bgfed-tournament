/* ---------------------------------------------------------------------- */
/* Late entry in a Swiss tournament (build 2026-12-08.01)                 */
/* Plan: docs/plan-late-entry-2026-12-07.md                               */
/*                                                                        */
/* A player who arrives after the start is added BETWEEN rounds, with     */
/* `joinedRound: N` (absent = 1). The rounds 1..N−1 are an ABSENCE: not a */
/* match, not a loss, nobody's win. Nothing is written to the history for */
/* them — the player simply isn't in those rounds' pairs, so the replay   */
/* (replayPlayersFromHistory) starts them with 0 wins, no opponents and   */
/* an empty matchLog, and eliminationState (which counts only matchLog    */
/* losses) never takes an absence for a loss. Absence is derived from     */
/* joinedRound; it is never stored per round.                             */
/* ---------------------------------------------------------------------- */

/** The round a player entered the tournament (1 for everyone who was there
 * from the start, including every tournament before this build). */
export function joinedRoundOf(player) {
  const n = Number(player && player.joinedRound);
  return Number.isInteger(n) && n >= 2 ? n : 1;
}

/** The round of a late entry, or null for a player there from the start. */
export function lateEntryRound(player) {
  const n = joinedRoundOf(player);
  return n >= 2 ? n : null;
}

/** The rounds the player missed: [1 .. joinedRound−1] (empty if none). */
export function missedRounds(player) {
  return Array.from({ length: joinedRoundOf(player) - 1 }, (_, i) => i + 1);
}

/** True when the round is one the player was absent for. */
export function isAbsentRound(player, round) {
  return round < joinedRoundOf(player);
}

/** May a player be added now? Only while a tournament is running, from
 * round 2 on, and only while the live round has no result at all (also no
 * automatic one from an inactive player). → { ok, reason } — reason is
 * "phase" | "round1" | "results" | null. */
export function canAddLatePlayer({ phase, round, currentPairings }) {
  if (phase !== "tournament" || !currentPairings) return { ok: false, reason: "phase" };
  if (!(round >= 2)) return { ok: false, reason: "round1" };
  if ((currentPairings.pairs || []).some((pr) => pr.result)) return { ok: false, reason: "results" };
  return { ok: true, reason: null };
}

/** After undoing back to `restoredRound` (it becomes the live round
 * again): the players who entered after it are taken out — they weren't
 * there in that round. Everyone else is kept, in the same order. */
export function playersPresentInRound(players, restoredRound) {
  return (players || []).filter((p) => joinedRoundOf(p) <= restoredRound);
}
