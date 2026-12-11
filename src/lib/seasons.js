import { saveSeason, loadSeasonStrict } from "../firebase.js";

import { normalizeName, displayNameFor } from "./persons.js";
import { DEFAULT_COMPETITION_ID } from "./competitions.js";
import { importDateIso } from "./imports.js";

/** Methods of a round result that count as «played the round» for the
 * completion bonus (2026-12-07.03): a regular match (win or loss), a bye,
 * a win by retirement. A retirement loss, a double retirement or a round
 * with no result do not. */
const PLAYED_ROUND_METHODS = new Set(["normal", "bye", "retirement_win"]);

/** True when the player has a result in EVERY round 1..totalRounds of the
 * tournament with one of the methods above and is not inactive
 * (excludedFromTournament). No totalRounds (old callers) → false. */
export function playedAllRounds(p, totalRounds) {
  const n = Number(totalRounds);
  if (!n || n < 1 || !p || p.excludedFromTournament) return false;
  const log = p.matchLog || [];
  const bad = new Set(log.filter((m) => !PLAYED_ROUND_METHODS.has(m.method)).map((m) => Number(m.round)));
  const ok = new Set(log.filter((m) => PLAYED_ROUND_METHODS.has(m.method)).map((m) => Number(m.round)));
  for (let r = 1; r <= n; r++) if (!ok.has(r) || bad.has(r)) return false;
  return true;
}

/** A player's season entry from their match log in one tournament — the
 * one rule for every season entry (app tournaments, Recompute, imports):
 * points = every win (regular + bye + win by retirement); wins = regular
 * wins; matches = everything but a bye and a win by retirement (they get
 * the standings point, but the match itself doesn't "count" for them; a
 * retirement loss, a double retirement and every normal match do count);
 * normalMatches = matches decided on the board only (kept in the season
 * data; not used for the win % since build 2026-09-22.07).
 * allRounds (2026-12-07.03) = the FACT that the player played every round
 * (playedAllRounds); the completion bonus is a season rule, applied when the
 * standings are computed. */
export function seasonEntryFromMatchLog(p, totalRounds) {
  const log = p.matchLog || [];
  return {
    points: p.wins,
    wins: log.filter((m) => m.method === "normal" && m.result === "win").length,
    aa: log.filter((m) => m.method === "retirement_win").length,
    bye: log.filter((m) => m.method === "bye").length,
    matches: log.filter((m) => m.method !== "bye" && m.method !== "retirement_win").length,
    normalMatches: log.filter((m) => m.method === "normal").length,
    allRounds: playedAllRounds(p, totalRounds),
  };
}

/** Season entries of an imported tournament (countsInStandings, build
 * 2026-10-24.01), by person: { <personKey>: { name, entry } } — the same
 * rule as seasonEntryFromMatchLog, from the import's matches: normal → a
 * normal match; bye → bye; retirement / walkover → a win / loss by
 * retirement. null while the players are not all matched (personMap).
 * allRounds (2026-12-07.03): only for an import with one bracket (Swiss) —
 * the player appears in every distinct round as a normal winner/loser, a
 * bye or the winner of a retirement/walkover, and never as the loser of a
 * retirement/walkover. Imports with several brackets: false for everyone. */
