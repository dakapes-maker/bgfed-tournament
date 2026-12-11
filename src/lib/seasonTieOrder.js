/* Results of season play-offs / draws (build 2026-12-11.02, ruleset 2027,
 * Προκήρυξη 2027 άρθρο 17): sys-state.seasonTieOrder =
 * { "<seasonId>": [ { keys: [personKey…] (the final order), method: "playoff" | "draw", at: ISO } ] }.
 * Not in the season document: a Recompute rewrites that. A stored result
 * applies only to a tied group with EXACTLY the same players
 * (computeSeasonStandings); these helpers only build the new map. */

const sameKeySet = (a, b) => a.length === b.length && a.every((k) => b.includes(k));

/** The map with the result for this group of players stored (any earlier
 * result for the same set of players is replaced). */
export function withTieOrder(all, seasonId, keys, method, at = new Date().toISOString()) {
  const id = String(seasonId);
  const list = (Array.isArray(all && all[id]) ? all[id] : []).filter((t) => !sameKeySet(t.keys || [], keys));
  return { ...(all || {}), [id]: [...list, { keys: [...keys], method: method === "draw" ? "draw" : "playoff", at }] };
}

/** The map without the result for this set of players (a season left with
 * no results is dropped). */
export function withoutTieOrder(all, seasonId, keys) {
  const id = String(seasonId);
  const next = { ...(all || {}) };
  const list = (Array.isArray(next[id]) ? next[id] : []).filter((t) => !sameKeySet(t.keys || [], keys));
  if (list.length) next[id] = list;
  else delete next[id];
  return next;
}

/** Moves item i of a list one place up (dir −1) or down (+1). */
export function moveItem(list, i, dir) {
  const j = i + dir;
  if (j < 0 || j >= list.length) return list;
  const next = [...list];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}
