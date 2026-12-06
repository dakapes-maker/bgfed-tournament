import { rulesForSeason } from "./seasons.js";

/* ---------------------------------------------------------------------- */
/* ELO weight of a season (build 2026-12-06.01)                           */
/* ---------------------------------------------------------------------- */
/* A season rule («Βαρύτητα ELO», seasonRules[id].eloWeight, default ×1):
 * every match of a tournament / import of that season moves
 * 4 × √N × weight points. Decided 2026-12-06: ×1.25 for the national final
 * phases (Championship and Cup) from their 2027 seasons; every existing
 * season stays ×1. Like the other season rules, a new season inherits the
 * weight of the latest season of the same competition. Match lists have no
 * season and always count ×1. */

export const ELO_WEIGHT_MIN = 0.5;
export const ELO_WEIGHT_MAX = 2;

/** A valid stored weight, else 1. */
export function cleanEloWeight(w) {
  const n = Number(w);
  if (!Number.isFinite(n) || n < ELO_WEIGHT_MIN || n > ELO_WEIGHT_MAX) return 1;
  return Math.round(n * 100) / 100;
}

/** The ELO weight of a season id (null / unknown season → 1). */
export function eloWeightOf(sys, seasonId) {
  const id = Number(seasonId);
  if (!id) return 1;
  return cleanEloWeight(rulesForSeason(sys, id).eloWeight);
}

/** «×1,25» — Greek decimal comma; null for ×1 (nothing to show). */
export function eloWeightLabel(w) {
  const n = cleanEloWeight(w);
  return n === 1 ? null : `×${String(n).replace(".", ",")}`;
}