export function seasonEntriesFromImport(doc) {
  const map = doc && doc.personMap;
  if (!map || (doc.players || []).some((n) => !map[n])) return null;
  const acc = {};
  const roundsOk = {}; // key -> Set of rounds played
  const roundsBad = {}; // key -> true (lost by retirement/walkover)
  const add = (name, f, round, played) => {
    const key = map[name];
    if (!key) return;
    if (!acc[key]) acc[key] = { name, entry: { tournamentName: doc.name || "", date: importDateIso(doc.date), points: 0, wins: 0, aa: 0, bye: 0, matches: 0, normalMatches: 0, allRounds: false } };
    f(acc[key].entry);
    if (played) (roundsOk[key] = roundsOk[key] || new Set()).add(String(round));
    else roundsBad[key] = true;
  };
  (doc.matches || []).forEach((m) => {
    const winner = m.winner || m.p1;
    if (m.method === "bye" || !m.p2) {
      add(winner, (e) => { e.points++; e.bye++; }, m.round, true);
      return;
    }
    const loser = winner === m.p1 ? m.p2 : m.p1;
    if (m.method === "retirement" || m.method === "walkover") {
      add(winner, (e) => { e.points++; e.aa++; }, m.round, true);
      add(loser, (e) => { e.matches++; }, m.round, false);
      return;
    }
    add(winner, (e) => { e.points++; e.wins++; e.matches++; e.normalMatches++; }, m.round, true);
    add(loser, (e) => { e.matches++; e.normalMatches++; }, m.round, true);
  });
  const singleBracket = !Array.isArray(doc.brackets) || doc.brackets.length <= 1;
  const allRoundIds = [...new Set((doc.matches || []).map((m) => String(m.round)))];
  Object.entries(acc).forEach(([key, v]) => {
    v.name = displayNameFor(key, v.name);
    v.entry.allRounds = singleBracket && allRoundIds.length > 0 && !roundsBad[key]
      && allRoundIds.every((r) => roundsOk[key] && roundsOk[key].has(r));
  });
  return acc;
}

/** Writes this tournament's entries into the season (one entry per player,
 * keyed by tournamentId — so a later write replaces the earlier one).
 * `opts.live`: a «live» write while the tournament runs (2026-10-19) — marks
 * the tournament in `season.live` with the time of the write (the «● Live»
 * sign of the Standings page); any other write clears that mark.
 * `opts.totalRounds`: the tournament's rounds, for the entries' allRounds. */
export async function pushSeasonUpdate(year, tournamentId, tournamentName, date, playersList, opts = {}) {
  // Strict read: if the season cannot be read, write nothing. Writing onto
  // an empty stand-in would replace the whole season with this tournament.
  let season;
  try {
    season = await loadSeasonStrict(year);
  } catch {
    return false;
  }
  playersList.forEach((p) => {
    const key = normalizeName(p.name);
    if (!season.players[key]) season.players[key] = { name: displayNameFor(key, p.name), entries: {} };
    season.players[key].name = displayNameFor(key, p.name); // keep the person's current name
    season.players[key].entries[tournamentId] = { tournamentName, date, ...seasonEntryFromMatchLog(p, opts.totalRounds) };
  });
  const live = { ...(season.live || {}) };
  if (opts.live) live[tournamentId] = new Date().toISOString();
  else delete live[tournamentId];
  if (Object.keys(live).length > 0) season.live = live;
  else delete season.live;
  const ok = await saveSeason(year, season);
  return ok;
}

const ratio = (w, m) => (m > 0 ? w / m : null);
const entryPct = (e) => ratio(e.wins ?? e.basePoints ?? e.points ?? 0, e.matches ?? 0);

/* ---- Standings ruleset (2026-12-11.02) -----------------------------------
 * A season rule `ruleset`: "2026" (no field — the order used until now) or
 * "2027" (Προκήρυξη 2027, άρθρα 15, 17–20: win % first, then a play-off or
 * a draw for a full tie on the places that matter). */
export const RULESET_DEFAULT = "2026";
export const RULESETS = ["2026", "2027"];

/** The ruleset of a season's rules: "2027" only when stored so, else "2026". */
export function rulesetOf(rules) {
  return rules && String(rules.ruleset) === "2027" ? "2027" : RULESET_DEFAULT;
}

/** Criteria after the points in the best N, in order, per ruleset (keys of
 * `tie.detail.*.decidedBy`; "h2h" follows them, for exactly two players). */
export const SEASON_CRITERIA = {
  2026: ["sumAll", "pct", "pctBest"],
  2027: ["pct", "pctBest", "sumAll"],
};

/** The options of computeSeasonStandings for a season: its ruleset, the
 * stored play-off/draw results (sys-state.seasonTieOrder) and the last
 * qualifying place (cutoffR48, only with qualification zones). */
export function standingsOptions(sys, seasonId, rules) {
  const r = rules || rulesForSeason(sys, seasonId);
  const all = (sys && sys.seasonTieOrder) || {};
  const tieOrder = Array.isArray(all[String(seasonId)]) ? all[String(seasonId)] : [];
  return { ruleset: rulesetOf(r), tieOrder, qualCutoff: r.qualZones ? Number(r.cutoffR48) || null : null };
}

/** How a full tie on places a..b is settled under the 2027 ruleset: a group
 * with place 1 or the last qualifying place → "playoff"; one wholly inside
 * 2..(cutoff − 1) → "draw"; else (after the cut-off, or no cut-off) null =
 * a full tie as before. Without a cut-off (no zones) only place 1 counts. */
export function fullTieMethod(a, b, qualCutoff) {
  const c = Number(qualCutoff) || null;
  if (a <= 1 || (c && a <= c && b >= c)) return "playoff";
  if (c && a >= 2 && b <= c - 1) return "draw";
  return null;
}

const sameKeySet = (a, b) => a.length === b.length && a.every((k) => b.includes(k));

/** Stored play-off/draw results that no longer match a group of tied
 * players (the tie changed) — for the admin's note. */
export function staleTieOrders(rows, tieOrder) {
  const groups = [];
  (rows || []).forEach((r) => { const g = r.tie && r.tie.group; if (g && !groups.includes(g)) groups.push(g); });
  return (tieOrder || []).filter((t) => !groups.some((g) => g.applied && sameKeySet(g.keys, t.keys || [])));
}

/** Season standings, in official order. Main order: points in the best N
 * (`total`). Tie-breaks between players with the same total depend on
 * `opts.ruleset` (SEASON_CRITERIA):
 * "2026" (default — exactly the order used before 2026-12-11.02):
 * 1) points in all tournaments (`sumAll`), 2) win % in all tournaments,
 * 3) win % in the best N only (both % compared EXACTLY, not rounded);
 * "2027": 1) win % in all, 2) win % in the best N, 3) points in all;
 * then 4) head-to-head in the season — only when exactly two players are
 * still level after 1–3, and only when `headToHead(keyA, keyB) → { winsA, winsB }`
 * is given. A tie that remains is a full tie: the name below keeps the
 * table's order stable and is NOT a criterion (never shown as one).
 * "2027" only: a full tie on place 1 or on the last qualifying place
 * (`opts.qualCutoff`) is settled by a play-off, one inside the qualifying
 * places by a draw (fullTieMethod); the result, stored in
 * `opts.tieOrder` = [{ keys (final order), method, at }], applies only when
 * its players are EXACTLY the tied group.
 * Each row gets `tie`: null, or { withNames, decidedBy, ruleset, group?,
 * detail: { above, below } } — how the row compares with its tied neighbours
 * (decidedBy "sumAll" | "pct" | "pctBest" | "h2h" | "playoff" | "draw" | "full";
 * a full tie still to be settled has `settleBy` "playoff"/"draw"). `group`
 * (2027, settled or to be settled): { keys, names, from, to, method, applied, at }.
 * `completionBonus` (season rule, 2026-12-07.03): extra points for every
 * entry with allRounds — they join the entry's points (best N, total,
 * sumAll), never its wins/matches/%. Each entry gets `bonus`, each row
 * `bonusPoints` (the bonus inside the best N). 0 → exactly as before. */
export function computeSeasonStandings(season, bestOf, headToHead = null, completionBonus = 0, opts = {}) {
  const cb = Math.max(0, Math.round(Number(completionBonus) || 0));
  const ruleset = rulesetOf(opts);
  const tieOrder = ruleset === "2027" && Array.isArray(opts.tieOrder) ? opts.tieOrder : [];
  // Σ1: the name shown is the person's CURRENT name in the registry (the
  // stored copy may be older, e.g. after a rename) — no Recompute needed.
  const rows = Object.entries(season.players)
    .map(([key, p]) => {
      const entries = Object.entries(p.entries).map(([tid, e]) => {
        const bonus = cb > 0 && e.allRounds ? cb : 0;
        return { tournamentId: tid, ...e, basePoints: e.points, bonus, points: e.points + bonus };
      });
      // Best N: on equal points, the tournament with the higher win % and
      // then the more recent one counts (deterministic, in the player's favour).
      const sorted = [...entries].sort((a, b) =>
        b.points - a.points
        || (entryPct(b) ?? -1) - (entryPct(a) ?? -1)
        || String(b.date || "").localeCompare(String(a.date || "")));
      const counted = sorted.slice(0, bestOf);
      const countedIds = new Set(counted.map((e) => e.tournamentId));
      const total = counted.reduce((s, e) => s + e.points, 0);
      const sumAll = entries.reduce((s, e) => s + e.points, 0);
      const bonusPoints = counted.reduce((s, e) => s + e.bonus, 0);
      const normalWinsOnly = entries.reduce((s, e) => s + (e.wins ?? e.basePoints ?? e.points ?? 0), 0);
      const totalMatches = entries.reduce((s, e) => s + (e.matches ?? 0), 0);
      // % = regular wins ÷ total matches (the same numbers already shown in
      // the Wins and Matches columns). A player who retires still has that
      // match counted against them in Matches, so it drags their % down —
      // deliberately, so retiring isn't "free" for the percentage.
      const pctExact = ratio(normalWinsOnly, totalMatches);
      const pct = pctExact !== null ? Math.round(pctExact * 1000) / 10 : null;
      const bestWins = counted.reduce((s, e) => s + (e.wins ?? e.basePoints ?? e.points ?? 0), 0);
      const bestMatches = counted.reduce((s, e) => s + (e.matches ?? 0), 0);
      const pctBestExact = ratio(bestWins, bestMatches);
      const pctBest = pctBestExact !== null ? Math.round(pctBestExact * 1000) / 10 : null;
      return {
        key, name: displayNameFor(key, p.name), entries: sorted, countedIds, total, sumAll, bonusPoints,
        totalWins: normalWinsOnly, totalMatches, pct, pctExact, pctBest, pctBestExact, eventsPlayed: entries.length, tie: null,
      };
    });

  // Criteria 1–3 of the ruleset: the first that tells a and b apart (> 0: a ahead), else null.
  const critFns = {
    sumAll: (a, b) => b.sumAll - a.sumAll,
    pct: (a, b) => (b.pctExact ?? -1) - (a.pctExact ?? -1),
    pctBest: (a, b) => (b.pctBestExact ?? -1) - (a.pctBestExact ?? -1),
  };
  const crit = SEASON_CRITERIA[ruleset];
  const firstDiff = (a, b) => {
    for (let i = 0; i < crit.length; i++) {
      const d = critFns[crit[i]](a, b);
      if (d !== 0) return { by: crit[i], d };
    }
    return null;
  };
  const byName = (a, b) => a.name.localeCompare(b.name, "el");

  const out = [];
  const byTotal = {};
  rows.forEach((r) => { (byTotal[r.total] = byTotal[r.total] || []).push(r); });
  Object.keys(byTotal).map(Number).sort((a, b) => b - a).forEach((total) => {
    const group = byTotal[total].sort((a, b) => (firstDiff(a, b)?.d ?? 0) || byName(a, b));
    // Players still level after 1–3: head-to-head only for exactly two.
    const sub = [];
    group.forEach((r) => {
      const last = sub[sub.length - 1];
      if (last && !firstDiff(last[0], r)) last.push(r);
      else sub.push([r]);
    });
    const h2h = new Map(); // row → { winsA (its own), winsB (the other's) }
    const h2hDecided = new Set();
    sub.forEach((s) => {
      if (s.length !== 2 || !headToHead) return;
      const [a, b] = s;
      const { winsA, winsB } = headToHead(a.key, b.key);
      h2h.set(a, { own: winsA, other: winsB });
      h2h.set(b, { own: winsB, other: winsA });
      if (winsA !== winsB) h2hDecided.add(s);
      if (winsB > winsA) s.reverse();
    });
    // 2027: full ties (still level after 1–4) on the places that matter are
    // settled by a play-off or a draw; a stored result reorders the group.
    const settled = new Map(); // row → group info
    if (ruleset === "2027") {
      let place = out.length;
      sub.forEach((s) => {
        const from = place + 1;
        place += s.length;
        if (s.length < 2 || h2hDecided.has(s)) return;
        const method = fullTieMethod(from, place, opts.qualCutoff);
        if (!method) return;
        const keys = s.map((r) => r.key);
        const stored = tieOrder.find((t) => Array.isArray(t.keys) && sameKeySet(t.keys, keys));
        if (stored) s.sort((a, b) => stored.keys.indexOf(a.key) - stored.keys.indexOf(b.key));
        const info = { keys: s.map((r) => r.key), names: s.map((r) => r.name), from, to: place, method: stored ? stored.method || method : method, applied: !!stored, at: stored ? stored.at || null : null };
        s.forEach((r) => settled.set(r, info));
      });
    }
    const ordered = sub.flat();
    if (ordered.length > 1) {
      const compare = (r, o, sideAbove) => {
        const f = firstDiff(r, o);
        const values = { sumAll: [r.sumAll, o.sumAll], pct: [r.pctExact, o.pctExact], pctBest: [r.pctBestExact, o.pctBestExact] };
        if (f) return { name: o.name, ahead: !sideAbove, decidedBy: f.by, values };
        const hh = h2h.get(r);
        if (hh && hh.own !== hh.other) return { name: o.name, ahead: hh.own > hh.other, decidedBy: "h2h", values: { ...values, h2h: [hh.own, hh.other] } };
        const h2hApplies = sub.find((s) => s.includes(r)).length === 2;
        const g = settled.get(r);
        if (g && g.applied) return { name: o.name, ahead: !sideAbove, decidedBy: g.method, values, h2hApplies };
        return { name: o.name, ahead: null, decidedBy: "full", values, h2hApplies, ...(g ? { settleBy: g.method } : {}) };
      };
      ordered.forEach((r, i) => {
        const above = i > 0 ? compare(r, ordered[i - 1], true) : null;
        const below = i < ordered.length - 1 ? compare(r, ordered[i + 1], false) : null;
        r.tie = {
          withNames: ordered.filter((o) => o !== r).map((o) => o.name),
          decidedBy: (below || above).decidedBy,
          ruleset,
          ...(settled.has(r) ? { group: settled.get(r) } : {}),
          detail: { above, below },
        };
      });
    }
    out.push(...ordered);
  });
  return out;
}

/** "YYYY-MM-DD" of an ISO timestamp, in the browser's local time (Athens). */
export function isoToLocalYMD(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Moves an ISO timestamp to another calendar day, keeping its time of day
 * (so tournaments on the same day keep their original order). */
export function withLocalDate(iso, ymd) {
  const [y, m, d] = ymd.split("-").map(Number);
  if (!y || !m || !d) return iso;
  const base = iso ? new Date(iso) : new Date();
  const t = isNaN(base.getTime()) ? new Date() : base;
  return new Date(y, m - 1, d, t.getHours(), t.getMinutes(), t.getSeconds(), t.getMilliseconds()).toISOString();
}

/** The season a tournament date belongs to. The 2026 season is a one-off
 * that runs from 27/9/2025 to 31/12/2026; from 2027 a season is the
 * calendar year. Returns null for a date before the first season. */
/** Pre-5B rule (season from the date). Since 5B.2α only a FALLBACK for
 * old tournaments with no declared season, and for the very first default;
 * never used to suggest or check a tournament's season. */
export function seasonForDate(iso) {
  const ymd = isoToLocalYMD(iso);
  if (!ymd) return null;
  if (ymd >= "2027-01-01") return Number(ymd.slice(0, 4));
  if (ymd >= "2025-09-27") return 2026;
  return null;
}

/* ---- Season rules (Build 3A) ------------------------------------------
 * Each season keeps its own standings rules, set once a year from the
 * season's announcement: how many best results count, and the
 * qualification cut-offs. A season with no rules of its own inherits the
 * closest earlier season's — so changing next year's rules can never
 * rewrite a past season. Stored in the system document (seasonRules). */
export const DEFAULT_SEASON_RULES = { bestOf: 12, cutoffR32: 5, cutoffR48: 16 };

export function rulesForSeason(sys, year) {
  const all = (sys && sys.seasonRules) || {};
  const y = Number(year);
  // 5B.2α: inherit only from an earlier season of the SAME competition
  // (season ids grow with creation order; see lib/seasonRegistry.js).
  const compOf = (k) => (sys && sys.seasons && sys.seasons[String(k)] && sys.seasons[String(k)].competitionId) || DEFAULT_COMPETITION_ID;
  const comp = compOf(y);
  // Qualification zones (Player of the Year / Round of 32 / 48) are a rule
  // of the season: explicit qualZones, else only the Premier League's
  // seasons have them (no database write needed for the existing ones).
  const withZones = (r) => ({ ...r, qualZones: typeof r.qualZones === "boolean" ? r.qualZones : comp === DEFAULT_COMPETITION_ID });
  if (all[String(y)]) return withZones({ ...DEFAULT_SEASON_RULES, ...all[String(y)], inherited: false, from: y });
  const earlier = Object.keys(all).map(Number).filter((k) => !isNaN(k) && k < y && compOf(k) === comp).sort((a, b) => b - a);
  if (earlier.length) return withZones({ ...DEFAULT_SEASON_RULES, ...all[String(earlier[0])], inherited: true, from: earlier[0] });
  return withZones({ ...DEFAULT_SEASON_RULES, inherited: true, from: null });
}

/** The completion bonus of a season's rules: an integer 0–5 (0 = off). */
export function cleanCompletionBonus(v) {
  const n = Math.round(Number(v) || 0);
  return Math.max(0, Math.min(5, n));
}

/** The stored copy of a season's rules (what createSeason / saveSeasonRules
 * pin): best-of, cut-offs, the zones switch, the ELO weight, the
 * completion bonus and the standings ruleset. */
export function storedRules(r, setAt) {
  const w = Number(r.eloWeight);
  const cb = cleanCompletionBonus(r.completionBonus);
  // eloWeight (2026-12-06.01): kept only when it is not ×1, so seasons
  // without a weight store exactly what they stored before.
  // ruleset (2026-12-11.02): kept only when it is not the default "2026".
  return { bestOf: r.bestOf, cutoffR32: r.cutoffR32, cutoffR48: r.cutoffR48, qualZones: !!r.qualZones, ...(w > 0 && w !== 1 ? { eloWeight: w } : {}), ...(cb > 0 ? { completionBonus: cb } : {}), ...(rulesetOf(r) !== RULESET_DEFAULT ? { ruleset: rulesetOf(r) } : {}), setAt };
}

/* ---- Season closing (Build 3D) ------------------------------------------
 * seasonLocks: { "2026": { lockedAt } } in the system document. A locked
 * season's rules and calendar are read-only, changes to its tournaments
 * need an explicit per-tournament unlock, and a Recompute that would change
 * its standings stops and asks first. */
export function seasonLocked(sys, year) {
  return !!(sys && sys.seasonLocks && sys.seasonLocks[String(year)]);
}

/** Comparable fingerprint of a season's standings data (names ignored). */
export function seasonFingerprint(season) {
  const out = {};
  Object.keys((season && season.players) || {}).sort().forEach((k) => {
    const entries = season.players[k].entries || {};
    const keys = Object.keys(entries).sort();
    if (keys.length === 0) return;
    out[k] = keys.map((id) => {
      const e = entries[id];
      return [id, e.points, e.wins, e.matches, e.normalMatches ?? null];
    });
  });
  return JSON.stringify(out);
}

/** Statistics period filter (Build 3C): "all" or a season year. */
export function tournamentInScope(t, scope) {
  if (scope === "all") return true;
  return (Number(t.seasonYear) || seasonForDate(t.date)) === Number(scope);
}

export function scopeLabel(scope) {
  return scope === "all" ? "Όλες οι σεζόν" : `Σεζόν ${scope}`;
}

