import React, { useState, useRef, useEffect, useMemo, useCallback, useSyncExternalStore } from "react";
import {
  Trophy,
  Plus,
  X,
  ArrowRight,
  ArrowLeft,
  Download,
  Link as LinkIcon,
  Upload,
  RotateCcw,
  UserX,
  Info,
  Check,
  Search,
  Pencil,
  TrendingUp,
  ChevronDown,
  ChevronUp,
  Users,
  Save,
  Award,
  CalendarDays,
  Lock,
  Trash2,
  RefreshCw,
  Copy,
  AlertTriangle,
  LayoutGrid,
  List,
  FileSpreadsheet,
  Home,
  MoreHorizontal,
  Globe,
} from "lucide-react";
import {
  loadUserDocStrict,
  recordAccountSignIn,
  listAccountsStrict,
  listAdminUsersStrict,
  saveAdminUser,
  loadMyAdminRequestStrict,
  submitAdminRequest,
  listAdminRequestsStrict,
  decideAdminRequest,
  loadContactsStrict,
  saveContacts,
  saveRegistry,
  loadElo,
  saveElo,
  saveIndex,
  saveTournamentData,
  fetchTournamentData,
  deleteTournamentData,
  loadSeason,
  watchSeason,
  saveSeason,
  listSeasonYears,
  loadFeedItemsStrict,
  saveFeedItems,
  loadRegistryStrict,
  loadEloStrict,
  loadIndexStrict,
  loadSeasonStrict,
  fetchTournamentDataStrict,
  listSeasonYearsStrict,
  loadRankingElo,
  saveRankingElo,
} from "./firebase.js";

import { APP_BUILD_VERSION, FEATURES_SUMMARY, TECHNICAL_SUMMARY } from "./config/build.js";
import { changelogFor, changelogKey, formatChangelogDate } from "./config/changelog.js";
import { WHATS_NEW_SEEN_KEY, LANG_STORAGE_KEY } from "./config/constants.js";
import { TRANSLATIONS } from "./config/i18n.js";
import { ELO_INITIAL, eloWinProbability, applyEloRoundBatch, buildEloRoundMatches, markEloApplied, setEloGuestKeys } from "./lib/elo.js";
import {
  PERSON_DISPLAY,
  setPersonLookup,
  baseName,
  normalizeName,
  displayNameFor,
  newPersonId,
  personSpellings,
  wordsOf,
  findLookalikePersons,
  formatNameForDisplay, toLatinName,
  stripAccents, matchesSearch,
  nextRegNo,
  formatRegNo,
} from "./lib/persons.js";
import { nameSkeletons, skeletonsMinDistance, sourceSurname, titleCaseName } from "./lib/nameSkeleton.js";
import {
  pushSeasonUpdate,
  seasonEntryFromMatchLog,
  playedAllRounds,
  cleanCompletionBonus,
  seasonEntriesFromImport,
  computeSeasonStandings,
  standingsOptions,
  rulesetOf,
  staleTieOrders,
  isoToLocalYMD,
  withLocalDate,
  seasonForDate,
  rulesForSeason,
  storedRules,
  DEFAULT_SEASON_RULES,
  seasonLocked,
  seasonFingerprint,
  tournamentInScope,
  scopeLabel,
} from "./lib/seasons.js";
import { eloWeightOf, cleanEloWeight, eloWeightLabel, ELO_WEIGHT_MIN, ELO_WEIGHT_MAX } from "./lib/eloWeight.js";
import { seasonCompetitionId, seasonsOfCompetition, currentSeasonId, seasonName, nextSeasonId } from "./lib/seasonRegistry.js";
import { buildRankingElo } from "./lib/eloRanking.js";
import { addTournamentHeadToHead, headToHeadFrom, buildSeasonHeadToHead, loadTournamentForDisplay, loadStandingsImports } from "./lib/headToHead.js";
import { tieExplanation } from "./lib/seasonTiebreakText.js";
import { livePlayers, createSerialWriter, removeTournamentFromSeason, clearLiveMark, liveSeasonUpdatedAt } from "./lib/liveSeason.js";
import {
  newCalendarEntryId,
  todayYMD,
  buildCalendarView,
  calendarProgress,
  calendarEntryTitle,
  importCalendarLinks,
  importCalendarOptions,
  CAL_STATUS_LABEL,
  formatYMD,
} from "./lib/calendar.js";
import {
  DEFAULT_COMPETITION_ID,
  competitionById,
  COMPETITION_LEVEL_LABEL,
  competitionsFrom,
  countsTowardRatings,
  competitionLabel,
  competitionName,
  setRuntimeCompetitionState,
  competitionHasStandings,
  countsTowardStandings,
  competitionHasFinance,
  financeSnapshotOf,
  tournamentFinance,
  FINANCE_FIELDS,
  eloRankingsFrom,
  competitionInMainRanking,
  PRIMARY_RANKING_ID,
} from "./lib/competitions.js";
import { normClubKey, newClubId, clubsFrom, clubsActive, clubDisplay, clubColor } from "./lib/clubs.js";
import { SYS_TRASH_ID, SYS_STATE_ID, SYS_IMPORTS_ID, saveSysTrash, saveSysState } from "./lib/sysDocs.js";
import { withTieOrder, withoutTieOrder } from "./lib/seasonTieOrder.js";
import { TieGroupBar, TieOrderDialog } from "./components/SeasonTieOrder.jsx";
import { importCompetitionId, importsCountFor, sourceSheetsOf, importSeason, importDateIso, validateImportBundle, saveImportBundle, importCountsInStandings } from "./lib/imports.js";
import { MATCHLIST_FORMAT, isMatchlist, validateMatchlist, saveMatchlistImport, countedMatchlistMatches, playerMatchlistGroups } from "./lib/matchlists.js";
import { ImportBundlePreview } from "./components/ImportBundlePreview.jsx";
import { OrphanPersonsCard } from "./components/OrphanPersonsCard.jsx";
import { remapImportsPerson, orphanPersonMapEntries, suggestPersonFor } from "./lib/personMapRepair.js";
import { MatchlistPreview, MatchlistTable, PlayerMatchlists } from "./components/Matchlist.jsx";
import { SeasonFilter } from "./components/SeasonFilter.jsx";
import {
  competitionSlug,
  slugProblem,
  standingsCompetitions,
  parseSeasonHash,
  seasonHasStandings,
  standingsSeasonOptions,
  loadSeasonView,
  saveSeasonView,
  initialSeasonView,
} from "./lib/seasonView.js";
import { buildConsistencyReport, describeStaleReasons, shortTournamentLabel } from "./lib/consistency.js";
import { generatePairings, replayPlayersFromHistory, computeTiebreaks } from "./lib/swiss.js";
import { KnockoutMatches } from "./components/KnockoutMatches.jsx";
import { KnockoutStandings } from "./components/KnockoutStandings.jsx";
import { KnockoutTree } from "./components/KnockoutTree.jsx";
import { BracketTree } from "./components/BracketTree.jsx";
import { bracketNodesFromImport } from "./lib/bracketTree.js";
import { eloBatchesOfEntry, pairsByLength } from "./lib/historyEntry.js";
import {
  KO_MIN_PLAYERS, KO_MAX_PLAYERS, bracketInfo, lengthKeysFor, cleanLengths, drawBracket, setKnockoutResult, clearKnockoutResult,
  knockoutHistory, knockoutFinished, currentKnockoutRound, hasManualResults, knockoutStandings, knockoutRemaining,
  tournamentRanking, bonusRoundsOf, isKnockout, lengthOfRound, matchesOfRound, matchStates, roundName as knockoutRoundName,
} from "./lib/knockout.js";
import { canAddLatePlayer, playersPresentInRound, lateEntryRound } from "./lib/lateEntry.js";
import { LatePlayerAdd } from "./components/LatePlayerAdd.jsx";
import { cleanEliminateAfter, loadedTotalRounds, eliminationState, pairingPool, tournamentEndsAfterRound, ELIMINATION_MAX } from "./lib/elimination.js";
import { winnerTieLine } from "./lib/tournamentTiebreakText.js";
import { buildXlsx } from "./lib/xlsx.js";
import { isEmbeddedOnFederationSite, formatDate } from "./lib/utils.js";
import { ConfirmDialog } from "./components/ConfirmDialog.jsx";
import { StandingsTable } from "./components/StandingsTable.jsx";
import { CriteriaNotice } from "./components/CriteriaNotice.jsx";
import { PlayersCount } from "./components/PlayersCount.jsx";
import { CalendarPage } from "./components/CalendarPage.jsx";
import { TopBar } from "./components/TopBar.jsx";
import { BottomNav } from "./components/BottomNav.jsx";
import { TournamentHeader } from "./components/TournamentHeader.jsx";
import { UI } from "./config/i18nUi.js";
import { LangContext, browserLang } from "./config/langContext.js";
import { HomePage } from "./components/HomePage.jsx";
import { todayLocalYMD, daysBetween, upcomingCalendarEntries, seasonProgress, pickHeroState } from "./lib/home.js";
import { WinDots } from "./components/WinDots.jsx";
import { recordsBeforeRound, pairDisplayOrder } from "./lib/roundRecords.js";
import { VIEWS_CSS } from "./styles/views.js";
import { NAV_CSS } from "./styles/nav.js";
import { MOBILE_CSS } from "./styles/mobile.js";
import BusyIndicator, { BUSY_CSS } from "./components/BusyIndicator.jsx";
import { createBusyStore } from "./lib/busy.js";
import { ConsistencyReportView } from "./components/ConsistencyReportView.jsx";
import { PlayerTrendCharts } from "./components/charts.jsx";
import { MoveToTrashControl, TrashRow, EmptyTrashControl } from "./components/trash.jsx";
import { CalcuttaTab, FinanceTab } from "./components/finance.jsx";
import { watchAuth, signOutUser, resendVerification, refreshVerification } from "./lib/auth.js";
import { setPermissionUser } from "./lib/permissions.js";
import { mergeContacts, stripPrivate, splitRegistry } from "./lib/privateContacts.js";
import { LoginDialog } from "./components/LoginDialog.jsx";
import { AccountMenu, AccountNotice } from "./components/AccountMenu.jsx";
import { AdminUsersPanel } from "./components/AdminUsersPanel.jsx";
import { pendingCount } from "./lib/adminRequests.js";

/* ---------------------------------------------------------------------- */
/* Component                                                              */
/* ---------------------------------------------------------------------- */

export default function TournamentManager() {
  // #region Κατάσταση: βασικά, γλώσσα, «Σχετικά», Στατιστικά
  const idRef = useRef(0);
  const fullBackupInputRef = useRef(null);
  const makeId = () => {
    idRef.current += 1;
    return `p${idRef.current}`;
  };

  const inIframe = useRef(isEmbeddedOnFederationSite()).current;
  const [whatsNewSeen, setWhatsNewSeen] = useState(null); // last build whose changelog was opened ("" = never); null = unknown → no dot
  const [aboutTab, setAboutTab] = useState("features");
  const [expandedMatch, setExpandedMatch] = useState(null);
  const [recapText, setRecapText] = useState(null);
  const [recapLoading, setRecapLoading] = useState(false);
  const [h2hSelectedPlayer, setH2hSelectedPlayer] = useState("");
  const [h2hResult, setH2hResult] = useState(null);
  const [h2hLoading, setH2hLoading] = useState(false);
  const [h2hSearch, setH2hSearch] = useState("");
  const [h2hSortKey, setH2hSortKey] = useState("total");
  const [h2hSortDir, setH2hSortDir] = useState("desc");
  const [h2hExpandedOpponent, setH2hExpandedOpponent] = useState(null);
  const [statsResult, setStatsResult] = useState(null);
  const [statsLoading, setStatsLoading] = useState(false);
  const [seasonStatsResult, setSeasonStatsResult] = useState(null);
  const [seasonStatsLoading, setSeasonStatsLoading] = useState(false);
  const [confirmingClearFeed, setConfirmingClearFeed] = useState(false);
  const [playerDetailReturnPhase, setPlayerDetailReturnPhase] = useState("players");
  const [statsTab, setStatsTab] = useState("h2h");
  const [lang, setLang] = useState(() => {
    try {
      // 2026-11-09.06: a stored choice wins; else English only for an English browser.
      const stored = window.localStorage.getItem(LANG_STORAGE_KEY);
      return stored === "en" || stored === "el" ? stored : browserLang();
    } catch {
      return "el";
    }
  });
  // 2026-11-09.07: L.pn(name) — the player's name for display: Latin letters
  // (passport style, ΕΛΟΤ 743) when the language is English, else as stored.
  const L = useMemo(() => ({ ...TRANSLATIONS[lang], ...UI[lang], lang, pn: (n) => (lang === "en" && n ? toLatinName(n) : n) }), [lang]);
  const pn = L.pn;
  const dloc = lang === "en" ? "en-GB" : "el-GR";
  function toggleLang() {
    const next = lang === "el" ? "en" : "el";
    setLang(next);
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  }
  // #endregion Κατάσταση: βασικά, γλώσσα, «Σχετικά», Στατιστικά
  // #region Διαχειριστής / σύνδεση
  // Sign-in with Firebase Authentication (5A). An administrator is a signed-in
  // user with a verified email whose users/{uid} has role "admin" — the same
  // test the Firestore rules make. While this is being worked out the app
  // behaves as for a visitor, so no admin screen flashes up.
  const [authUser, setAuthUser] = useState(null); // { uid, email, emailVerified } or null
  const [authRights, setAuthRights] = useState("out"); // out | checking | unverified | none | disabled | admin | clubAdmin | error
  const [adminClubIds, setAdminClubIds] = useState([]); // 5C: clubs of a club administrator
  const [adminDataReady, setAdminDataReady] = useState(false); // private contacts joined into the registry
  const [showLogin, setShowLogin] = useState(false);
  // Build 2026-12-07.02: pending access requests (super administrator only),
  // for the badge on «Διαχείριση» and on the tab «Διαχειριστές».
  const [pendingAdminRequests, setPendingAdminRequests] = useState(0);
  // 5C: «admin» = super administrator (everything); «clubAdmin» = administrator
  // of the clubs in users/{uid}.clubIds. isAdminAny: any administrator; the
  // context-aware isAdmin used by the screens is defined further down.
  const isAdminAny = (authRights === "admin" || authRights === "clubAdmin") && adminDataReady;
  const isSuper = authRights === "admin" && adminDataReady;
  // Red dot on «Σχετικά»: only for changelog lines this user can see that are
  // newer than the last build whose changelog they opened.
  const hasUnseenUpdate = whatsNewSeen !== null && changelogFor(isAdminAny).some((e) => changelogKey(e) > whatsNewSeen);

  async function logoutAdmin() {
    try {
      await signOutUser();
    } catch {
      /* the listener below still sees the result */
    }
  }
  // #endregion Διαχειριστής / σύνδεση

  // #region Κατάσταση: τουρνουά, Διαχείριση, εισαγωγές, σεζόν & ημερολόγιο, σύλλογοι
  const [phase, setPhase] = useState("dashboard"); // dashboard | archive | setup | tournament | finished | season | players | elo
  const [tournamentId, setTournamentId] = useState(null);
  const [createdAt, setCreatedAt] = useState(null);
  const [tournamentName, setTournamentName] = useState("");
  const [totalRounds, setTotalRounds] = useState(5);
  // 2026-12-07.04: elimination after N losses (null = ordinary Swiss); with it,
  // totalRounds 0 = «until one is left» (lib/elimination.js).
  const [eliminateAfterLosses, setEliminateAfterLosses] = useState(null);
  const [matchLength, setMatchLength] = useState(7);
  // 2026-12-08.02: tournament format — "swiss" (default) or "knockout"
  // (bracket, lib/knockout.js); the bracket itself lives in `knockout`.
  const [format, setFormat] = useState("swiss");
  const isKO = format === "knockout";
  const [knockout, setKnockoutState] = useState(null);
  const knockoutRef = useRef(null);
  const setKnockout = (v) => { knockoutRef.current = v; setKnockoutState(v); };
  const [koLengths, setKoLengths] = useState({ qf: null, sf: null, final: null }); // setup only (null = «Μήκος αγώνα»)
  const [sideBets, setSideBets] = useState([]);
  const [calcuttaEntries, setCalcuttaEntries] = useState([]);
  // 5B.4: the tournament's copy of its competition's finances (null = before 5B.4 / not started)
  const [financeCopy, setFinanceCopyState] = useState(null);
  const financeCopyRef = useRef(null);
  const setFinanceCopy = (v) => { financeCopyRef.current = v; setFinanceCopyState(v); };
  const [finDraft, setFinDraft] = useState(null); // 5B.4: competition page → Οικονομικά draft
  const [defaultSideBetAmount, setDefaultSideBetAmount] = useState(40);
  const [addToSideBet, setAddToSideBet] = useState(false);
  const [nameDropdownOpen, setNameDropdownOpen] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [confirmingRedraw, setConfirmingRedraw] = useState(false);
  // 2026-12-08.01: late entry — the add panel and the confirmation.
  const [lateAddOpen, setLateAddOpen] = useState(false);
  const [lateConfirm, setLateConfirm] = useState(null); // { name, isNew, forced }
  const [confirmingFinish, setConfirmingFinish] = useState(false);
  const [seasonYear, setSeasonYear] = useState(new Date().getFullYear());
  const [liveStandingsEnabled, setLiveStandingsEnabled] = useState(false);
  // 2026-11-09.04: new-tournament screen — paste box, date/season editor, start confirmation.
  const [showSetupBulk, setShowSetupBulk] = useState(false);
  // Names (lower case) of players whose registry person was created while setting up this
  // tournament — they are added to the registry at once, so the registry alone can't tell.
  const [setupNewNames, setSetupNewNames] = useState(() => new Set());
  const [showSetupDate, setShowSetupDate] = useState(false);
  const [showSetupName, setShowSetupName] = useState(false);
  const [confirmingStart, setConfirmingStart] = useState(false);
  const [isOfficial, setIsOfficial] = useState(true); // Official League day — only these count in "Recompute from scratch"
  const [competitionId, setCompetitionId] = useState(DEFAULT_COMPETITION_ID); // Build 2: which competition this tournament belongs to
  const [organisation, setOrganisation] = useState(""); // Build 2: organising club; new tournaments default to the home club
  const [tournamentReturnPlayer, setTournamentReturnPlayer] = useState(null); // player card to go back to, when opened from its history
  const [metaEdit, setMetaEdit] = useState(null); // admin edit of date/season/competition/club: { date, seasonYear, competitionId, organisation }
  const [controlSeasons, setControlSeasons] = useState([]); // seasons listed on the admin page
  const [controlTab, setControlTab] = useState("overview"); // admin page sub-menu
  const [controlCompId, setControlCompId] = useState(DEFAULT_COMPETITION_ID); // 5B.2β: competition whose seasons are shown
  const [compPageOpen, setCompPageOpen] = useState(false); // 5B.2γ: the competition page (Διαχείριση → Διοργανώσεις) is open
  const [lockOverrideId, setLockOverrideId] = useState(null); // tournament allowed to change although its season is locked (this session)
  const [lockTyped, setLockTyped] = useState(""); // typed year for lock / unlock confirmations
  const [lockAction, setLockAction] = useState(null); // { kind: "lock" | "unlock" | "tournament", year }
  const [recomputeLockConflict, setRecomputeLockConflict] = useState(null); // { years, indexOverride }
  const [excelDoneAt, setExcelDoneAt] = useState(null);
  const [eloLedgerOpen, setEloLedgerOpen] = useState(null);
  const [pairingsLayout, setPairingsLayout] = useState(() => {
    try {
      return localStorage.getItem("bgfed.pairingsLayout") === "list" ? "list" : "cards";
    } catch {
      return "cards";
    }
  }); // Pairings: "cards" (default) or "list", remembered per device
  const [importsList, setImportsList] = useState(null); // null = not loaded; [] = none
  const [importPreview, setImportPreview] = useState(null); // bundle: { items: [{ doc, problems, summary, replaceId }], matching, title, problems, fileName }
  const [importTarget, setImportTarget] = useState({ competitionId: "", seasonYear: "" }); // chosen for every tournament of the bundle
  const [importProgress, setImportProgress] = useState(""); // "k/N" while saving
  const lastImportTargetRef = useRef(null); // the last choice of this visit
  const [importView, setImportView] = useState(null); // { id, doc, tab, round }
  const [importBusy, setImportBusy] = useState(false);
  const [importDateDraft, setImportDateDraft] = useState(null); // { date, dateEnd, dateAssumed }
  const [importConfirmDelete, setImportConfirmDelete] = useState(false);
  const importFileRef = useRef(null);
  const sourceFileRef = useRef(null);
  const [sourceLinkDraft, setSourceLinkDraft] = useState(null); // admin: link to the original file (e.g. Google Drive)
  const [importDocs, setImportDocs] = useState({}); // id -> imported tournament (public view, history, statistics)
  const [orphanChoices, setOrphanChoices] = useState({}); // "<importId>|<source name>" -> person (repair card)
  const [orphanBusy, setOrphanBusy] = useState(false);
  // The same, as documents with their id (head-to-head of the standings).
  const importDocsList = useMemo(() => Object.entries(importDocs).map(([id, d]) => ({ ...d, id })), [importDocs]);
  // 2026-10-24.01: imports linked to a calendar day (their calendarEntryId).
  const calendarImports = useMemo(
    () => importDocsList.filter((d) => d.calendarEntryId && !isMatchlist(d)).map((d) => ({ id: d.id, name: d.name, date: importDateIso(d.date), calendarEntryId: d.calendarEntryId })),
    [importDocsList]
  );
  const [importReturn, setImportReturn] = useState(null); // where the public imported view goes back to
  const [historyCompetition, setHistoryCompetition] = useState(""); // player card history filter
  const [statsCompetition, setStatsCompetition] = useState("all");
  const [eloPool, setEloPool] = useState(PRIMARY_RANKING_ID); // 5D: ELO page — id of the ranking shown
  const [rankingDocs, setRankingDocs] = useState({}); // 5D: stored additional rankings, loaded on demand
  const [matchPlan, setMatchPlan] = useState(null); // { rows, imports } — player matching of the imports
  const [matchBusy, setMatchBusy] = useState(false);
  const matchFileRef = useRef(null); // ELO page: player whose rating breakdown is open // final standings exported in this session
  const [statsScope, setStatsScope] = useState("all"); // Build 3C: Statistics period — "all" or a season year
  const [archiveSeason, setArchiveSeason] = useState(""); // Build 3C: tournaments list filters
  const [archiveCompetition, setArchiveCompetition] = useState("");
  const [controlSeasonYear, setControlSeasonYear] = useState(seasonForDate(new Date().toISOString()) || new Date().getFullYear());
  const [confirmingRestore, setConfirmingRestore] = useState(false);
  const [calendarEntryId, setCalendarEntryId] = useState(null); // the calendar day the open tournament belongs to
  const [calDraft, setCalDraft] = useState(null); // { year, id?, date, competitionId, note } while adding/editing a calendar day
  const [newSeasonYear, setNewSeasonYear] = useState(null); // "Νέα σεζόν" form
  const [calBusy, setCalBusy] = useState(false);
  const [showSchedule, setShowSchedule] = useState(false); // visitors' schedule on the Season page
  const [organisationClubId, setOrganisationClubId] = useState(null); // Build 3B3: organising club of the open tournament
  const [clubDraft, setClubDraft] = useState(null); // { id?, name } add / rename
  const [compDraft, setCompDraft] = useState(null); // { id?, name, ownerClubId, countsElo } add / rename a competition
  const [registryClubFilter, setRegistryClubFilter] = useState(""); // "" = all, "none" = without club, or a club id
  const [showGuests, setShowGuests] = useState(false); // dry-run of the registry numbers
  const [rulesDraft, setRulesDraft] = useState(null); // { year, bestOf, cutoffR32, cutoffR48 } while editing season rules
  // 2026-12-11.02: play-off / draw result being entered (row.tie.group + seasonId), and a save in progress.
  const [tieOrderEdit, setTieOrderEdit] = useState(null);
  const [tieOrderBusy, setTieOrderBusy] = useState(false);
  const [players, setPlayers] = useState([]);
  // 2026-12-10: the id counter never falls behind the ids already in the
  // tournament (a tournament reopened after a reload starts the counter at 0,
  // so a new player could get an existing id, e.g. "p5", and replace a player).
  useEffect(() => {
    let max = idRef.current;
    for (const p of players) {
      const m = /^p(\d+)$/.exec(p && p.id);
      if (m) max = Math.max(max, Number(m[1]));
    }
    idRef.current = max;
  }, [players]);
  const [round, setRound] = useState(1);
  const [currentPairings, setCurrentPairings] = useState(null);
  const [history, setHistory] = useState([]);
  const [newPlayerName, setNewPlayerName] = useState("");
  const [bulkText, setBulkText] = useState("");
  const [view, setView] = useState("pairings");
  const [selectedRound, setSelectedRound] = useState(1);
  const [notice, setNotice] = useState("");
  // Background work indicator (2026-11-16.01): Export All Data, Recompute ELO,
  // Recompute Βαθμολογίας. Progress lives outside React state (lib/busy.js);
  // busyActive only flips at start/end and disables those buttons.
  const busyRef = useRef(null);
  if (!busyRef.current) busyRef.current = createBusyStore();
  const busy = busyRef.current;
  const busyActive = useSyncExternalStore(busy.subscribe, busy.isActive);
  const [toast, setToast] = useState("");
  const toastTimerRef = useRef(null);

  function showToast(message) {
    setToast(message);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(""), 2500);
  }
  // #endregion Κατάσταση: τουρνουά, Διαχείριση, εισαγωγές, σεζόν & ημερολόγιο, σύλλογοι

  // #region Έλεγχος αποθηκεύσεων (κόκκινο πλαίσιο)
  /* ---- save results (Build 2) ----
   * Registry, ELO, the tournament catalogue and the RSS feed now report
   * whether they were saved. A failure stays on screen (admin banner) until
   * dismissed, naming what was not saved. If the database could not be read
   * at start-up, these writes are refused altogether: the app is then
   * holding empty stand-ins, and saving them would overwrite real data. */
  const [saveFailures, setSaveFailures] = useState([]); // [{ what, at }]
  const [startupReadFailed, setStartupReadFailed] = useState(false);
  const writesBlockedRef = useRef(false);

  function reportSaveFailure(what) {
    setSaveFailures((prev) => [...prev.filter((f) => f.what !== what), { what, at: new Date().toISOString() }]);
  }

  // Tab «Διαχειριστές» (build 2026-12-07.01): users/{uid} written by the super
  // administrator; blocked like every other write when start-up reads failed.
  async function saveAdminUserChecked(uid, data, what) {
    const label = what || "Διαχειριστής";
    if (writesBlockedRef.current) {
      reportSaveFailure(`${label} — δεν επιχειρήθηκε, γιατί η βάση δεν διαβάστηκε σωστά στην εκκίνηση`);
      return false;
    }
    const ok = await saveAdminUser(uid, data);
    if (!ok) reportSaveFailure(label);
    return !!ok;
  }

  // Access requests (build 2026-12-07.02): the super administrator marks a
  // request approved/rejected; blocked like every other write when start-up
  // reads failed; failures go to the red box.
  async function decideAdminRequestChecked(uid, status, what) {
    const label = what || "Αίτημα πρόσβασης";
    if (writesBlockedRef.current) {
      reportSaveFailure(`${label} — δεν επιχειρήθηκε, γιατί η βάση δεν διαβάστηκε σωστά στην εκκίνηση`);
      return false;
    }
    const ok = await decideAdminRequest(uid, status);
    if (!ok) reportSaveFailure(label);
    return !!ok;
  }

  async function guardedSave(saveFn, what, arg) {
    if (writesBlockedRef.current) {
      reportSaveFailure(`${what} — δεν επιχειρήθηκε, γιατί η βάση δεν διαβάστηκε σωστά στην εκκίνηση`);
      return false;
    }
    const ok = await saveFn(arg);
    if (!ok) reportSaveFailure(what);
    return !!ok;
  }

  // Players' private details (5A). contactsRef: what was read for this
  // administrator (none | loaded | failed). registrySplitRef: the public
  // registry no longer holds private fields (contactsVersion: 1).
  const contactsRef = useRef({ status: "none", data: null });
  const registrySplitRef = useRef(false);

  /** Saves the registry. Once split, the public part goes to meta/registry
   * and the private part to private/contacts — never from details that were
   * not read successfully, which would wipe everybody's contacts. */
  async function saveRegistryChecked(data) {
    if (!(registrySplitRef.current || data.contactsVersion === 1)) {
      return guardedSave(saveRegistry, "Μητρώο παικτών", data);
    }
    if (contactsRef.current.status !== "loaded") {
      reportSaveFailure("Μητρώο παικτών — δεν επιχειρήθηκε, γιατί τα στοιχεία επικοινωνίας δεν διαβάστηκαν");
      return false;
    }
    const { publicRegistry, contacts } = splitRegistry(data, contactsRef.current.data);
    if (!(await guardedSave(saveContacts, "Στοιχεία επικοινωνίας", contacts))) return false;
    contactsRef.current = { status: "loaded", data: contacts };
    const ok = await guardedSave(saveRegistry, "Μητρώο παικτών", publicRegistry);
    if (ok) registrySplitRef.current = true;
    return ok;
  }
  const saveEloChecked = (data) => guardedSave(saveElo, "Κατάταξη ELO", data);
  const saveIndexChecked = (list) => guardedSave(saveIndex, "Κατάλογος τουρνουά", list);
  const saveFeedItemsChecked = (items) => guardedSave(saveFeedItems, "RSS feed", items);

  /** After the app itself saved a new ELO (end of tournament, live round),
   * show it at once instead of the copy read when the app was opened. */
  function showFreshElo(elo) {
    setEloData(elo);
    setEloTimeline(null);
    setPlayerMatchStatsCache({});
  }
  // #endregion Έλεγχος αποθηκεύσεων (κόκκινο πλαίσιο)

  // #region Κατάσταση: αρχείο, Βαθμολογία, μητρώο, ELO, κάδος, μόνιμα ID
  const [archive, setArchive] = useState([]);
  const [searchName, setSearchName] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [showAllArchive, setShowAllArchive] = useState(false);

  const [seasonBrowseYear, setSeasonBrowseYear] = useState(seasonForDate(new Date().toISOString()) || new Date().getFullYear());
  const [seasonYearsAvailable, setSeasonYearsAvailable] = useState([]);
  const [seasonBrowseComp, setSeasonBrowseComp] = useState(DEFAULT_COMPETITION_ID); // 5B.3: competition on the standings page
  const [seasonData, setSeasonData] = useState({ players: {} });
  const [seasonDataYear, setSeasonDataYear] = useState(null); // season whose standings are in seasonData (null = loading)
  const [seasonH2H, setSeasonH2H] = useState({ year: null, fn: null, failed: false }); // tie-break 4: head-to-head of the season shown
  const seasonLinkRef = useRef(null); // #season/<slug>[/<season>] of the start-up link, applied once the settings load
  const [expandedPlayer, setExpandedPlayer] = useState(null);

  const [registry, setRegistry] = useState({ players: {} });
  const [registryLoaded, setRegistryLoaded] = useState(false);
  const [registrySearch, setRegistrySearch] = useState("");
  const [expandedRegistryPlayer, setExpandedRegistryPlayer] = useState(null);
  const [contactDraft, setContactDraft] = useState(null);
  const [confirmingDeletePlayer, setConfirmingDeletePlayer] = useState(null);
  const [playerHistoryCache, setPlayerHistoryCache] = useState({});
  const [playerMatchStatsCache, setPlayerMatchStatsCache] = useState({});
  const [playerDetailTab, setPlayerDetailTab] = useState("contact"); // contact | stats
  const [eloTimeline, setEloTimeline] = useState(null); // null = not computed yet
  const [eloTimelineLoading, setEloTimelineLoading] = useState(false);
  const [newMembershipYear, setNewMembershipYear] = useState(new Date().getFullYear());
  const [nameDisplayMode, setNameDisplayMode] = useState("normal"); // normal | upper | greeklish
  const [eloData, setEloData] = useState({ players: {} });
  setPersonLookup(registry);
  const [trash, setTrash] = useState([]); // tournaments moved to the trash (restorable)
  const [sysState, setSysState] = useState({}); // lastExportAt, purgedIds
  const [sysLoaded, setSysLoaded] = useState(false); // the system document has been read
  const sn = (id) => seasonName(sysState, id); // 5B.2β: display name of a season id
  // 5B.4: finances of the open tournament (its copy, or the competition switch before it starts)
  const tFinBase = financeCopy ? tournamentFinance(financeCopy, competitionId) : { ...tournamentFinance(null, competitionId), enabled: competitionHasFinance(competitionsFrom(sysState).find((c) => c.id === competitionId)) };
  // 2026-12-08.02: a knockout has no finances (prizes, Calcutta, side bets).
  // 2026-12-08.03: nor a Swiss with elimination (prizes and Calcutta go by rounds).
  const tFin = isKO || eliminateAfterLosses ? { ...tFinBase, enabled: false } : tFinBase;
  // 5C: may the signed-in administrator edit things of this competition?
  const canEditCompetition = (compId) => {
    if (isSuper) return true;
    if (!isAdminAny) return false;
    const comp = competitionsFrom(sysState).find((c) => c.id === (compId || DEFAULT_COMPETITION_ID));
    return !!comp && adminClubIds.includes(String(comp.ownerClubId));
  };
  // Context-aware: inside a tournament, admin rights only for the clubs'
  // own competitions; on a player card, only for players of the clubs.
  const isAdmin = ["setup", "tournament", "finished"].includes(phase)
    ? canEditCompetition(competitionId)
    : phase === "playerDetail" && !isSuper
      ? isAdminAny && !!expandedRegistryPlayer && adminClubIds.includes(String(registry.players?.[expandedRegistryPlayer]?.clubId || ""))
      : phase === "trash"
        ? isSuper // trash: super administrator only
        : isAdminAny; // registry («players»): a club administrator sees only the players of their clubs
  const tOrgLabel = clubDisplay(sysState, (competitionsFrom(sysState).find((c) => c.id === competitionId) || {}).ownerClubId, "Φορέας");
  setRuntimeCompetitionState(sysState);
  setEloGuestKeys(Object.keys(registry.players || {}).filter((k) => registry.players[k]?.guest)); // 5D: guests play at a fresh 1500
  const [health, setHealth] = useState(null); // result of buildConsistencyReport (admin only)
  const [consistencyReport, setConsistencyReport] = useState(null);
  const [consistencyLoading, setConsistencyLoading] = useState(false);
  const [consistencyError, setConsistencyError] = useState("");
  const [trashBusy, setTrashBusy] = useState(false);
  const [identityPrompt, setIdentityPrompt] = useState(null); // "is it the same player?" question
  const [mergeFor, setMergeFor] = useState(null);
  const [mergeTarget, setMergeTarget] = useState("");
  const [mergeRecompute, setMergeRecompute] = useState(true);
  const [confirmingOfficial, setConfirmingOfficial] = useState(false);
  const [officialRecompute, setOfficialRecompute] = useState(true);
  const [trashAction, setTrashAction] = useState(null); // { type: "restore" | "purge" | "unofficial", id }
  // #endregion Κατάσταση: αρχείο, Βαθμολογία, μητρώο, ELO, κάδος, μόνιμα ID

  // #region Φόρτωση & εκκίνηση
  // Minimal deep-link support: a link ending in #season or #elo opens
  // straight into that tab, instead of always landing on the Dashboard.
  // Read once on load only — normal in-app navigation stays state-based.
  useEffect(() => {
    const hash = window.location.hash.replace("#", "");
    if (hash === "season") setPhase("season");
    else if (parseSeasonHash(hash)) { seasonLinkRef.current = parseSeasonHash(hash); setPhase("season"); }
    else if (hash === "calendar") setPhase("calendar"); // Σ3
    else if (hash === "elo") setPhase("elo");
    else if (hash === "elo-national") { setEloPool(PRIMARY_RANKING_ID); setPhase("elo"); }
    else if (hash === "about") setPhase("about");
    else if (hash.startsWith("tournament=")) openArchived(hash.slice("tournament=".length));
  }, []);

  // Flag the "Σχετικά" nav button with a red dot once per browser per build,
  // instead of forcing an interruption — pure localStorage, no Firestore.
  useEffect(() => {
    try {
      setWhatsNewSeen(window.localStorage.getItem(WHATS_NEW_SEEN_KEY) || "");
    } catch {
      // localStorage unavailable (private mode, etc.) — just skip silently.
    }
  }, []);

  function dismissWhatsNew() {
    setWhatsNewSeen(APP_BUILD_VERSION);
    try {
      window.localStorage.setItem(WHATS_NEW_SEEN_KEY, APP_BUILD_VERSION);
    } catch {
      // ignore
    }
  }

  // Sign-in state (5A): who is signed in and whether users/{uid} makes them
  // an administrator. Also clears the old shared-password flag that earlier
  // builds left in this browser (best effort).
  useEffect(() => {
    try {
      window.localStorage.removeItem("bgfed-admin-unlocked");
    } catch {
      /* ignore */
    }
    let seq = 0;
    return watchAuth(async (user) => {
      const mine = ++seq;
      if (!user) {
        setAuthUser(null);
        setAuthRights("out");
        return;
      }
      setAuthUser({ uid: user.uid, email: user.email, emailVerified: user.emailVerified });
      // Sign-in record accounts/{uid} (tab «Διαχειριστές»): every signed-in
      // user, administrator or not; best effort — a failure only warns.
      recordAccountSignIn(user);
      if (!user.emailVerified) {
        setAuthRights("unverified");
        return;
      }
      // A token refresh re-checks the rights without hiding admin screens meanwhile.
      setAuthRights((r) => (r === "admin" || r === "clubAdmin" ? r : "checking"));
      let rights;
      let clubIds = [];
      try {
        const d = await loadUserDocStrict(user.uid);
        rights = d && d.role === "admin" ? "admin" : d && d.role === "clubAdmin" ? "clubAdmin" : d && d.role === "disabled" ? "disabled" : "none";
        // clubIds: an array of club ids; a single string (typed as string in the
        // console instead of array) is accepted too. Spaces are ignored.
        if (rights === "clubAdmin") clubIds = (Array.isArray(d.clubIds) ? d.clubIds : typeof d.clubIds === "string" ? [d.clubIds] : []).map((x) => String(x).trim()).filter(Boolean);
      } catch {
        rights = "error";
      }
      if (mine === seq) {
        setAdminClubIds(clubIds);
        setAuthRights(rights);
      }
    });
  }, []);

  // Every database write asks can() with the current user (firebase.js).
  useEffect(() => {
    setPermissionUser(authUser ? { uid: authUser.uid, email: authUser.email, isAdmin: isAdminAny, isSuper, clubIds: adminClubIds } : null);
  }, [authUser, isAdminAny, isSuper, adminClubIds]);

  // Build 2026-12-07.02: the number of pending access requests, read once per
  // visit when the user turns out to be a super administrator (nobody else
  // reads the list). A failed read shows no badge and no error, only a warning.
  const adminRequestsLoadedRef = useRef(false);
  useEffect(() => {
    if (!isSuper || adminRequestsLoadedRef.current) return;
    adminRequestsLoadedRef.current = true;
    listAdminRequestsStrict().then(
      (list) => setPendingAdminRequests(pendingCount(list)),
      (e) => console.warn("Δεν διαβάστηκαν τα αιτήματα πρόσβασης:", e?.code || e)
    );
  }, [isSuper]);
  const onAdminRequestsChanged = useCallback((list) => setPendingAdminRequests(pendingCount(list)), []);

  // 5C: a club administrator has only the «Διοργανώσεις» page of Διαχείριση.
  useEffect(() => {
    if (isAdminAny && !isSuper && controlTab !== "competitions") setControlTab("competitions");
  }, [isAdminAny, isSuper, controlTab]);

  // The competitions page counts imported tournaments too: load the imports
  // list when it opens (one try per opening; a failed read leaves it null,
  // shows a toast, and the delete button stays hidden).
  const importsAutoLoadRef = useRef(false);
  useEffect(() => {
    if (importsList !== null) { importsAutoLoadRef.current = false; return; }
    if (phase !== "control" || controlTab !== "competitions" || importsAutoLoadRef.current) return;
    importsAutoLoadRef.current = true;
    loadImportsList();
  }, [phase, controlTab, importsList]);

  // An administrator reads private/contacts (strictly) and works with the
  // joined registry; a visitor never reads it. If the read FAILS, every
  // write is blocked: saving the registry then would wipe everybody's
  // details. Signing out forgets them again.
  useEffect(() => {
    if (authRights !== "admin" && authRights !== "clubAdmin") {
      if (adminDataReady && authRights !== "checking") {
        setAdminDataReady(false);
        contactsRef.current = { status: "none", data: null };
        setRegistry((r) => (registrySplitRef.current ? stripPrivate(r) : r));
      }
      return;
    }
    if (!registryLoaded || adminDataReady) return;
    let cancelled = false;
    (async () => {
      let contacts = null;
      try {
        contacts = await loadContactsStrict();
      } catch {
        if (cancelled) return;
        contactsRef.current = { status: "failed", data: null };
        writesBlockedRef.current = true;
        setStartupReadFailed(true);
        reportSaveFailure("Στοιχεία επικοινωνίας — δεν διαβάστηκαν· όλες οι αποθηκεύσεις μπλοκαρίστηκαν. Ανανέωσε τη σελίδα.");
        setRegistry((r) => mergeContacts(r, null));
        setAdminDataReady(true);
        return;
      }
      if (cancelled) return;
      contactsRef.current = { status: "loaded", data: contacts };
      setRegistry((r) => mergeContacts(r, registrySplitRef.current ? contacts : null));
      setAdminDataReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [authRights, registryLoaded, adminDataReady]);

  useEffect(() => {
    async function init() {
      // Every start-up read is STRICT: a read that fails (offline, timeout)
      // throws instead of looking like "nothing stored yet". Without this, a
      // single failed read would look like an empty database. On failure
      // nothing is written and every later registry/ELO/catalogue save is
      // refused.
      let index, trashList, sys, registryData;
      try {
        index = await loadIndexStrict();
        const trashDoc = await fetchTournamentDataStrict(SYS_TRASH_ID);
        trashList = trashDoc && Array.isArray(trashDoc.list) ? trashDoc.list : [];
        const sysDoc = await fetchTournamentDataStrict(SYS_STATE_ID);
        sys = sysDoc && typeof sysDoc === "object" ? sysDoc : {};
        registryData = await loadRegistryStrict();
        registrySplitRef.current = registryData.contactsVersion === 1;
      } catch {
        writesBlockedRef.current = true;
        setStartupReadFailed(true);
        return;
      }
      setTrash(trashList);
      setSysState(sys);
      setSysLoaded(true);
      // Build Σ1: the bootstrap of an EMPTY database (seed registry, historical
      // season 2026, initial ELO, re-creation of the historical days) was
      // removed — the production database has all of it, and the backups
      // (Export All Data) cover a restore.
      setRegistry(registryData);
      setRegistryLoaded(true);

      setArchive(index);
    }
    init();
  }, []);

  useEffect(() => {
    if (!["tournament", "finished", "setup"].includes(phase)) setTournamentReturnPlayer(null);
  }, [phase]);

  // Build 2: the Season and Season-statistics pages open on the current
  // season — or, while it has no results yet (e.g. 1 January, before the
  // first tournament of the year), on the most recent season that has.
  // 2026-10-15: once the settings are loaded; a #season/<slug> link wins,
  // then the choice this browser remembers (localStorage).
  useEffect(() => {
    if (!sysLoaded) return;
    let cancelled = false;
    (async () => {
      const allYears = await listSeasonYears();
      const chosen = initialSeasonView(sysState, allYears, seasonLinkRef.current, loadSeasonView());
      seasonLinkRef.current = null;
      if (cancelled) return;
      if (chosen) {
        setSeasonBrowseComp(chosen.comp);
        setSeasonBrowseYear(chosen.season);
        return;
      }
      const current = currentSeasonId(sysState, DEFAULT_COMPETITION_ID, allYears);
      const years = allYears.filter((y) => y <= current && seasonCompetitionId(sysState, y) === DEFAULT_COMPETITION_ID).sort((a, b) => b - a);
      let pick = current;
      for (const y of years) {
        const sz = await loadSeason(y);
        if (Object.values(sz.players || {}).some((p) => Object.keys(p.entries || {}).length > 0)) {
          pick = y;
          break;
        }
      }
      if (cancelled) return;
      setSeasonBrowseComp(DEFAULT_COMPETITION_ID);
      setSeasonBrowseYear(pick);
    })();
    return () => {
      cancelled = true;
    };
  }, [sysLoaded]);

  useEffect(() => {
    if (phase === "tournament") setSelectedRound(round);
    if (phase === "finished") setSelectedRound(totalRounds);
  }, [phase, round, totalRounds]);

  useEffect(() => {
    loadElo().then(setEloData);
  }, []);

  // The ELO page always shows what is in the database now (e.g. after
  // another device closed a tournament). A failed read keeps what is shown.
  useEffect(() => {
    if (phase !== "elo") return;
    loadEloStrict().then(setEloData).catch(() => {});
  }, [phase]);

  useEffect(() => {
    if (!expandedRegistryPlayer || !registry.players[expandedRegistryPlayer]) {
      setContactDraft(null);
      return;
    }
    const p = registry.players[expandedRegistryPlayer];
    setContactDraft({ name: p.name, club: p.club, clubId: p.clubId || null, guest: !!p.guest, email: p.email, phone: p.phone, hasDiscount: !!p.hasDiscount, discountAmount: p.discountAmount ?? 32 });
  }, [expandedRegistryPlayer]);

  useEffect(() => {
    if (phase !== "season") return;
    listSeasonYears().then((years) => {
      const opened = Object.keys(sysState.seasonCalendars || {}).map(Number).filter((y) => !isNaN(y));
      const all = [...new Set([seasonBrowseYear, ...years, ...opened])].sort((a, b) => b - a);
      setSeasonYearsAvailable(all);
    });
    // 2026-10-19: the page listens to the season and refreshes by itself;
    // if listening isn't possible, a single read as before.
    let cancelled = false;
    let unsubscribe = null;
    const y = seasonBrowseYear;
    const apply = (d) => {
      if (cancelled) return;
      setSeasonData(d);
      setSeasonDataYear(y);
    };
    const readOnce = () => { if (!cancelled) loadSeason(y).then(apply); };
    try {
      unsubscribe = watchSeason(y, apply, readOnce);
    } catch {
      readOnce();
    }
    return () => {
      cancelled = true;
      if (unsubscribe) unsubscribe();
    };
  }, [phase, seasonBrowseYear]);

  // 2026-11-09.05: home page — standings (top 5 per competition with
  // standings), the latest results with their winners and the running
  // tournament of today. Read on each visit of the home page; tournament
  // reads go through the per-visit cache of firebase.js.
  const [homeStandings, setHomeStandings] = useState({});
  const [homeRecent, setHomeRecent] = useState([]);
  const [homeLive, setHomeLive] = useState(null);
  const [homeComp, setHomeComp] = useState(DEFAULT_COMPETITION_ID);
  useEffect(() => {
    if (phase !== "dashboard") return undefined;
    let cancelled = false;
    (async () => {
      const comps = competitionsFrom(sysState).filter((c) => competitionHasStandings(c));
      const st = {};
      for (const c of comps) {
        const sid = currentSeasonId(sysState, c.id);
        try {
          const season = await loadSeason(sid);
          const rules = rulesForSeason(sysState, sid);
          const rows = computeSeasonStandings(season || { players: {} }, rules.bestOf, null, rules.completionBonus, standingsOptions(sysState, sid, rules));
          st[c.id] = { seasonId: sid, rules, rows: rows.slice(0, 5).map((r, i) => ({ key: r.key, name: r.name, total: r.total, rank: i + 1 })), all: rows.length };
        } catch {
          st[c.id] = { seasonId: sid, rules: rulesForSeason(sysState, sid), rows: [], all: 0 };
        }
      }
      if (!cancelled) setHomeStandings(st);

      const today = todayLocalYMD();
      const liveT = archive.find((t) => t.status === "In progress" && t.isOfficial && isoToLocalYMD(t.date) === today);
      if (liveT) {
        try {
          const d = await loadTournamentForDisplay(liveT.id);
          let prs = (d && d.currentPairings && d.currentPairings.pairs) || [];
          let koRound = null;
          // 2026-12-08.02: a knockout's current round — the matches to be played.
          if (d && d.format === "knockout" && d.knockout) {
            const st = matchStates(d.knockout);
            const kr = d.round || 1;
            prs = matchesOfRound(d.knockout, kr).filter((m) => st[m.id].status !== "void" && !(m.result && (m.result.method === "bye" || m.result.method === "walkover")));
            // 2026-12-08.03: the round's name instead of «Γύρος N/M» (HomePage).
            koRound = { round: kr, rounds: d.knockout.rounds };
          }
          if (!cancelled) setHomeLive({ id: liveT.id, name: liveT.name, round: d?.round || 1, totalRounds: d?.totalRounds || liveT.totalRounds, koRound, players: (d?.players || []).length, done: prs.filter((p) => p.result).length, total: prs.length });
        } catch { if (!cancelled) setHomeLive(null); }
      } else if (!cancelled) setHomeLive(null);

      const done = archive.filter((t) => t.status === "Completed" && t.isOfficial).map((t) => ({ id: t.id, name: t.name, date: isoToLocalYMD(t.date), imported: false }));
      const imps = importDocsList
        .filter((d) => !isMatchlist(d) && Array.isArray(d.placements) && d.placements.some((p) => Number(p.position) === 1))
        .map((d) => ({ id: d.id, name: d.name, date: isoToLocalYMD(importDateIso(d.date) || d.importedAt), imported: true, doc: d }));
      const latest = [...done, ...imps].filter((t) => t.date).sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 4);
      const out = [];
      for (const t of latest) {
        if (t.imported) {
          const p1 = t.doc.placements.find((p) => Number(p.position) === 1);
          const k = p1 && t.doc.personMap ? t.doc.personMap[p1.name] : null;
          out.push({ id: t.id, name: t.name, date: t.date, imported: true, winner: k && registry.players?.[k] ? registry.players[k].name : p1?.name, winnerKey: k || null, podium: null, players: (t.doc.placements || []).length });
          continue;
        }
        try {
          const d = await loadTournamentForDisplay(t.id);
          const rows = tournamentRanking(d || {}, d?.players || []);
          out.push({
            id: t.id, name: t.name, date: t.date, imported: false,
            winner: rows[0] ? rows.filter((r) => r.rank === 1).map((r) => r.name).join(" · ") : null,
            winnerKey: rows[0] ? normalizeName(rows[0].name) : null,
            players: (d?.players || []).length,
            // 2026-12-08.03: a knockout's podium = places 1–3 of its standings
            // (both players of a shared 3rd place); the Swiss as before.
            podium: (isKnockout(d) ? rows.filter((r) => r.rank != null && r.rank <= 3).slice(0, 4) : rows.slice(0, 3)).map((r, i) => {
              const w = isKnockout(d) ? r.koWins : r.wins;
              return { place: r.rank || i + 1, shared: isKnockout(d) && !!r.shared, name: r.name, key: normalizeName(r.name), detail: `${w} ${w === 1 ? "νίκη" : "νίκες"}` };
            }),
          });
        } catch {
          out.push({ id: t.id, name: t.name, date: t.date, imported: false, winner: null, podium: null });
        }
      }
      if (!cancelled) setHomeRecent(out);
    })();
    return () => { cancelled = true; };
  }, [phase, archive, sysState, importDocsList]);

  // Tie-break 4 (head-to-head) of the season shown: from the counting
  // tournaments of the catalogue, read once per visit (cache).
  useEffect(() => {
    if (phase !== "season") return;
    let cancelled = false;
    const y = seasonBrowseYear;
    buildSeasonHeadToHead(archive, y, loadTournamentForDisplay, null, importDocsList).then(
      (fn) => { if (!cancelled) setSeasonH2H({ year: y, fn, failed: false }); },
      () => { if (!cancelled) setSeasonH2H({ year: y, fn: null, failed: true }); }
    );
    return () => {
      cancelled = true;
    };
  }, [phase, seasonBrowseYear, archive, importDocsList]);

  // Imported tournaments are public (read-only): load them once for everyone.
  useEffect(() => {
    refreshImports();
  }, []);

  // A new set of imported tournaments changes every player's history.
  useEffect(() => {
    setPlayerHistoryCache({});
  }, [importDocs]);

  // A calendar link that no longer fits the chosen season is dropped.
  useEffect(() => {
    if (phase !== "setup" || !calendarEntryId) return;
    if (!buildCalendarView(sysState, seasonYear, archive, calendarImports).some((e) => e.id === calendarEntryId)) setCalendarEntryId(null);
  }, [phase, seasonYear]);

  useEffect(() => {
    if (phase !== "control") return;
    const current = currentSeasonId(sysState, DEFAULT_COMPETITION_ID);
    const opened = [...Object.keys(sysState.seasonCalendars || {}), ...Object.keys(sysState.seasonRules || {})].map(Number).filter((y) => !isNaN(y));
    listSeasonYears().then((years) => setControlSeasons([...new Set([current, ...years, ...opened])].sort((x, y) => y - x)));
  }, [phase, sysState.seasonCalendars, sysState.seasonRules]);

  // The Statistics period selector needs the list of seasons.
  useEffect(() => {
    if (phase !== "h2h") return;
    listSeasonYears().then((years) => setSeasonYearsAvailable([...years].sort((a, b) => b - a)));
  }, [phase]);
  // #endregion Φόρτωση & εκκίνηση

  /* ---- archive persistence ---- */

  // #region Τουρνουά & γύροι
  function currentSnapshot() {
    return { tournamentName, totalRounds, ...(eliminateAfterLosses ? { eliminateAfterLosses } : {}), ...(format === "knockout" ? { format, knockout: knockoutRef.current } : {}), matchLength, seasonYear, competitionId, organisation, organisationClubId, calendarEntryId, liveStandingsEnabled, isOfficial, sideBets, calcuttaEntries, finance: financeCopyRef.current, phase, players, round, currentPairings, history, createdAt };
  }

  async function persistCurrent(nextPhase, nextRound, nextPlayers, nextPairings, nextHistory, nextSideBets = sideBets, nextCalcuttaEntries = calcuttaEntries, nextTotalRounds = totalRounds, override = {}) {
    if (!tournamentId) return;
    const snapshot = {
      tournamentName,
      totalRounds: nextTotalRounds,
      ...(eliminateAfterLosses ? { eliminateAfterLosses } : {}),
      ...(format === "knockout" ? { format: "knockout", knockout: knockoutRef.current } : {}),
      matchLength,
      seasonYear,
      competitionId,
      organisation,
      organisationClubId,
      calendarEntryId,
      liveStandingsEnabled,
      isOfficial,
      sideBets: nextSideBets,
      calcuttaEntries: nextCalcuttaEntries,
      finance: financeCopyRef.current,
      phase: nextPhase,
      players: nextPlayers,
      round: nextRound,
      currentPairings: nextPairings,
      history: nextHistory,
      createdAt,
      ...override, // 2026-12-08.02: values set in the same step (knockout start)
    };
    if (!(await saveTournamentData(tournamentId, snapshot))) reportSaveFailure(`Τουρνουά «${tournamentName || tournamentId}»`);
    setArchive((prev) => {
      const next = prev.filter((t) => t.id !== tournamentId);
      next.push({
        id: tournamentId,
        name: tournamentName || "Untitled",
        date: createdAt,
        status: nextPhase === "finished" ? "Completed" : "In progress",
        totalRounds: nextTotalRounds,
        isOfficial,
        seasonYear,
        competitionId,
        calendarEntryId: calendarEntryId || null,
        ...(format === "knockout" ? { format: "knockout" } : {}),
      });
      saveIndexChecked(next);
      return next;
    });
  }

  // Live standings per result (2026-10-19): every season write of a running
  // tournament goes through one serial writer (read-change-write of the
  // whole season document — never two at once).
  const liveSeasonWriterRef = useRef(null);
  if (!liveSeasonWriterRef.current) {
    liveSeasonWriterRef.current = createSerialWriter({
      delay: 1000,
      onFailure: () => showToast("Η ζωντανή Βαθμολογία δεν ενημερώθηκε· θα ξαναδοκιμάσει στο επόμενο αποτέλεσμα ή στο κλείσιμο του γύρου."),
    });
  }

  // 2026-11-09.01: the ELO writes of a running tournament (one per closed
  // round, read-change-write of the whole ELO) go through their own serial
  // writer too — never two at once, so a slow write can't be overwritten by
  // the next round's. The last round's close waits for it.
  const eloWriterRef = useRef(null);
  if (!eloWriterRef.current) eloWriterRef.current = createSerialWriter({ delay: 0 });

  function liveSeasonActive() {
    return liveStandingsEnabled && competitionHasStandings(competitionById(competitionId));
  }

  /** A season write of this tournament's players, tried twice (saveSeason
   * honestly reports success/failure). */
  function seasonWriteJob(playersNow, live, totalRoundsNow = totalRounds) {
    const write = () => pushSeasonUpdate(seasonYear, tournamentId, tournamentName || "Untitled", createdAt, playersNow, { live, totalRounds: totalRoundsNow });
    return async () => {
      let ok = await write();
      if (!ok) {
        await new Promise((r) => setTimeout(r, 800));
        ok = await write();
      }
      return ok;
    };
  }

  /** With live update on: the standings as they are right now (finished
   * rounds + the current round's results so far + its bye), written ~1 s
   * later; a newer result replaces a write still waiting. */
  function scheduleLiveSeason(nextPlayers, nextHistory, nextRound, nextPairing) {
    if (!liveSeasonActive()) return;
    liveSeasonWriterRef.current.schedule(seasonWriteJob(livePlayers(nextPlayers, nextHistory, nextRound, nextPairing), true));
  }

  /* ---- setup phase ---- */

  function goToNewTournament() {
    setTournamentId(`t${Date.now()}`);
    setCreatedAt(new Date().toISOString());
    setTournamentName("");
    setTotalRounds(5);
    setEliminateAfterLosses(null);
    setMatchLength(7);
    setFormat("swiss");
    setKnockout(null);
    setKoLengths({ qf: null, sf: null, final: null });
    setSideBets([]);
    setCalcuttaEntries([]);
    setFinanceCopy(null);
    // 5C: a club administrator starts on the first competition of their clubs.
    const startComp = isSuper ? DEFAULT_COMPETITION_ID : (competitionsFrom(sysState).find((c) => canEditCompetition(c.id)) || {}).id || DEFAULT_COMPETITION_ID;
    setSeasonYear(currentSeasonId(sysState, startComp));
    setCompetitionId(startComp);
    // The organiser is the club that owns the competition (for a club
    // administrator, their own club — not the Federation).
    const startOwner = (competitionsFrom(sysState).find((c) => c.id === startComp) || {}).ownerClubId || sysState.homeClubId || null;
    setOrganisation(clubsActive(sysState) ? clubDisplay(sysState, startOwner, sysState.homeClub) : sysState.homeClub || "");
    setOrganisationClubId(clubsActive(sysState) ? startOwner : null);
    setCalendarEntryId(null);
    // 2026-11-09.04: «live update» is on by default for a new tournament
    // (decision of Giannis — it was easy to forget on the pairings screen).
    setLiveStandingsEnabled(true);
    setSetupNewNames(new Set());
    setShowSetupBulk(false);
    setShowSetupDate(false);
    setConfirmingStart(false);
    setIsOfficial(true);
    setPlayers([]);
    // Prefill from the next open calendar day (current season, then next) of
    // the competition the new tournament starts on — for a club administrator
    // their own, never the Premier League's calendar.
    const cur = currentSeasonId(sysState, startComp);
    const later = seasonsOfCompetition(sysState, startComp).map((s) => s.id).filter((id) => id > cur);
    for (const y of [cur, ...later]) {
      const view = buildCalendarView(sysState, y, archive, calendarImports);
      const open = view.find((e) => !e.tournament && e.status === "scheduled");
      if (open) {
        applyCalendarEntry(open, y);
        break;
      }
    }
    setRound(1);
    setCurrentPairings(null);
    setHistory([]);
    setNotice("");
    setPhase("setup");
    setConfirmingDelete(false);
  }

  /** Matches a typed name to an existing registry player — but only when
   * unambiguous. A shared first name (very common in Greek) must never be
   * enough on its own; this requires every token of the shorter name to
   * appear in the other, and only returns a match if exactly one registry
   * player qualifies. Anything less certain is treated as a new player,
   * never a guess — mixing up two different people is far worse than an
   * occasional duplicate registry entry. */
  function findRegistryMatch(typedName) {
    // 1) the exact spelling, or any spelling this person ever had
    const key = normalizeName(typedName);
    if (registry.players[key]) return registry.players[key];
    // 2) the same words, ignoring accents and capitals
    const typed = stripAccents(baseName(typedName));
    for (const p of Object.values(registry.players)) {
      if (personSpellings(p).some((s) => stripAccents(s) === typed)) return p;
    }
    // 3) every typed word belongs to exactly one person (e.g. just a surname)
    const tokens = typed.split(/\s+/).filter(Boolean);
    if (tokens.length === 0) return null;
    // After the migration only a PART of a name (e.g. a surname) matches on its
    // own; the same words in another order are left to the "same player?" question.
    const allowReorder = registry.identityVersion !== 2;
    const candidates = Object.values(registry.players).filter((p) => {
      const pTokens = wordsOf(p.name);
      return tokens.every((t) => pTokens.includes(t)) && (allowReorder || tokens.length < pTokens.length);
    });
    return candidates.length === 1 ? candidates[0] : null;
  }

  function addPlayer() {
    addPlayerCore(undefined);
  }

  /** forced: undefined (normal), { linkKey } (the admin said "yes, same
   * player") or { createNew: true } (the admin said "no, a new person");
   * with confirmedLate (2026-12-08.01) the late entry was confirmed. */
  function addPlayerCore(forced) {
    const typed = newPlayerName.trim();
    if (!typed) return;
    let match = forced && forced.linkKey ? registry.players[forced.linkKey] : findRegistryMatch(typed);
    if (!match && !forced && registry.identityVersion === 2) {
      const look = findLookalikePersons(typed, registry.players);
      if (look.length > 0) {
        setIdentityPrompt({ typed, candidates: look });
        return;
      }
    }
    let canonicalName = typed;
    let isDiscounted = false;
    let discountAmt = 32;
    if (match) {
      canonicalName = match.name;
      isDiscounted = !!match.hasDiscount;
      discountAmt = match.discountAmount ?? 32;
    }
    const alreadyIn = players.some((p) => p.name.toLowerCase() === canonicalName.toLowerCase());
    if (alreadyIn) {
      setNotice(`Ο/Η ${canonicalName} είναι ήδη στο τουρνουά.`);
      return;
    }
    // 2026-12-08.01: in a running tournament the player enters late — the
    // admin confirms first (nothing is written before that).
    const late = phase === "tournament";
    if (late && !tournamentEditable()) return;
    if (late && !canAddLatePlayer({ phase, round, currentPairings }).ok) {
      setNotice("Ο παίκτης μπαίνει μόνο από τον γύρο 2 και πριν από οποιοδήποτε αποτέλεσμα του γύρου.");
      return;
    }
    if (late && !forced?.confirmedLate) {
      setLateConfirm({ name: canonicalName, isNew: !match, forced: { ...(forced || {}), confirmedLate: true } });
      return;
    }
    if (forced && forced.linkKey && match) {
      // remember this spelling as another way to write the same person
      const aliases = [...new Set([...personSpellings(match), baseName(typed)])];
      persistRegistry({ players: { ...registry.players, [forced.linkKey]: { ...match, aliases } } });
    }
    if (!match) {
      const { key, entry } = registryWithNewPerson(typed);
      persistRegistry({ players: { ...registry.players, [key]: entry } });
      setSetupNewNames((prev) => new Set(prev).add(canonicalName.toLowerCase()));
    }
    const newId = makeId();
    const updatedPlayers = [
      ...players,
      { id: newId, name: canonicalName, wins: 0, opponents: [], hadBye: false, withdrawn: false, withdrawnRound: null, excludedFromTournament: false, matchLog: [], hasDiscount: isDiscounted, discountAmount: discountAmt, wantsCup: false, ...(late ? { joinedRound: round } : {}) },
    ];
    setPlayers(updatedPlayers);
    let updatedSideBets = sideBets;
    if (addToSideBet && tFin.enabled) {
      const existing = sideBets.find((b) => b.id === "default-sidebet");
      updatedSideBets = existing
        ? sideBets.map((b) => (b.id === "default-sidebet" ? { ...b, participantIds: [...b.participantIds, newId] } : b))
        : [...sideBets, { id: "default-sidebet", label: "Side bet", amountPerPlayer: defaultSideBetAmount, participantIds: [newId] }];
      setSideBets(updatedSideBets);
    }
    setNewPlayerName("");
    if (late) {
      // The live round (no result yet) is drawn again with the newcomer, by
      // the same rules as any round (with elimination: only those still in).
      const pairing = generatePairings(pairingPool(updatedPlayers, eliminateAfterLosses), round);
      setCurrentPairings(pairing);
      setLateAddOpen(false);
      persistCurrent(phase, round, updatedPlayers, pairing, history, updatedSideBets);
      scheduleLiveSeason(updatedPlayers, history, round, pairing);
      setNotice(`Ο/Η ${canonicalName} μπήκε από τον γύρο ${round}· έγινε νέα κλήρωση του γύρου ${round}.`);
      return;
    }
    persistCurrent(phase, round, updatedPlayers, currentPairings, history, updatedSideBets);
  }

  function removePlayer(id) {
    const updated = players.filter((p) => p.id !== id);
    setPlayers(updated);
    persistCurrent(phase, round, updated, currentPairings, history);
  }

  function toggleDiscount(id) {
    const updated = players.map((p) => (p.id === id ? { ...p, hasDiscount: !p.hasDiscount } : p));
    setPlayers(updated);
    persistCurrent(phase, round, updated, currentPairings, history);
  }

  function updatePlayerDiscountAmount(id, amount) {
    const updated = players.map((p) => (p.id === id ? { ...p, discountAmount: amount } : p));
    setPlayers(updated);
    persistCurrent(phase, round, updated, currentPairings, history);
  }

  function toggleWantsCup(id) {
    const updated = players.map((p) => (p.id === id ? { ...p, wantsCup: !p.wantsCup } : p));
    setPlayers(updated);
    persistCurrent(phase, round, updated, currentPairings, history);
  }

  // Explicit, admin-driven exclusion from future pairings — deliberately
  // separate from "retired in a match" (withdrawn/withdrawnRound), which is
  // set automatically and is purely informational. A player who retires in
  // one round is NOT auto-excluded from the next; the admin decides here.
  function toggleExclusion(id) {
    const updated = players.map((p) => (p.id === id ? { ...p, excludedFromTournament: !p.excludedFromTournament } : p));
    setPlayers(updated);
    persistCurrent(phase, round, updated, currentPairings, history);
  }


  /* ---- side bets ---- */

  function addSideBet(label, amountPerPlayer) {
    const bet = { id: `sb${Date.now()}`, label: label || "Side bet", amountPerPlayer, participantIds: [] };
    const updated = [...sideBets, bet];
    setSideBets(updated);
    persistCurrent(phase, round, players, currentPairings, history, updated);
  }

  function removeSideBet(betId) {
    const updated = sideBets.filter((b) => b.id !== betId);
    setSideBets(updated);
    persistCurrent(phase, round, players, currentPairings, history, updated);
  }

  function toggleSideBetParticipant(betId, playerId) {
    const updated = sideBets.map((b) => {
      if (b.id !== betId) return b;
      const inBet = b.participantIds.includes(playerId);
      return { ...b, participantIds: inBet ? b.participantIds.filter((id) => id !== playerId) : [...b.participantIds, playerId] };
    });
    setSideBets(updated);
    persistCurrent(phase, round, players, currentPairings, history, updated);
  }

  function updateSideBetAmount(betId, amount) {
    const updated = sideBets.map((b) => (b.id === betId ? { ...b, amountPerPlayer: amount } : b));
    setSideBets(updated);
    persistCurrent(phase, round, players, currentPairings, history, updated);
  }

  /* ---- calcutta ---- */

  function addCalcuttaEntry(playerId, buyer, amount) {
    if (!playerId || !buyer.trim()) return;
    if (calcuttaEntries.some((e) => e.playerId === playerId)) return; // one buyer per player
    const updated = [...calcuttaEntries, { id: `cc${Date.now()}`, playerId, buyer: buyer.trim(), amount }];
    setCalcuttaEntries(updated);
    persistCurrent(phase, round, players, currentPairings, history, sideBets, updated);
  }

  function removeCalcuttaEntry(entryId) {
    const updated = calcuttaEntries.filter((e) => e.id !== entryId);
    setCalcuttaEntries(updated);
    persistCurrent(phase, round, players, currentPairings, history, sideBets, updated);
  }

  function addPlayersBulk() {
    const tokens = bulkText
      .split(/[\n,\t]+/)
      .map((t) => t.trim())
      .filter(Boolean)
      .filter((t) => !/^\d+$/.test(t));
    if (tokens.length === 0) return;

    const registryAdditions = {};
    const batchByName = {};
    const resolvedPlayers = [];
    const skippedLookalikes = [];
    tokens.forEach((typed) => {
      const match = findRegistryMatch(typed) || registryAdditions[batchByName[baseName(typed)]];
      if (match) {
        resolvedPlayers.push({ name: match.name, hasDiscount: !!match.hasDiscount, discountAmount: match.discountAmount ?? 32 });
      } else if (registry.identityVersion === 2 && findLookalikePersons(typed, registry.players).length > 0) {
        // Never create a possible duplicate person silently — ask when adding one by one.
        const first = findLookalikePersons(typed, registry.players)[0];
        skippedLookalikes.push(`${typed} ≈ ${first.person.name}`);
      } else {
        const { key, entry } = registryWithNewPerson(typed);
        registryAdditions[key] = entry;
        batchByName[baseName(typed)] = key;
        resolvedPlayers.push({ name: typed, hasDiscount: false, discountAmount: 32 });
      }
    });
    if (skippedLookalikes.length > 0) {
      setNotice(`Δεν προστέθηκαν (μοιάζουν με υπάρχοντα πρόσωπα): ${skippedLookalikes.join(" · ")}. Πρόσθεσέ τους έναν-έναν, για να επιβεβαιώσεις αν είναι ο ίδιος παίκτης.`);
    }

    if (Object.keys(registryAdditions).length > 0) {
      persistRegistry({ players: { ...registry.players, ...registryAdditions } });
      setSetupNewNames((prev) => {
        const next = new Set(prev);
        Object.values(registryAdditions).forEach((e) => next.add(String(e.name).toLowerCase()));
        return next;
      });
    }

    setPlayers((prev) => {
      const existingNames = new Set(prev.map((p) => p.name.toLowerCase()));
      const additions = [];
      resolvedPlayers.forEach(({ name, hasDiscount, discountAmount }) => {
        const key = name.toLowerCase();
        if (existingNames.has(key)) return;
        existingNames.add(key);
        additions.push({
          id: makeId(), name, wins: 0, opponents: [], hadBye: false, withdrawn: false, withdrawnRound: null, excludedFromTournament: false, matchLog: [], hasDiscount, discountAmount: discountAmount ?? 32, wantsCup: false,
        });
      });
      return [...prev, ...additions];
    });
    setBulkText("");
  }

  function toggleDefaultSideBetForPlayer(playerId) {
    setSideBets((prev) => {
      const existing = prev.find((b) => b.id === "default-sidebet");
      if (!existing) {
        return [...prev, { id: "default-sidebet", label: "Side bet", amountPerPlayer: defaultSideBetAmount, participantIds: [playerId] }];
      }
      const inBet = existing.participantIds.includes(playerId);
      return prev.map((b) =>
        b.id === "default-sidebet"
          ? { ...b, participantIds: inBet ? b.participantIds.filter((id) => id !== playerId) : [...b.participantIds, playerId] }
          : b
      );
    });
  }

  function startTournament() {
    if (seasonLocked(sysState, seasonYear)) {
      showToast(`Η σεζόν ${sn(seasonYear)} είναι κλειδωμένη — διάλεξε άλλη σεζόν ή ημερομηνία.`);
      return;
    }
    if (isKO) {
      startKnockout();
      return;
    }
    if (players.length < 3) return;
    // 2026-12-07.04: with elimination only the active players are drawn.
    const pool = pairingPool(players, eliminateAfterLosses);
    if (pool.length < 2) {
      showToast("Χρειάζονται τουλάχιστον δύο ενεργοί παίκτες για την κλήρωση.");
      return;
    }
    // 5B.4: keep a copy of the competition's finances as they are now.
    setFinanceCopy(financeSnapshotOf(competitionsFrom(sysState).find((c) => c.id === competitionId)));
    const pairing = generatePairings(pool, 1);
    setCurrentPairings(pairing);
    setRound(1);
    setPhase("tournament");
    setView("pairings");
    persistCurrent("tournament", 1, players, pairing, []);
    // The bye (and any pair already decided by the draw) counts from the start of the round.
    if (pairing.bye || pairing.pairs.some((pr) => pr.result)) scheduleLiveSeason(players, [], 1, pairing);
  }

  /* ---- knockout (2026-12-08.02, lib/knockout.js) ---- */

  /** Lengths of a bracket from the setup: «Μήκος αγώνα» (matchLength) is the
   * base, the quarter-finals / semi-finals / final have their own. */
  function setupKnockoutLengths(size) {
    return cleanLengths({ ...koLengths, base: matchLength }, size);
  }

  function startKnockout() {
    const n = players.length;
    if (n < KO_MIN_PLAYERS || n > KO_MAX_PLAYERS) {
      showToast(`Το νοκ-άουτ χρειάζεται ${KO_MIN_PLAYERS} έως ${KO_MAX_PLAYERS} παίκτες.`);
      return;
    }
    const info = bracketInfo(n);
    const ko = drawBracket(players.map((p) => p.id), setupKnockoutLengths(info.size));
    const hist = knockoutHistory(ko);
    const replayed = replayPlayersFromHistory(players, hist);
    const r = currentKnockoutRound(ko);
    const ml = ko.lengths.base ?? lengthOfRound(ko, 1);
    // No finances, no live standings, no elimination in a knockout.
    setFinanceCopy(null);
    setEliminateAfterLosses(null);
    setLiveStandingsEnabled(false);
    setKnockout(ko);
    setTotalRounds(ko.rounds);
    setMatchLength(ml);
    setPlayers(replayed);
    setHistory(hist);
    setRound(r);
    setCurrentPairings(null);
    setPhase("tournament");
    setView("pairings");
    persistCurrent("tournament", r, replayed, null, hist, sideBets, calcuttaEntries, ko.rounds, { matchLength: ml, liveStandingsEnabled: false, finance: null });
  }

  /** Applies a changed bracket: the history = its completed rounds (Swiss
   * shape), the players replayed from it; a round that has just been
   * completed writes its ELO (serial writer), a change in a round already
   * in the history only warns (Recompute), as in the Swiss. */
  function applyKnockoutChange(nextKo) {
    if (!nextKo) {
      showToast("Το αποτέλεσμα δεν μπορεί να αλλάξει: ο επόμενος αγώνας έχει ήδη αποτέλεσμα.");
      return;
    }
    if (!tournamentEditable()) return;
    const oldHist = history;
    const newHist = knockoutHistory(nextKo);
    const replayed = replayPlayersFromHistory(players, newHist);
    const r = currentKnockoutRound(nextKo);
    setKnockout(nextKo);
    setHistory(newHist);
    setPlayers(replayed);
    setRound(r);
    persistCurrent(phase, r, replayed, null, newHist);
    const oldByRound = new Map(oldHist.map((h) => [h.round, JSON.stringify(h)]));
    const added = newHist.filter((h) => !oldByRound.has(h.round));
    const changed = oldHist.some((h) => {
      const nh = newHist.find((x) => x.round === h.round);
      return !nh || JSON.stringify(nh) !== oldByRound.get(h.round);
    });
    if (phase === "tournament" && added.length > 0 && countsTowardRatings({ isOfficial, competitionId })) {
      const byIdNow = {};
      replayed.forEach((p) => { byIdNow[p.id] = p; });
      eloWriterRef.current.now(() =>
        loadEloStrict()
          .then((elo) => {
            added.forEach((entry) => {
              eloBatchesOfEntry(entry, byIdNow, { matchLength }).forEach((b) => applyEloRoundBatch(elo, b.matches, b.matchLength, eloWeightOf(sysState, seasonYear)));
            });
            markEloApplied(elo, tournamentId, tournamentName, "live");
            return saveEloChecked(elo).then((ok) => {
              if (ok) showFreshElo(elo);
              return ok;
            });
          })
          .catch(() => {
            reportSaveFailure("Κατάταξη ELO (νοκ-άουτ) — η ELO δεν διαβάστηκε, δεν γράφτηκε τίποτα· τρέξε Recompute");
            return false;
          })
      );
    }
    if (changed) {
      setNotice("Η διόρθωση αποθηκεύτηκε στο τουρνουά — αλλά το ELO ΔΕΝ ενημερώθηκε αυτόματα. Πάτα «Recompute» στη Διαχείριση → Κατατάξεις ELO (και, για τη Βαθμολογία, «Recompute Βαθμολογίας» στη σελίδα της διοργάνωσης) για να συγχρονιστεί.");
    }
  }

  function setKnockoutMatchResult(matchId, winnerId, loserId, method) {
    applyKnockoutChange(setKnockoutResult(knockout, matchId, { winnerId, loserId, method }));
  }

  function clearKnockoutMatchResult(matchId) {
    applyKnockoutChange(clearKnockoutResult(knockout, matchId));
  }

  /** New draw: only before any result given by the administrator — back to
   * Setup, as the Swiss «new draw» of round 1. */
  function redrawKnockout() {
    if (!knockout || hasManualResults(knockout)) return;
    const base = replayPlayersFromHistory(players, []);
    setKnockout(null);
    setHistory([]);
    setPlayers(base);
    setRound(1);
    setCurrentPairings(null);
    setPhase("setup");
    persistCurrent("setup", 1, base, null, []);
  }

  /** The end (final and third-place match decided): the ELO is already in
   * (per round); the season standings, where the competition keeps them,
   * are written now — never the completion bonus. */
  async function finishKnockout(updateSeasonRequested) {
    if (!knockout || !knockoutFinished(knockout)) return;
    const standingsCount = competitionHasStandings(competitionById(competitionId));
    await eloWriterRef.current.now(async () => true); // the last round's ELO first
    setPhase("finished");
    setView("standings");
    await persistCurrent("finished", round, players, null, history, sideBets, calcuttaEntries, knockout.rounds);
    let msg;
    if (updateSeasonRequested && standingsCount) {
      const ok = await liveSeasonWriterRef.current.now(seasonWriteJob(players, false, 0));
      msg = ok ? "" : "Η Βαθμολογία δεν ενημερώθηκε μετά από δύο προσπάθειες· τρέξε «Recompute Βαθμολογίας» στη σελίδα της διοργάνωσης.";
      if (ok) showToast("Η Βαθμολογία ενημερώθηκε.");
    } else if (standingsCount) {
      msg = "Το τουρνουά τελείωσε. Η Βαθμολογία δεν ενημερώθηκε, όπως ζήτησες· αν το τουρνουά είναι επίσημο, θα μετρήσει στο επόμενο Recompute.";
    } else {
      msg = "Το τουρνουά τελείωσε.";
    }
    setNotice(msg);
    refreshHealth();
  }

  /* ---- tournament phase ---- */

  function setResult(pairIndex, winnerId, loserId, method) {
    const updatedPairing = {
      ...currentPairings,
      pairs: currentPairings.pairs.map((pr, i) => (i === pairIndex ? { ...pr, result: { winnerId, loserId, method } } : pr)),
    };
    setCurrentPairings(updatedPairing);
    persistCurrent(phase, round, players, updatedPairing, history);
    scheduleLiveSeason(players, history, round, updatedPairing);
  }

  function clearResult(pairIndex) {
    const updatedPairing = {
      ...currentPairings,
      pairs: currentPairings.pairs.map((pr, i) => (i === pairIndex ? { ...pr, result: null } : pr)),
    };
    setCurrentPairings(updatedPairing);
    persistCurrent(phase, round, players, updatedPairing, history);
    scheduleLiveSeason(players, history, round, updatedPairing);
  }

  function setHistoricalResult(roundNumber, pairIndex, winnerId, loserId, method) {
    if (!tournamentEditable()) return;
    const updatedHistory = history.map((entry) =>
      entry.round !== roundNumber
        ? entry
        : { ...entry, pairs: entry.pairs.map((pr, i) => (i === pairIndex ? { ...pr, result: { winnerId, loserId, method } } : pr)) }
    );
    const recomputed = replayPlayersFromHistory(players, updatedHistory);
    setHistory(updatedHistory);
    setPlayers(recomputed);
    persistCurrent(phase, round, recomputed, currentPairings, updatedHistory);
    if (phase === "tournament") scheduleLiveSeason(recomputed, updatedHistory, round, currentPairings);
    setNotice("Η διόρθωση αποθηκεύτηκε στη βαθμολογία του τουρνουά — αλλά το ELO ΔΕΝ ενημερώθηκε αυτόματα. Πάτα «Recompute» στη Διαχείριση → Κατατάξεις ELO (και, για τη Βαθμολογία, «Recompute Βαθμολογίας» στη σελίδα της διοργάνωσης) για να συγχρονιστεί.");
  }

  function clearHistoricalResult(roundNumber, pairIndex) {
    if (!tournamentEditable()) return;
    const updatedHistory = history.map((entry) =>
      entry.round !== roundNumber
        ? entry
        : { ...entry, pairs: entry.pairs.map((pr, i) => (i === pairIndex ? { ...pr, result: null } : pr)) }
    );
    const recomputed = replayPlayersFromHistory(players, updatedHistory);
    setHistory(updatedHistory);
    setPlayers(recomputed);
    persistCurrent(phase, round, recomputed, currentPairings, updatedHistory);
    if (phase === "tournament") scheduleLiveSeason(recomputed, updatedHistory, round, currentPairings);
    setNotice("Η διόρθωση αποθηκεύτηκε στη βαθμολογία του τουρνουά — αλλά το ELO ΔΕΝ ενημερώθηκε αυτόματα. Πάτα «Recompute» στη Διαχείριση → Κατατάξεις ELO (και, για τη Βαθμολογία, «Recompute Βαθμολογίας» στη σελίδα της διοργάνωσης) για να συγχρονιστεί.");
  }

  /** Redraws the live round. For round 1, that means deleting the round
   * entirely and dropping back to Setup so the roster can be adjusted
   * (add/remove players) before pressing "Start Tournament" again. For any
   * later round, it reverts one step: pops the last finalized round back off
   * history, restores it (with whatever results it already had) as the live,
   * editable round, and discards the current round's pairing — so a mistake
   * spotted in that prior round can be fixed and the next round re-drawn clean. */
  function redrawCurrentRound() {
    if (round === 1) {
      setCurrentPairings(null);
      setPhase("setup");
      persistCurrent("setup", 1, players, null, []);
      // Back to Setup: take back whatever the live update wrote for round 1.
      if (liveSeasonActive()) {
        liveSeasonWriterRef.current
          .now(() => removeTournamentFromSeason(seasonYear, tournamentId))
          .then((ok) => { if (!ok) showToast("Η ζωντανή Βαθμολογία δεν καθαρίστηκε· τρέξε «Recompute Βαθμολογίας» στη σελίδα της διοργάνωσης."); });
      }
      return;
    }
    const lastEntry = history[history.length - 1];
    if (!lastEntry) return;
    const remainingHistory = history.slice(0, -1);
    // 2026-12-08.01: whoever entered after the restored round wasn't in it.
    const recomputed = replayPlayersFromHistory(playersPresentInRound(players, lastEntry.round), remainingHistory);
    const restoredPairing = { pairs: lastEntry.pairs, bye: lastEntry.bye, rematchCount: 0 };
    setHistory(remainingHistory);
    setPlayers(recomputed);
    setRound(lastEntry.round);
    setCurrentPairings(restoredPairing);
    persistCurrent(phase, lastEntry.round, recomputed, restoredPairing, remainingHistory);
    scheduleLiveSeason(recomputed, remainingHistory, lastEntry.round, restoredPairing);
    setNotice("Ο γύρος αναιρέθηκε — αλλά το ELO ΔΕΝ αναιρέθηκε αυτόματα μαζί του. Πάτα «Recompute» στη Διαχείριση → Κατατάξεις ELO (και, για τη Βαθμολογία, «Recompute Βαθμολογίας» στη σελίδα της διοργάνωσης) για να συγχρονιστεί, μόλις τελειώσεις τις διορθώσεις.");
  }

  const roundComplete = currentPairings && currentPairings.pairs.every((pr) => pr.result !== null);

  async function finalizeRoundAndAdvance(updateSeasonRequested) {
    if (!roundComplete) return;
    // Until Build 3's separate ELO pools, only Premier League tournaments
    // feed the (club) ELO and the season standings.
    const ratingsCount = competitionInMainRanking(competitionId); // 5D: member of the main ELO ranking
    // 5B.3: the standings have their own rule — the competition keeps standings.
    const standingsCount = competitionHasStandings(competitionById(competitionId));
    const updateSeason = updateSeasonRequested && standingsCount;
    const byId = {};
    players.forEach((p) => (byId[p.id] = { ...p, opponents: [...p.opponents], matchLog: [...p.matchLog] }));

    currentPairings.pairs.forEach((pr) => {
      const { winnerId, loserId, method } = pr.result;
      if (method === "double_retirement") {
        const a = byId[pr.p1];
        const b = byId[pr.p2];
        a.opponents.push(pr.p2);
        b.opponents.push(pr.p1);
        a.matchLog.push({ round, opponentId: pr.p2, method: "double_retirement", result: "loss" });
        b.matchLog.push({ round, opponentId: pr.p1, method: "double_retirement", result: "loss" });
        a.withdrawn = true; a.withdrawnRound = round;
        b.withdrawn = true; b.withdrawnRound = round;
        return;
      }
      const w = byId[winnerId];
      const l = byId[loserId];
      w.wins += 1;
      w.opponents.push(loserId);
      l.opponents.push(winnerId);
      const winMethod = method === "retirement" ? "retirement_win" : "normal";
      const loseMethod = method === "retirement" ? "retirement_loss" : "normal";
      w.matchLog.push({ round, opponentId: loserId, method: winMethod, result: "win" });
      l.matchLog.push({ round, opponentId: winnerId, method: loseMethod, result: "loss" });
      if (method === "retirement") {
        l.withdrawn = true;
        l.withdrawnRound = round;
      }
    });

    if (currentPairings.bye) {
      const b = byId[currentPairings.bye];
      b.wins += 1;
      b.hadBye = true;
      b.matchLog.push({ round, opponentId: null, method: "bye", result: "win" });
    }

    const updatedPlayers = players.map((p) => byId[p.id]);
    const newHistory = [...history, { round, pairs: currentPairings.pairs, bye: currentPairings.bye }];

    setPlayers(updatedPlayers);
    setHistory(newHistory);

    const eloRoundMatches = buildEloRoundMatches(currentPairings.pairs, byId);
    let liveEloJob = null;
    if (liveStandingsEnabled && ratingsCount) {
      // Strict read: on a failed read nothing is written (writing onto an
      // empty stand-in would replace the whole ELO with this one round).
      // Serial (2026-11-09.01): after any earlier round's write still running.
      liveEloJob = eloWriterRef.current.now(() =>
        loadEloStrict()
          .then((elo) => {
            applyEloRoundBatch(elo, eloRoundMatches, matchLength, eloWeightOf(sysState, seasonYear));
            markEloApplied(elo, tournamentId, tournamentName, "live");
            return saveEloChecked(elo).then((ok) => {
              if (ok) showFreshElo(elo);
              return ok;
            });
          })
          .catch(() => {
            reportSaveFailure(`Κατάταξη ELO (γύρος ${round}) — η ELO δεν διαβάστηκε, δεν γράφτηκε τίποτα· τρέξε Recompute`);
            return false;
          })
      );
    }

    // Retries once on failure — saveSeason now honestly reports success/failure
    // instead of silently swallowing a storage hiccup, so we can tell the
    // person plainly if the season really didn't update. Through the serial
    // writer, after any live write still waiting or running (2026-10-19).
    function pushSeasonUpdateWithRetry(playersNow = updatedPlayers, live = false) {
      return liveSeasonWriterRef.current.now(seasonWriteJob(playersNow, live, finishing ? finalTotalRounds : totalRounds));
    }

    let noticeMsg =
      currentPairings.rematchCount > 0
        ? `Note: ${currentPairings.rematchCount} forced rematch due to limited pairing options.`
        : "";

    // 2026-12-07.04: with elimination the tournament also ends when one (or
    // nobody) is left; its totalRounds then becomes the rounds played.
    const finishing = tournamentEndsAfterRound({ n: eliminateAfterLosses, totalRounds, round, playersAfter: updatedPlayers });
    const finalTotalRounds = finishing && eliminateAfterLosses ? round : totalRounds;
    if (finishing) {
      // 2026-11-09.01: the last round's ELO is written before the tournament
      // shows as finished, so the consistency check never reads it half-done.
      if (liveEloJob) await liveEloJob;
      setPhase("finished");
      setCurrentPairings(null);
      if (finalTotalRounds !== totalRounds) setTotalRounds(finalTotalRounds);
      await persistCurrent("finished", round, updatedPlayers, null, newHistory, sideBets, calcuttaEntries, finalTotalRounds);
      if (!liveStandingsEnabled && ratingsCount && updateSeasonRequested) {
        let elo = null;
        try {
          elo = await loadEloStrict();
        } catch {
          reportSaveFailure("Κατάταξη ELO (τέλος τουρνουά) — η ELO δεν διαβάστηκε, δεν γράφτηκε τίποτα· τρέξε Recompute");
        }
        if (elo) {
          newHistory.forEach((entry) => {
            eloBatchesOfEntry(entry, byId, { matchLength }).forEach((b) => applyEloRoundBatch(elo, b.matches, b.matchLength, eloWeightOf(sysState, seasonYear)));
          });
          markEloApplied(elo, tournamentId, tournamentName, "end");
          if (await saveEloChecked(elo)) showFreshElo(elo);
        }
      }
      if (updateSeason) {
        const seasonOk = await pushSeasonUpdateWithRetry();
        if (seasonOk) {
          showToast("ELO και Βαθμολογία ενημερώθηκαν.");
        } else {
          noticeMsg = [
            noticeMsg,
            "Warning: couldn't save to Season Standings after two tries. Mark this tournament \"Official League day\" (if it should count) and use «Recompute Βαθμολογίας» on the competition's page (Διαχείριση → Διοργανώσεις) to pick it up.",
          ].filter(Boolean).join(" ");
        }
      } else if (liveStandingsEnabled && standingsCount) {
        // The results are already in the standings (live update per result);
        // only the «live» mark goes.
        liveSeasonWriterRef.current.now(() => clearLiveMark(seasonYear, tournamentId));
        noticeMsg = [noticeMsg, "Το τουρνουά τελείωσε. Η Βαθμολογία έχει ήδη τα αποτελέσματα από τη ζωντανή ενημέρωση (και η ELO από κάθε γύρο)· για να μη μετρήσει το τουρνουά: κάδος και «Recompute Βαθμολογίας» στη σελίδα της διοργάνωσης."].filter(Boolean).join(" ");
      } else if (!ratingsCount && !standingsCount) {
        noticeMsg = [noticeMsg, `Το τουρνουά τελείωσε. Ως «${competitionName(competitionsFrom(sysState), competitionId)}» δεν μετράει σε ELO και Βαθμολογία.`].filter(Boolean).join(" ");
      } else {
        noticeMsg = [
          noticeMsg,
          liveStandingsEnabled
            ? "Το τουρνουά τελείωσε. Η τελική Βαθμολογία δεν ενημερώθηκε, όπως ζήτησες (η ELO είχε ήδη ενημερωθεί σε κάθε γύρο, λόγω live ενημέρωσης)."
            : "Το τουρνουά τελείωσε. ELO και Βαθμολογία δεν ενημερώθηκαν, όπως ζήτησες· αν το τουρνουά είναι επίσημο, θα μετρήσει στο επόμενο Recompute.",
        ].filter(Boolean).join(" ");
      }
    } else {
      const nextRound = round + 1;
      const nextPairing = generatePairings(pairingPool(updatedPlayers, eliminateAfterLosses), nextRound);
      setRound(nextRound);
      setCurrentPairings(nextPairing);
      await persistCurrent("tournament", nextRound, updatedPlayers, nextPairing, newHistory);
      if (liveStandingsEnabled && standingsCount) {
        // Includes the next round's bye: it counts from the start of the round.
        const seasonOk = await pushSeasonUpdateWithRetry(livePlayers(updatedPlayers, newHistory, nextRound, nextPairing), true);
        noticeMsg = [
          noticeMsg,
          seasonOk
            ? "Live season standings updated."
            : "Warning: couldn't save live Season Standings after two tries.",
        ].filter(Boolean).join(" ");
      }
    }
    setNotice(noticeMsg);
    // 2026-11-09.01: fresh check once everything of the last round is written.
    if (finishing) refreshHealth();
  }
  // #endregion Τουρνουά & γύροι

  /* ---- file persistence (local download / upload) ---- */

  // #region Export / Import / Excel
  async function exportAllData() {
    if (!isSuper || busy.isActive()) return;
    return busy.run("Export All Data", (p) => exportAllDataRun(p));
  }

  async function exportAllDataRun(p) { // Σ2: the full backup holds everyone's private details — super administrator only
    // Every read is strict: a backup with a silently missing part is worse
    // than no backup, because it would also reset the "last export" clock
    // that the migrations rely on.
    let registryData, privateContacts, eloData2, index, seasons, tournaments, trashList, trashedTournaments, sysNow, importsBackup;
    try {
      // Progress: 8 fixed documents, then each list's items as it is read.
      p.phase("Export All Data · ανάγνωση βάσης", 8);
      registryData = await loadRegistryStrict();
      p.tick();
      // Players' private details (5A): null before the move.
      privateContacts = await loadContactsStrict();
      p.tick();
      eloData2 = await loadEloStrict();
      p.tick();
      index = await loadIndexStrict();
      p.tick();
      const years = await listSeasonYearsStrict();
      p.tick();
      p.addTotal(years.length + index.length);
      seasons = {};
      for (const y of years) {
        seasons[y] = await loadSeasonStrict(y);
        p.tick();
      }
      tournaments = {};
      for (const t of index) {
        tournaments[t.id] = await fetchTournamentDataStrict(t.id);
        p.tick();
      }
      const trashDoc = await fetchTournamentDataStrict(SYS_TRASH_ID);
      p.tick();
      trashList = trashDoc && Array.isArray(trashDoc.list) ? trashDoc.list : [];
      p.addTotal(trashList.length);
      trashedTournaments = {};
      for (const t of trashList) {
        trashedTournaments[t.id] = await fetchTournamentDataStrict(t.id);
        p.tick();
      }
      const sysDoc = await fetchTournamentDataStrict(SYS_STATE_ID);
      p.tick();
      sysNow = sysDoc && typeof sysDoc === "object" ? sysDoc : {};
      const impDoc = await fetchTournamentDataStrict(SYS_IMPORTS_ID);
      p.tick();
      importsBackup = { list: impDoc && Array.isArray(impDoc.list) ? impDoc.list : [], docs: {} };
      p.addTotal(importsBackup.list.length);
      for (const t of importsBackup.list) {
        importsBackup.docs[t.id] = await fetchTournamentDataStrict(t.id);
        p.tick();
      }
      p.phase("Export All Data · δημιουργία αρχείου");
    } catch {
      reportSaveFailure("Export All Data — η βάση δεν διαβάστηκε πλήρως, ΔΕΝ κατέβηκε αρχείο. Δοκίμασε ξανά.");
      return;
    }
    const exportedAtIso = new Date().toISOString();
    const fullBackup = {
      exportedAt: exportedAtIso,
      registry: registryData,
      privateContacts,
      elo: eloData2,
      archiveIndex: index,
      seasons,
      tournaments,
      trash: trashList,
      trashedTournaments,
      imports: importsBackup,
      // Every application setting (clubs, competitions, season rules,
      // calendars, season locks, …) — all of the system document except the
      // time of the last export itself.
      sysState: (() => {
        const { lastExportAt: _ignored, ...settings } = sysNow;
        return { ...settings, purgedIds: sysNow.purgedIds || [], competitions: competitionsFrom(sysNow) };
      })(),
    };
    const blob = new Blob([JSON.stringify(fullBackup, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const dateStr = new Date().toISOString().slice(0, 10);
    a.download = `bgfed_full_backup_${dateStr}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast("Το πλήρες αντίγραφο ασφαλείας κατέβηκε.");
    if (await saveSysState({ lastExportAt: exportedAtIso })) {
      setSysState((s) => ({ ...s, lastExportAt: exportedAtIso }));
    } else {
      reportSaveFailure("Ημερομηνία τελευταίου export — το αρχείο κατέβηκε, αλλά η εφαρμογή δεν κατέγραψε την ώρα του");
    }
  }

  /** Restores every store (registry, ELO, archive index, all seasons, all
   * tournaments) from a file produced by "Export All Data". Overwrites
   * whatever is currently in storage — use right after Unpublish+Publish
   * (which starts from empty storage) to bring real data back. */
  /** Exports the current ELO table and the Season Standings (every season
   * year found in the database) to one Excel workbook — the same numbers the
   * screens show, plus a per-tournament breakdown — so two states of the app
   * can be compared side by side, e.g. before and after a data migration. */
  async function exportBaselineExcel() {
    try {
      const elo = await loadEloStrict();
      const index = await loadIndexStrict();
      const years = [...(await listSeasonYearsStrict())].sort();

      const eloRows = [["Rank", "Παίκτης", "Rating", "Rating (ακριβές)", "Matches", "Νίκες (κανονικές)", "Win % (all-time)", "Games", "Experience"]];
      Object.values(elo.players || {})
        .sort((a, b) => b.rating - a.rating || a.name.localeCompare(b.name, "en"))
        .forEach((p, i) => {
          const matches = p.matches ?? p.games ?? 0;
          eloRows.push([
            i + 1, p.name, Math.round(p.rating), Math.round(p.rating * 100) / 100, matches, p.wins ?? 0,
            matches > 0 ? Math.round(((p.wins ?? 0) / matches) * 1000) / 10 : null,
            p.games ?? 0, p.experience ?? (p.games ?? 0) * 7,
          ]);
        });
      const sheets = [{ name: "ELO", rows: eloRows }];

      let seasonPlayerCounts = [];
      const seasonBestOf = [];
      for (const y of years) {
        const season = await loadSeasonStrict(y);
        const rulesY = rulesForSeason(sysState, y);
        const bestOfY = rulesY.bestOf;
        seasonBestOf.push(`${y}: ${bestOfY}`);
        const standings = computeSeasonStandings(season, bestOfY, await buildSeasonHeadToHead(index, y, fetchTournamentDataStrict, null, await loadStandingsImports(y, fetchTournamentDataStrict)), rulesY.completionBonus, standingsOptions(sysState, y, rulesY));
        seasonPlayerCounts.push(`${y}: ${standings.length}`);
        const rows = [["Rank", "Παίκτης", "Events", `Points (best ${bestOfY})`, "Total (all events)", "Wins (regular)", "Matches", "%"]];
        standings.forEach((p, i) => rows.push([i + 1, p.name, p.eventsPlayed, p.total, p.sumAll, p.totalWins, p.totalMatches, p.pct]));
        sheets.push({ name: `Βαθμολογία ${y}`, rows });

        const detail = [["Παίκτης", "Τουρνουά", "Ημερομηνία", "Points", "Wins", "Α.Α.", "Bye", "Matches", "Μετράει στο best-of"]];
        standings.forEach((p) => {
          [...p.entries]
            .sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")))
            .forEach((e) =>
              detail.push([
                p.name, e.tournamentName, String(e.date || "").slice(0, 10),
                e.points ?? 0, e.wins ?? null, e.aa ?? null, e.bye ?? null, e.matches ?? null,
                p.countedIds.has(e.tournamentId) ? "ναι" : "όχι",
              ])
            );
        });
        sheets.push({ name: `Αναλυτικά ${y}`, rows: detail });
      }

      const uniqueTournaments = new Set(index.map((t) => t.id));
      const officialTournaments = new Set(index.filter((t) => t.isOfficial).map((t) => t.id));
      sheets.push({
        name: "Πληροφορίες",
        rows: [
          ["Στοιχείο", "Τιμή"],
          ["Build εφαρμογής", APP_BUILD_VERSION],
          ["Ώρα εξαγωγής", new Date().toISOString()],
          ["Παίκτες στο ELO", Object.keys(elo.players || {}).length],
          ["Παίκτες ανά σεζόν", seasonPlayerCounts.join(" · ") || "—"],
          ["Τουρνουά στον κατάλογο (μοναδικά)", uniqueTournaments.size],
          ["Από αυτά, επίσημα (Official League)", officialTournaments.size],
          ["Best-of που εφαρμόστηκε", seasonBestOf.join(" · ") || "—"],
          ["Τελευταίο Recompute", elo.builtFrom ? elo.builtFrom.at : "—"],
          ["Recompute: τουρνουά / αγώνες", elo.builtFrom ? `${elo.builtFrom.tournaments} / ${elo.builtFrom.matches}` : "—"],
          ["Τουρνουά που έχουν επηρεάσει το ELO", elo.appliedTournaments ? Object.keys(elo.appliedTournaments).length : "—"],
        ],
      });

      const bytes = buildXlsx(sheets);
      const blob = new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `bgfed_elo_vathmologia_${APP_BUILD_VERSION}_${new Date().toISOString().slice(0, 10)}.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast("Το αρχείο Excel κατέβηκε.");
      setExcelDoneAt(new Date().toISOString());
    } catch (err) {
      showToast("Η εξαγωγή σε Excel απέτυχε — δοκίμασε ξανά.");
    }
  }

  function importAllData(e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      try {
        const data = JSON.parse(ev.target.result);
        if (!data.registry || !data.elo || !data.archiveIndex) {
          setNotice("Αυτό δεν μοιάζει με αρχείο πλήρους αντιγράφου ασφαλείας.");
          return;
        }
        const failed = [];
        // A backup made after the move carries the private details apart
        // (privateContacts); join them back so that the save below writes
        // both parts. Older backups hold them inside the registry.
        const restoredRegistry =
          data.registry.contactsVersion === 1 && data.privateContacts && data.privateContacts.players
            ? mergeContacts(data.registry, data.privateContacts)
            : data.registry;
        if (!(await saveRegistryChecked(restoredRegistry))) failed.push("μητρώο");
        if (!(await saveEloChecked(data.elo))) failed.push("ELO");
        if (!(await saveIndexChecked(data.archiveIndex))) failed.push("κατάλογος τουρνουά");
        for (const [year, season] of Object.entries(data.seasons || {})) {
          if (!(await saveSeason(Number(year), season))) failed.push(`σεζόν ${sn(year)}`);
        }
        for (const [id, tData] of Object.entries(data.tournaments || {})) {
          if (tData && !(await saveTournamentData(id, tData))) failed.push(`τουρνουά ${id}`);
        }
        if (Array.isArray(data.trash)) {
          for (const [id, tData] of Object.entries(data.trashedTournaments || {})) {
            if (tData && !(await saveTournamentData(id, tData))) failed.push(`τουρνουά ${id}`);
          }
          if (!(await saveSysTrash(data.trash))) failed.push("κάδος");
          setTrash(data.trash);
        }
        if (failed.length > 0) {
          reportSaveFailure(`Επαναφορά backup — δεν γράφτηκαν: ${failed.join(", ")}. Ξανατρέξε την επαναφορά.`);
        }
        if (data.sysState && Array.isArray(data.sysState.purgedIds)) {
          const purgedIds = [...new Set([...(sysState.purgedIds || []), ...data.sysState.purgedIds])];
          await saveSysState({ purgedIds });
          setSysState((s) => ({ ...s, purgedIds }));
        }
        if (data.sysState && typeof data.sysState === "object") {
          // All settings from the backup (purgedIds were merged above; the
          // time of the last export stays this installation's own).
          const { purgedIds: _p, lastExportAt: _l, ...patch } = data.sysState;
          if (Object.keys(patch).length > 0) {
            if (await saveSysState(patch)) setSysState((s) => ({ ...s, ...patch }));
            else reportSaveFailure("Επαναφορά backup — δεν γράφτηκαν οι ρυθμίσεις (σύλλογοι, διοργανώσεις, κανόνες, ημερολόγια, κλειδώματα)");
          }
        }
        const restoredInMemory = mergeContacts(restoredRegistry, null);
        setPersonLookup(restoredInMemory);
        setRegistry(restoredInMemory);
        setEloData(data.elo);
        setArchive(data.archiveIndex);
        setEloTimeline(null);
        setPlayerMatchStatsCache({});
        if (data.imports && Array.isArray(data.imports.list)) {
          for (const [id, d] of Object.entries(data.imports.docs || {})) {
            if (d && !(await saveTournamentData(id, d))) failed.push(`εισαγωγή ${id}`);
          }
          if (!(await saveTournamentData(SYS_IMPORTS_ID, { list: data.imports.list }))) failed.push("λίστα εισαγωγών");
          setImportsList(null);
          if (failed.length > 0) reportSaveFailure(`Επαναφορά backup — δεν γράφτηκαν: ${failed.join(", ")}. Ξανατρέξε την επαναφορά.`);
        }
        if (failed.length === 0) showToast("Το πλήρες αντίγραφο ασφαλείας επαναφέρθηκε.");
      } catch {
        setNotice("Το αρχείο δεν ήταν έγκυρο ή δεν ήταν πλήρες αντίγραφο ασφαλείας.");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  }

  // #endregion Export / Import / Excel

  /* ---- archive navigation ---- */

  // #region Πλοήγηση: άνοιγμα τουρνουά, αρχική, αρχείο
  async function openArchived(id) {
    const data = await fetchTournamentData(id);
    if (!data) {
      setNotice("Το τουρνουά δεν φορτώθηκε.");
      return;
    }
    setTournamentId(id);
    setCreatedAt(data.createdAt || null);
    setTournamentName(data.tournamentName || "");
    setTotalRounds(loadedTotalRounds(data));
    setEliminateAfterLosses(cleanEliminateAfter(data.eliminateAfterLosses));
    setMatchLength(data.matchLength || 7);
    setFormat(data.format === "knockout" ? "knockout" : "swiss");
    setKnockout(data.format === "knockout" ? data.knockout || null : null);
    setSideBets(data.sideBets || []);
    setCalcuttaEntries(data.calcuttaEntries || []);
    setFinanceCopy(data.finance || null);
    setSeasonYear(data.seasonYear || seasonForDate(data.createdAt) || new Date().getFullYear());
    setCompetitionId(data.competitionId || DEFAULT_COMPETITION_ID);
    setOrganisation(data.organisation ?? (sysState.homeClub || ""));
    setOrganisationClubId(data.organisationClubId || null);
    setCalendarEntryId(data.calendarEntryId || null);
    setMetaEdit(null);
    setLockOverrideId(null);
    setLockAction(null);
    setLiveStandingsEnabled(!!data.liveStandingsEnabled);
    setIsOfficial(!!data.isOfficial);
    setPlayers(data.players || []);
    setRound(data.round || 1);
    setCurrentPairings(data.currentPairings || null);
    setHistory(data.history || []);
    setPhase(data.phase || "finished");
    // 2026-12-08.03: a knockout opens on its bracket tree; its administrator,
    // while it is in progress, on the matches (to enter results).
    setView(data.format === "knockout" && data.knockout
      ? ((data.phase || "finished") === "tournament" && canEditCompetition(data.competitionId || DEFAULT_COMPETITION_ID) ? "pairings" : "tree")
      : "standings");
    setConfirmingDelete(false);
  }

  function goHome() {
    setPhase("dashboard");
    setNotice("");
    setConfirmingDelete(false);
  }

  function goToArchive() {
    setPhase("archive");
    setNotice("");
    setConfirmingDelete(false);
  }
  // #endregion Πλοήγηση: άνοιγμα τουρνουά, αρχική, αρχείο

  // #region Κάδος
  /** Moves the open tournament to the trash. The document itself is NOT
   * deleted — it stays in the database and can be restored. */
  // Σ5: a club administrator may move to the trash only unofficial or
  // unfinished tournaments of their clubs (an official finished one changes
  // the standings/ELO — that is left to the super administrator). Restoring
  // and permanent deletion stay with the super administrator.
  const mayTrashTournament = isSuper || (isAdmin && (!isOfficial || phase !== "finished"));

  async function confirmDeleteTournament(runRecompute) {
    if (!tournamentId || trashBusy || !mayTrashTournament) return;
    setTrashBusy(true);
    try {
      const known = archive.find((t) => t.id === tournamentId);
      const entry = {
        // keep every catalogue field (season, competition…) so a restore
        // brings the entry back exactly as it was
        ...(known || { seasonYear, competitionId }),
        id: tournamentId,
        name: known?.name || tournamentName || "Untitled",
        date: known?.date || createdAt,
        status: known?.status || (phase === "finished" ? "Completed" : "In progress"),
        totalRounds: known?.totalRounds ?? totalRounds,
        isOfficial: known ? !!known.isOfficial : !!isOfficial,
        deletedAt: new Date().toISOString(),
      };
      // Park it in the trash FIRST; only then take it out of the catalogue.
      const nextTrash = [...trash.filter((t) => t.id !== entry.id), entry];
      const trashSaved = await saveSysTrash(nextTrash);
      if (!trashSaved) {
        showToast("Δεν μπόρεσα να γράψω στον κάδο — το τουρνουά ΔΕΝ μετακινήθηκε.");
        return;
      }
      setTrash(nextTrash);
      const nextIndex = archive.filter((t) => t.id !== entry.id);
      const indexSaved = await saveIndexChecked(nextIndex);
      let check = null;
      try {
        check = indexSaved ? await loadIndexStrict() : null;
      } catch {
        check = null;
      }
      if (!check || check.some((t) => t.id === entry.id)) {
        showToast("Ο κατάλογος δεν ενημερώθηκε — δοκίμασε ξανά.");
        return;
      }
      setArchive(nextIndex);
      setConfirmingDelete(false);
      goToArchive();
      setNotice(`Το τουρνουά "${entry.name}" μετακινήθηκε στον κάδο.`);
      if (runRecompute) {
        await recomputeEloAndSeasonFromScratch(nextIndex);
        setNotice(`Το τουρνουά "${entry.name}" μετακινήθηκε στον κάδο και το ELO / η Βαθμολογία ενημερώθηκαν.`);
      }
    } finally {
      setTrashBusy(false);
    }
  }

  async function restoreFromTrash(id, runRecompute) {
    const entry = trash.find((t) => t.id === id);
    if (!entry || trashBusy) return;
    setTrashBusy(true);
    try {
      const doc = await fetchTournamentData(id);
      if (!doc) {
        showToast("Το έγγραφο του τουρνουά δεν βρέθηκε στη βάση — δεν μπορεί να γίνει επαναφορά.");
        return;
      }
      const { deletedAt, ...restored } = entry;
      const nextIndex = [...archive.filter((t) => t.id !== id), restored];
      const indexSaved = await saveIndexChecked(nextIndex);
      let check = null;
      try {
        check = indexSaved ? await loadIndexStrict() : null;
      } catch {
        check = null;
      }
      if (!check || !check.some((t) => t.id === id)) {
        showToast("Ο κατάλογος δεν ενημερώθηκε — το τουρνουά μένει στον κάδο.");
        return;
      }
      const nextTrash = trash.filter((t) => t.id !== id);
      if (!(await saveSysTrash(nextTrash))) {
        reportSaveFailure(`Κάδος — το «${entry.name}» επανήλθε στον κατάλογο αλλά φαίνεται ακόμα και στον κάδο`);
      }
      setTrash(nextTrash);
      setArchive(nextIndex);
      setTrashAction(null);
      showToast(`Επαναφέρθηκε: ${entry.name}`);
      if (runRecompute) await recomputeEloAndSeasonFromScratch(nextIndex);
    } finally {
      setTrashBusy(false);
    }
  }

  /** Deletes one unofficial tournament's document and then takes it out of
   * the trash list (saved right away). Shared by the per-row deletion and
   * «Άδειασμα κάδου». Σ1: if the document could not be deleted, stop — the
   * entry stays in the trash so the deletion can be retried. Returns null
   * on that failure, otherwise { nextTrash, trashSaved }. */
  async function purgeOne(entry, currentTrash) {
    if (!(await deleteTournamentData(entry.id))) {
      reportSaveFailure(`Οριστική διαγραφή «${entry.name || entry.id}» — δεν διαγράφηκε, παραμένει στον κάδο`);
      return null;
    }
    const nextTrash = currentTrash.filter((t) => t.id !== entry.id);
    const trashSaved = await saveSysTrash(nextTrash);
    if (!trashSaved) reportSaveFailure("Κάδος");
    setTrash(nextTrash);
    return { nextTrash, trashSaved };
  }

  /** «Άδειασμα κάδου» (build 2026-12-11.01): every unofficial tournament
   * of the trash, one by one, with the same steps as the per-row deletion.
   * Stops at the first failure; official ones are never deleted. */
  async function emptyTrash() {
    if (!isSuper || trashBusy) return;
    const targets = trash.filter((t) => !t.isOfficial);
    const officialLeft = trash.length - targets.length;
    if (targets.length === 0) return;
    setTrashBusy(true);
    setTrashAction(null);
    let done = 0;
    try {
      await busy.run("Άδειασμα κάδου", async (p) => {
        p.phase("Άδειασμα κάδου", targets.length);
        let current = trash;
        for (const entry of targets) {
          const res = await purgeOne(entry, current);
          if (!res) return;
          current = res.nextTrash;
          done += 1;
          p.tick();
          // the trash list could not be saved: stop, so the list in the
          // database never falls further behind the deleted documents
          if (!res.trashSaved) return;
        }
      });
    } finally {
      setTrashBusy(false);
    }
    const rest = officialLeft > 0 ? ` Έμειναν ${officialLeft} επίσημα.` : "";
    if (done === targets.length) showToast(`Διαγράφηκαν ${done} τουρνουά.${rest}`);
    else showToast(`Διαγράφηκαν ${done} από ${targets.length} τουρνουά — η διαγραφή σταμάτησε (δες το κόκκινο πλαίσιο).${rest}`);
  }

  /** Permanent deletion — only for tournaments that are NOT official. */
  async function purgeFromTrash(id) {
    const entry = trash.find((t) => t.id === id);
    if (!entry || trashBusy) return;
    if (entry.isOfficial) {
      showToast("Ένα επίσημο τουρνουά δεν διαγράφεται οριστικά — κάν' το πρώτα ανεπίσημο.");
      return;
    }
    setTrashBusy(true);
    try {
      const res = await purgeOne(entry, trash);
      if (!res) return;
      setTrashAction(null);
      showToast("Το τουρνουά διαγράφηκε οριστικά.");
    } finally {
      setTrashBusy(false);
    }
  }

  async function markTrashedUnofficial(id) {
    const entry = trash.find((t) => t.id === id);
    if (!entry || trashBusy) return;
    setTrashBusy(true);
    try {
      const doc = await fetchTournamentData(id);
      if (!doc) {
        showToast("Το έγγραφο του τουρνουά δεν βρέθηκε.");
        return;
      }
      if (!(await saveTournamentData(id, { ...doc, isOfficial: false }))) {
        reportSaveFailure(`Τουρνουά «${entry.name || id}» — η σήμανση ως ανεπίσημο δεν αποθηκεύτηκε`);
        return;
      }
      const nextTrash = trash.map((t) => (t.id === id ? { ...t, isOfficial: false } : t));
      if (!(await saveSysTrash(nextTrash))) reportSaveFailure("Κάδος");
      setTrash(nextTrash);
      setTrashAction(null);
      showToast("Σημειώθηκε ως ανεπίσημο — τώρα μπορεί να διαγραφεί οριστικά.");
    } finally {
      setTrashBusy(false);
    }
  }
  // #endregion Κάδος

  /* ---- permanent person ids ---- */

  // #region Μητρώο & μόνιμα ID (μετάπτωση, ένωση προσώπων)
  function playerHasHistory(key) {
    const h = eloData?.players?.[key];
    return !!h && (h.games > 0 || h.matches > 0);
  }


  // «Μεταφορά στοιχείων επικοινωνίας» (5A): preview, Export of the last
  // 24 hours, then moveContacts (write, verify, and only then strip the
  // public registry). Works from a fresh strict read of the registry.



  async function mergePersons(keepKey, absorbKey, runRecompute) {
    const keep = registry.players[keepKey];
    const absorb = registry.players[absorbKey];
    if (!keep || !absorb || keepKey === absorbKey) return;
    const union = (a, b) => [...new Map([...(a || []), ...(b || [])].map((m) => [JSON.stringify(m), m])).values()];
    const merged = {
      ...keep,
      aliases: [...new Set([...personSpellings(keep), ...personSpellings(absorb)])],
      club: keep.club || absorb.club,
      clubId: keep.clubId || absorb.clubId || null,
      ...(keep.regNo || absorb.regNo ? { regNo: Math.min(...[keep.regNo, absorb.regNo].filter(Boolean)) } : {}),
      email: keep.email || absorb.email,
      phone: keep.phone || absorb.phone,
      membership: union(keep.membership, absorb.membership),
      hasDiscount: !!(keep.hasDiscount || absorb.hasDiscount),
      discountAmount: keep.discountAmount ?? absorb.discountAmount ?? 32,
      needsInfo: !!(keep.needsInfo && absorb.needsInfo),
      // 2026-10-24.03: the spellings of external sources stay with the person
      ...((keep.extNames || absorb.extNames) ? { extNames: [...new Set([...(keep.extNames || []), ...(absorb.extNames || [])])] } : {}),
    };
    const nextPlayers = { ...registry.players, [keepKey]: merged };
    delete nextPlayers[absorbKey];
    persistRegistry({ players: nextPlayers });
    setMergeFor(null);
    setMergeTarget("");
    setExpandedRegistryPlayer(keepKey);
    showToast(`Ενώθηκαν: «${absorb.name}» → «${keep.name}».`);
    // 2026-10-24.03: the imports that point to the absorbed person now point
    // to the one kept (before any Recompute, which reads them).
    const remap = await remapImportsPerson(absorbKey, keepKey, { load: fetchTournamentDataStrict, save: saveTournamentData });
    if (remap.failed.length) reportSaveFailure(`Ένωση προσώπων — δεν ενημερώθηκαν οι εισαγωγές: ${remap.failed.join(", ")}. Διόρθωση από Διαχείριση → Εισαγωγές.`);
    if (remap.changed.length) refreshImports();
    if (runRecompute) await recomputeEloAndSeasonFromScratch();
    else {
      const ys = [...new Set(remap.changed.filter((c) => importCountsInStandings(c.doc)).map((c) => importSeason(c.doc)).filter(Boolean))];
      for (const y of ys) await recomputeEloAndSeasonFromScratch(undefined, { scope: { season: y } });
    }
  }
  // #endregion Μητρώο & μόνιμα ID (μετάπτωση, ένωση προσώπων)

  // #region Επίσημο τουρνουά, στοιχεία τουρνουά, μετάπτωση διοργανώσεων
  async function confirmOfficialToggle(runRecompute) {
    const next = !isOfficial;
    setConfirmingOfficial(false);
    setIsOfficial(next);
    if (!tournamentId) return;
    if (!(await saveTournamentData(tournamentId, { ...currentSnapshot(), isOfficial: next }))) {
      // Keep the screen and the catalogue in line with what is stored.
      setIsOfficial(!next);
      reportSaveFailure(`Τουρνουά «${tournamentName || tournamentId}» — η αλλαγή επίσημο/ανεπίσημο δεν αποθηκεύτηκε`);
      return;
    }
    const updated = archive.map((t) => (t.id === tournamentId ? { ...t, isOfficial: next } : t));
    setArchive(updated);
    const indexSaved = await saveIndexChecked(updated);
    if (runRecompute && indexSaved) await recomputeEloAndSeasonFromScratch(updated);
  }

  /* ---- Build 2: tournament details (date, season, competition, club) ---- */

  /** Saves an admin edit of an existing tournament's date, season,
   * competition and organising club, both in its own document and in the
   * catalogue. Numbers (ELO, standings) are not touched here; if the
   * tournament already counts, the admin is told to run Recompute. */
  async function saveTournamentMeta() {
    if (!metaEdit || !tournamentId) return;
    if (!tournamentEditable()) return;
    if (seasonLocked(sysState, Number(metaEdit.seasonYear)) && Number(metaEdit.seasonYear) !== seasonYear) {
      showToast(`Η σεζόν ${sn(metaEdit.seasonYear)} είναι κλειδωμένη — δεν μπορεί να μπει τουρνουά σε αυτήν.`);
      return;
    }
    const nextCreatedAt = withLocalDate(createdAt, metaEdit.date);
    const nextSeason = Number(metaEdit.seasonYear) || seasonYear;
    const changes = {
      createdAt: nextCreatedAt,
      seasonYear: nextSeason,
      competitionId: metaEdit.competitionId,
      organisation: metaEdit.organisation.trim(),
      organisationClubId: metaEdit.organisationClubId || null,
    };
    const ok = await saveTournamentData(tournamentId, { ...currentSnapshot(), ...changes });
    if (!ok) {
      reportSaveFailure(`Στοιχεία τουρνουά «${tournamentName || "Untitled"}» — δεν αποθηκεύτηκαν`);
      return;
    }
    const countsNow = isOfficial && (phase === "finished" || history.length > 0);
    const numbersAffected =
      countsNow &&
      (isoToLocalYMD(nextCreatedAt) !== isoToLocalYMD(createdAt) || nextSeason !== seasonYear || changes.competitionId !== competitionId);
    setCreatedAt(nextCreatedAt);
    setSeasonYear(nextSeason);
    setCompetitionId(changes.competitionId);
    setOrganisation(changes.organisation);
    setOrganisationClubId(changes.organisationClubId);
    setMetaEdit(null);
    const updated = archive.map((t) =>
      t.id === tournamentId ? { ...t, date: nextCreatedAt, seasonYear: nextSeason, competitionId: changes.competitionId } : t
    );
    setArchive(updated);
    if (!(await saveIndexChecked(updated))) return;
    if (numbersAffected) {
      setNotice("Τα στοιχεία αποθηκεύτηκαν. Επειδή το τουρνουά μετράει ήδη σε ELO/Βαθμολογία, τρέξε Recompute ώστε να ενημερωθούν.");
    } else {
      showToast("Τα στοιχεία του τουρνουά αποθηκεύτηκαν.");
    }
  }

  function startMetaEdit() {
    setMetaEdit({
      date: isoToLocalYMD(createdAt) || isoToLocalYMD(new Date().toISOString()),
      seasonYear,
      competitionId,
      organisation: organisation || "",
      organisationClubId: organisationClubId || null,
    });
  }

  /** Opens a tournament from a player card's history, remembering the card. */
  async function openTournamentFromPlayer(id, playerKey) {
    setTournamentReturnPlayer(playerKey);
    await openArchived(id);
  }

  function backToPlayer() {
    const key = tournamentReturnPlayer;
    setTournamentReturnPlayer(null);
    if (!key || !registry.players[key]) {
      setPhase("players");
      return;
    }
    setNotice("");
    setExpandedRegistryPlayer(key);
    setPlayerDetailTab("stats");
    setPhase("playerDetail");
  }


  /** Dry run of the Build 2 migration: reads every tournament (catalogue and
   * trash) and reports what would be filled in. Changes nothing. */

  /** Applies the migration: fills competition (Premier League), organising
   * club (the home club) and, only where missing, the season. Season and
   * date that already exist are never changed. Stops at the first failure. */
  // #endregion Επίσημο τουρνουά, στοιχεία τουρνουά, μετάπτωση διοργανώσεων

  /* ---- data health: does the stored ELO / season match the catalogue? ---- */

  // #region Έλεγχος συνέπειας
  /** Strict reads: a failed read throws instead of looking like "nothing
   * stored", which would show differences that are not really there. */
  async function loadHealthInputs(indexOverride) {
    const [elo, years] = await Promise.all([loadEloStrict(), listSeasonYearsStrict()]);
    const seasons = {};
    for (const y of years) seasons[y] = await loadSeasonStrict(y);
    const index = Array.isArray(indexOverride) ? indexOverride : await loadIndexStrict();
    const imp = await fetchTournamentDataStrict(SYS_IMPORTS_ID);
    const standingsImports = (imp && Array.isArray(imp.list) ? imp.list : []).filter((t) => importCountsInStandings(t));
    return { elo, seasons, index, display: new Map(PERSON_DISPLAY), standingsImports };
  }

  async function refreshHealth(indexOverride) {
    try {
      setHealth(buildConsistencyReport(await loadHealthInputs(indexOverride)));
    } catch {
      /* the banner is best-effort: on a failed read it keeps its last state */
    }
  }

  async function runConsistencyCheck() {
    setConsistencyLoading(true);
    setConsistencyError("");
    try {
      const report = buildConsistencyReport(await loadHealthInputs());
      setConsistencyReport(report);
      setHealth(report);
    } catch {
      setConsistencyReport(null);
      setConsistencyError("Ο έλεγχος δεν ολοκληρώθηκε — η βάση δεν διαβάστηκε. Δοκίμασε ξανά.");
    } finally {
      setConsistencyLoading(false);
    }
  }

  useEffect(() => {
    if (!isAdmin) return;
    if (phase === "dashboard" || phase === "elo" || phase === "season" || phase === "archive" || phase === "control") refreshHealth();
  }, [isAdmin, phase, archive.length]);
  // #endregion Έλεγχος συνέπειας

  /* ---- player registry ---- */

  // #region Μητρώο παικτών: στοιχεία, συνδρομές, ιστορικό
  function persistRegistry(next) {
    const merged = { ...registry, ...next };
    // Registry numbers are never reused: remember the highest one ever given.
    if (merged.regNoVersion === 1) {
      const top = Math.max(merged.regNoMax || 0, ...Object.values(merged.players || {}).map((p) => p.regNo || 0));
      merged.regNoMax = top;
    }
    setPersonLookup(merged);
    setRegistry(merged);
    saveRegistryChecked(merged);
  }

  /** A fresh registry entry. After the migration it gets a permanent id and
   * remembers the spelling it was created with; before it, the old name key. */
  function registryWithNewPerson(name, extra = {}) {
    // 5C: a person added by a club administrator belongs to their club (the
    // club of the open competition when it is theirs), so they can manage it.
    if (!isSuper && adminClubIds.length > 0 && !extra.clubId) {
      const owner = String((competitionsFrom(sysState).find((c) => c.id === competitionId) || {}).ownerClubId || "");
      const clubId = adminClubIds.includes(owner) ? owner : adminClubIds[0];
      extra = { ...extra, clubId, club: clubDisplay(sysState, clubId, "") };
    }
    const migrated = registry.identityVersion === 2;
    const key = migrated ? newPersonId(registry.players) : normalizeName(name);
    const entry = {
      name,
      ...(migrated ? { aliases: [baseName(name)] } : {}),
      club: "", email: "", phone: "", membership: [], needsInfo: true, hasDiscount: false, discountAmount: 32,
      ...(registry.regNoVersion === 1 ? { regNo: nextRegNo(registry) } : {}),
      ...extra,
    };
    return { key, entry };
  }

  function addRegistryPlayer() {
    let suffix = 1;
    let name = "New Player";
    while (registry.players[normalizeName(name)]) {
      suffix += 1;
      name = `New Player ${suffix}`;
    }
    const { key, entry } = registryWithNewPerson(name);
    const next = { players: { ...registry.players, [key]: entry } };
    persistRegistry(next);
    setExpandedRegistryPlayer(key);
    loadPlayerTournamentHistory(name);
  }

  function saveContactDraft(key) {
    const player = registry.players[key];
    if (!player || !contactDraft) return;
    const newName = (contactDraft.name || "").trim();
    if (!newName) {
      showToast("Ο παίκτης χρειάζεται όνομα πριν από την αποθήκευση.");
      return;
    }
    const stillNeedsInfo = contactDraft.email.trim() || contactDraft.phone.trim() ? false : player.needsInfo;
    if (registry.identityVersion === 2) {
      // The person keeps their permanent id; the new spelling becomes an alias
      // next to the old ones, so every earlier tournament still finds them.
      const taken = Object.entries(registry.players).find(([k, p]) => k !== key && personSpellings(p).includes(baseName(newName)));
      if (taken) {
        showToast(`Το όνομα «${newName}» ανήκει ήδη σε άλλο πρόσωπο (${taken[1].name}). Αν είναι ο ίδιος παίκτης, χρησιμοποίησε «Ένωση με άλλο πρόσωπο».`);
        return;
      }
      const aliases = [...new Set([...personSpellings(player), baseName(newName)])];
      const updated = { ...player, ...contactDraft, name: newName, aliases, needsInfo: stillNeedsInfo };
      // A guest who joins the Greek registry gets a registry number then.
      if (!updated.guest && !updated.regNo && registry.regNoVersion === 1) updated.regNo = nextRegNo(registry);
      persistRegistry({ players: { ...registry.players, [key]: updated } });
      showToast(`${newName} saved.`);
      return;
    }
    const newKey = normalizeName(newName);
    const updated = { ...player, ...contactDraft, name: newName, needsInfo: stillNeedsInfo };
    const nextPlayers = { ...registry.players };
    if (newKey !== key) delete nextPlayers[key];
    nextPlayers[newKey] = updated;
    persistRegistry({ players: nextPlayers });
    if (newKey !== key) setExpandedRegistryPlayer(newKey);
    showToast(`${newName} saved.`);
  }

  function deleteRegistryPlayer(key) {
    const player = registry.players[key];
    if (!player) return;
    const history = eloData?.players?.[key];
    if (history && (history.games > 0 || history.matches > 0)) {
      setConfirmingDeletePlayer(null);
      showToast(`Ο/Η ${player.name} έχει ιστορικό αγώνων και δεν διαγράφεται από το μητρώο.`);
      return;
    }
    const nextPlayers = { ...registry.players };
    delete nextPlayers[key];
    persistRegistry({ players: nextPlayers });
    setExpandedRegistryPlayer(null);
    setConfirmingDeletePlayer(null);
    showToast(`${player.name} removed from the registry.`);
  }

  function addMembershipRow(key, year) {
    const player = registry.players[key];
    if (!player) return;
    const exists = player.membership.some((m) => m.year === year);
    if (exists) return;
    const nextMembership = [...player.membership, { year, member: true, dues: true }].sort((a, b) => b.year - a.year);
    const next = { players: { ...registry.players, [key]: { ...player, membership: nextMembership } } };
    persistRegistry(next);
  }

  function updateMembershipRow(key, year, field, value) {
    const player = registry.players[key];
    if (!player) return;
    const nextMembership = player.membership.map((m) => (m.year === year ? { ...m, [field]: value } : m));
    const next = { players: { ...registry.players, [key]: { ...player, membership: nextMembership } } };
    persistRegistry(next);
  }

  function removeMembershipRow(key, year) {
    const player = registry.players[key];
    if (!player) return;
    const nextMembership = player.membership.filter((m) => m.year !== year);
    const next = { players: { ...registry.players, [key]: { ...player, membership: nextMembership } } };
    persistRegistry(next);
  }

  async function loadPlayerTournamentHistory(name) {
    const key = normalizeName(name);
    const years = await listSeasonYears();
    const rows = [];
    for (const year of years) {
      const season = await loadSeason(year);
      const entry = season.players[key];
      if (entry) {
        Object.entries(entry.entries).forEach(([tournamentId, e]) => {
          rows.push({ year, tournamentId, tournamentName: e.tournamentName, date: e.date, points: e.points });
        });
      }
    }
    rows.forEach((r) => {
      const t = archive.find((x) => x.id === r.tournamentId);
      r.competitionId = t ? t.competitionId || DEFAULT_COMPETITION_ID : DEFAULT_COMPETITION_ID;
    });
    // imported tournaments the person played in (Build 4B)
    Object.entries(importDocs).forEach(([id, doc]) => {
      if (!doc.personMap || isMatchlist(doc)) return; // match lists: own section on the card
      const names = Object.entries(doc.personMap).filter(([, k]) => k === key).map(([n]) => n);
      if (names.length === 0) return;
      const pl = (doc.placements || []).find((p) => names.includes(p.name));
      const date = importDateIso(doc.date) || doc.importedAt;
      rows.push({ year: importSeason(doc), tournamentId: id, tournamentName: doc.name, date, points: null, position: pl ? pl.position : null, positionLabel: pl ? pl.positionLabel || null : null, competitionId: importCompetitionId(doc), imported: true });
    });
    rows.sort((a, b) => new Date(b.date) - new Date(a.date));
    setPlayerHistoryCache((prev) => ({ ...prev, [key]: rows }));
  }
  // #endregion Μητρώο παικτών: στοιχεία, συνδρομές, ιστορικό

  // #region ELO & Recompute
  /** Replays every match chronologically (the 11 embedded historical days,
   * then any other archived tournament by date) into a fresh, throwaway ELO
   * state, snapshotting each participant's rating and cumulative win rate
   * after each day/tournament. Computed once, cached, and reused for every
   * player card — recomputing per player would repeat the same replay. */
  async function computeEloTimeline() {
    // 5D: same engine as Recompute, with the per-match ledger and the
    // per-tournament timeline — computed only when a player's history is opened.
    setEloTimelineLoading(true);
    try {
      const built = await buildRankingElo({
        members: new Set(eloRankingsFrom(sysState)[0].competitionIds),
        catalogue: archive,
        importIds: Object.keys(importDocs || {}),
        loadTournament: (id) => fetchTournamentData(id),
        loadImport: async (id) => importDocs[id] || (await fetchTournamentData(id)),
        registry,
        withLedger: true,
        weightOf: (sid) => eloWeightOf(sysState, sid),
      });
      const timeline = built.timeline;
      timeline.__ledger = built.ledger;
      setEloTimeline(timeline);
    } finally {
      setEloTimelineLoading(false);
    }
  }

  /** Rebuilds the ELO and EVERY season's standings entirely from scratch
   * (Build 2: each tournament goes to its own season; a season left with no
   * counting tournament is emptied, so a stray test entry disappears),
   * replaying every tournament flagged "Official" (isOfficial: true), in
   * chronological order, straight from its own stored history — the 11
   * League days are flagged this way by default. Any tournament NOT
   * flagged Official (e.g. a test) is skipped entirely, whether or not it
   * still exists in the archive — no need to delete it first. */
  async function recomputeEloAndSeasonFromScratch(indexOverride, opts = {}) {
    const sc = opts.scope || "all";
    const label = sc === "elo" ? "Recompute ELO" : sc && typeof sc === "object" ? `Recompute Βαθμολογίας ${sn(Number(sc.season))}` : "Recompute ELO και Βαθμολογίας";
    return busy.run(label, (p) => recomputeEloAndSeasonRun(indexOverride, opts, p));
  }

  async function recomputeEloAndSeasonRun(indexOverride, opts, p) {
    // 5D.3: opts.scope — "all" (default; used after data changes such as a
    // merge of persons), "elo" (only the main ELO ranking — Κατατάξεις ELO),
    // or { season: id } (only that season's standings — competition page).
    const scope = opts.scope || "all";
    const doElo = scope !== "elo" ? scope === "all" : true;
    const seasonOnly = scope && typeof scope === "object" ? Number(scope.season) : null;
    const doSeasons = scope === "all" || seasonOnly !== null;
    setNotice(doElo && doSeasons ? "Recompute ELO και Βαθμολογίας…" : doElo ? "Recompute κατάταξης ELO…" : `Recompute Βαθμολογίας σεζόν ${sn(seasonOnly)}…`);
    let elo = { players: {}, initialized: true };
    const seasonsBuilt = {}; // year -> { players }
    const seasonTournaments = {}; // year -> count
    const appliedNow = {};
    let matchesCounted = 0;
    const builtAt = new Date().toISOString();

    const catalogue = Array.isArray(indexOverride) ? indexOverride : archive;
    // 5D: the main ELO ranking is rebuilt by the shared engine, from the
    // official in-app tournaments AND the imported tournaments of its member
    // competitions, in date order. Strict reads: if anything cannot be read,
    // nothing at all is written.
    const dataCache = {};
    const loadStrict = async (id) => {
      if (!(id in dataCache)) {
        dataCache[id] = await fetchTournamentDataStrict(id);
        p.tick();
      }
      return dataCache[id];
    };
    if (doElo) try {
      const importsList = await fetchTournamentDataStrict(SYS_IMPORTS_ID);
      const importIds = (importsList && Array.isArray(importsList.list) ? importsList.list : []).map((x) => x.id);
      const eloMembers = new Set(eloRankingsFrom(sysState)[0].competitionIds);
      p.phase("Recompute ELO", importIds.length + catalogue.filter((t) => t.isOfficial && eloMembers.has(t.competitionId || DEFAULT_COMPETITION_ID)).length);
      const built = await buildRankingElo({
        members: eloMembers,
        catalogue, importIds, loadTournament: loadStrict, loadImport: loadStrict, registry,
        weightOf: (sid) => eloWeightOf(sysState, sid),
      });
      elo = built.elo;
      Object.assign(appliedNow, built.applied);
      elo.appliedImports = built.appliedImports;
      matchesCounted = built.matches;
    } catch {
      setNotice("");
      reportSaveFailure("Recompute — ένα τουρνουά ή μια εισαγωγή δεν διαβάστηκε· ΔΕΝ γράφτηκε τίποτα. Δοκίμασε ξανά.");
      return;
    }
    // The season standings: tournaments whose competition keeps standings.
    const officialTournaments = !doSeasons ? [] : catalogue
      .filter((t) => countsTowardStandings(t) && (seasonOnly === null || (Number(t.seasonYear) || seasonForDate(t.date)) === seasonOnly))
      .sort((a, b) => new Date(a.date) - new Date(b.date));
    if (doSeasons) p.phase(seasonOnly !== null ? `Recompute Βαθμολογίας ${sn(seasonOnly)}` : "Recompute Βαθμολογίας", officialTournaments.filter((t) => !(t.id in dataCache)).length);
    for (const t of officialTournaments) {
      // Strict read: if any official tournament cannot be read, stop and
      // write nothing — a rebuild without it would silently drop its matches.
      let data;
      try {
        data = await loadStrict(t.id);
      } catch {
        setNotice("");
        reportSaveFailure(`Recompute — το τουρνουά «${t.name}» δεν διαβάστηκε· ΔΕΝ γράφτηκε τίποτα. Δοκίμασε ξανά.`);
        return;
      }
      if (!data || !data.history || !data.players) continue;
      if (data.phase === "finished") {
        const year = Number(data.seasonYear) || seasonForDate(data.createdAt) || 2026;
        if (!seasonsBuilt[year]) seasonsBuilt[year] = { players: {} };
        seasonTournaments[year] = (seasonTournaments[year] || 0) + 1;
        const season = seasonsBuilt[year];
        data.players.forEach((p) => {
          const key = normalizeName(p.name);
          if (!season.players[key]) season.players[key] = { name: displayNameFor(key, p.name), entries: {} };
          season.players[key].name = displayNameFor(key, p.name);
          season.players[key].entries[t.id] = { tournamentName: data.tournamentName, date: data.createdAt, ...seasonEntryFromMatchLog(p, bonusRoundsOf(data)) };
        });
      }
    }
    // 2026-10-24.01: imported tournaments with countsInStandings (fully
    // matched) — the same entries, with the import's id. Strict reads: if
    // the list or one of them cannot be read, nothing is written.
    const seasonImports = {}; // year -> count
    if (doSeasons) {
      let lst;
      try {
        lst = await loadStrict(SYS_IMPORTS_ID);
      } catch {
        setNotice("");
        reportSaveFailure("Recompute — η λίστα εισαγωγών δεν διαβάστηκε· ΔΕΝ γράφτηκε τίποτα. Δοκίμασε ξανά.");
        return;
      }
      const counting = (lst && Array.isArray(lst.list) ? lst.list : [])
        .filter((it) => importCountsInStandings(it) && importSeason(it) && (seasonOnly === null || importSeason(it) === seasonOnly));
      p.addTotal(counting.filter((it) => !(it.id in dataCache)).length);
      for (const it of counting) {
        let d;
        try {
          d = await loadStrict(it.id);
        } catch {
          setNotice("");
          reportSaveFailure(`Recompute — η εισαγωγή «${it.name}» δεν διαβάστηκε· ΔΕΝ γράφτηκε τίποτα. Δοκίμασε ξανά.`);
          return;
        }
        if (!d || !importCountsInStandings(d, { matchedOnly: true })) continue; // not matched yet: counts after the matching
        const byPerson = seasonEntriesFromImport(d);
        const year = importSeason(d);
        if (!byPerson || !year) continue;
        if (!seasonsBuilt[year]) seasonsBuilt[year] = { players: {} };
        seasonImports[year] = (seasonImports[year] || 0) + 1;
        const season = seasonsBuilt[year];
        Object.entries(byPerson).forEach(([key, v]) => {
          if (!season.players[key]) season.players[key] = { name: v.name, entries: {} };
          season.players[key].name = displayNameFor(key, season.players[key].name);
          season.players[key].entries[it.id] = v.entry;
        });
      }
    }

    // Every season that exists in the database is rewritten — those with no
    // counting tournament become empty. The listing is strict: if it fails,
    // nothing at all is written.
    let existingYears = [];
    if (scope === "all") try {
      existingYears = await listSeasonYearsStrict();
    } catch {
      setNotice("");
      reportSaveFailure("Recompute — η λίστα σεζόν δεν διαβάστηκε· ΔΕΝ γράφτηκε τίποτα. Δοκίμασε ξανά.");
      return;
    }
    const yearsToWrite = !doSeasons ? [] : seasonOnly !== null ? [seasonOnly] : [...new Set([...existingYears, ...Object.keys(seasonsBuilt).map(Number)])].sort((a, b) => a - b);

    // A locked season's standings may only change with explicit consent.
    if (!opts.allowLocked) {
      const conflicts = [];
      for (const y of yearsToWrite.filter((x) => seasonLocked(sysState, x))) {
        let current;
        try {
          current = await loadSeasonStrict(y);
        } catch {
          setNotice("");
          reportSaveFailure(`Recompute — η κλειδωμένη σεζόν ${sn(y)} δεν διαβάστηκε· ΔΕΝ γράφτηκε τίποτα. Δοκίμασε ξανά.`);
          return;
        }
        if (seasonFingerprint(current) !== seasonFingerprint(seasonsBuilt[y] || { players: {} })) conflicts.push(y);
      }
      if (conflicts.length > 0) {
        setNotice("");
        setRecomputeLockConflict({ years: conflicts, indexOverride: Array.isArray(indexOverride) ? indexOverride : null, scope });
        return;
      }
    }

    let eloSaved = true;
    if (doElo) {
    elo.appliedTournaments = appliedNow;
    elo.builtFrom = {
      at: builtAt,
      tournaments: Object.keys(appliedNow).length,
      matches: matchesCounted,
      players: Object.keys(elo.players).length,
      seasons: Object.fromEntries(
        yearsToWrite.map((y) => [String(y), { tournaments: seasonTournaments[y] || 0, ...(seasonImports[y] ? { imports: seasonImports[y] } : {}), players: Object.keys(seasonsBuilt[y]?.players || {}).length }])
      ),
    };
    eloSaved = await saveEloChecked(elo);
    }
    let seasonsOk = eloSaved;
    if (eloSaved) {
      for (const y of yearsToWrite) {
        if (!(await saveSeason(y, seasonsBuilt[y] || { players: {} }))) {
          const notWritten = yearsToWrite.filter((x) => x >= y).map(sn).join(", ");
          reportSaveFailure(`Recompute — δεν αποθηκεύτηκε η Βαθμολογία των σεζόν ${notWritten} (η ELO αποθηκεύτηκε). Τρέξε ξανά το Recompute.`);
          seasonsOk = false;
          break;
        }
      }
    }
    setNotice("");
    if (!eloSaved || !seasonsOk) {
      refreshHealth(catalogue);
      return;
    }
    if (doElo) {
      setEloData(elo);
      setEloTimeline(null);
      setPlayerMatchStatsCache({});
    }
    if (doSeasons && (seasonOnly === null || seasonOnly === seasonBrowseYear)) setSeasonData(seasonsBuilt[seasonBrowseYear] || { players: {} });
    const perSeason = yearsToWrite.map((y) => `${sn(y)}: ${seasonTournaments[y] || 0} τουρνουά${seasonImports[y] ? ` + ${seasonImports[y]} ${seasonImports[y] === 1 ? "εισαγωγή" : "εισαγωγές"}` : ""}`).join(" · ");
    showToast(doElo && !doSeasons ? `Η κατάταξη ELO ξαναχτίστηκε (${matchesCounted} αγώνες).` : `Recompute ολοκληρώθηκε — ${perSeason || "Βαθμολογία"}`);
    refreshHealth(catalogue);
  }
  // #endregion ELO & Recompute

  // #region RSS & σύνοψη
  /** Builds a ready-to-paste Greek recap of this tournament: top finishers,
   * movement at the top of Season Standings, and ELO movement at the top —
   * with plain-text links back into the app (deep-linking via #season/#elo)
   * for anyone who wants the full detail. Pure text generation; nothing is
   * posted or sent anywhere — the admin copies and pastes it themselves. */
  async function generateRecap() {
    setRecapLoading(true);
    try {
      const APP_URL = "https://bgfed-tournament.vercel.app";
      const thisEntry = archive.find((t) => t.id === tournamentId);
      const dateLabel = thisEntry
        ? new Date(thisEntry.date).toLocaleDateString("el-GR", { day: "numeric", month: "long", year: "numeric" })
        : "";
      const dayNamesEl = [
        { name: "Κυριακή", article: "την" },
        { name: "Δευτέρα", article: "τη" },
        { name: "Τρίτη", article: "την" },
        { name: "Τετάρτη", article: "την" },
        { name: "Πέμπτη", article: "την" },
        { name: "Παρασκευή", article: "την" },
        { name: "Σάββατο", article: "το" },
      ];
      const dayInfo = thisEntry ? dayNamesEl[new Date(thisEntry.date).getDay()] : null;
      const dayName = dayInfo ? `${dayInfo.article} ${dayInfo.name}` : "";
      const ordinalMatch = tournamentName.match(/Ημέρα\s*(\d+)/) || tournamentName.match(/(\d+)/);
      const ordinalPhrase = ordinalMatch ? `το ${ordinalMatch[1]}ο τουρνουά` : "το τουρνουά αυτής της αγωνιστικής";
      const introLine = dayName && dateLabel
        ? `${dayName.charAt(0).toUpperCase()}${dayName.slice(1)} ${dateLabel}, πραγματοποιήθηκε ${ordinalPhrase} της φετινής σεζόν. Είχε ${players.length} συμμετοχές, και τα αποτελέσματα έχουν ως εξής:`
        : `Πραγματοποιήθηκε ${ordinalPhrase} της φετινής σεζόν, με ${players.length} συμμετοχές. Τα αποτελέσματα έχουν ως εξής:`;

      // 1. Top finishers of this specific tournament. "Winner(s) of the
      // day" = only players with a perfect record (wins === totalRounds).
      // 2026-12-08.02: a knockout's are the winner and the runner-up of the final.
      const perfectWinners = koData ? standings.filter((r) => r.rank === 1) : players.filter((p) => p.wins === totalRounds);
      const runnersUp = koData ? standings.filter((r) => r.rank === 2) : totalRounds > 1 ? players.filter((p) => p.wins === totalRounds - 1) : [];

      // 2. Season Standings: compare with vs. without this tournament's entries.
      const seasonFull = await loadSeason(seasonYear);
      const recapRules = rulesForSeason(sysState, seasonYear);
      const recapBestOf = recapRules.bestOf;
      const afterStandings = computeSeasonStandings(seasonFull, recapBestOf, await buildSeasonHeadToHead(archive, seasonYear, loadTournamentForDisplay, null, importDocsList), recapRules.completionBonus, standingsOptions(sysState, seasonYear, recapRules));
      const seasonBefore = JSON.parse(JSON.stringify(seasonFull));
      Object.values(seasonBefore.players).forEach((p) => { delete p.entries[tournamentId]; });
      const beforeStandings = computeSeasonStandings(seasonBefore, recapBestOf, await buildSeasonHeadToHead(archive, seasonYear, loadTournamentForDisplay, tournamentId, importDocsList), recapRules.completionBonus, standingsOptions(sysState, seasonYear, recapRules));
      const beforeRank = {};
      beforeStandings.forEach((p, i) => { beforeRank[p.name] = i + 1; });
      const top5Season = afterStandings.slice(0, 5).map((p, i) => {
        const prev = beforeRank[p.name];
        let move = "νέος στην κορυφή";
        if (prev) {
          const diff = prev - (i + 1);
          move = diff > 0 ? `▲ από #${prev}` : diff < 0 ? `▼ από #${prev}` : "παραμένει";
        }
        return `${i + 1}. ${p.name} — ${p.total}β (${move})`;
      });

      // 3. ELO: replay every earlier tournament (by date) to get a clean
      // "before today" snapshot, then diff against the current live ratings.
      const seenIds = new Set();
      const chronological = [...archive]
        .filter((t) => { if (seenIds.has(t.id)) return false; seenIds.add(t.id); return true; })
        .sort((a, b) => new Date(a.date) - new Date(b.date));
      const selfIdx = chronological.findIndex((t) => t.id === tournamentId);
      const priorTournaments = selfIdx >= 0 ? chronological.slice(0, selfIdx) : [];
      const eloBefore = { players: {} };
      for (const t of priorTournaments) {
        const data = await fetchTournamentData(t.id);
        if (!data || !data.history) continue;
        data.history.forEach((entry) => {
          pairsByLength(entry, data).forEach((g) => {
            const roundMatches = [];
            g.pairs.forEach((pr) => {
              if (!pr.result) return;
              const w = data.players.find((p) => p.id === pr.result.winnerId);
              const l = data.players.find((p) => p.id === pr.result.loserId);
              if (!w || !l) return;
              roundMatches.push({ w: w.name, l: l.name, ret: pr.result.method === "retirement" });
            });
            applyEloRoundBatch(eloBefore, roundMatches, g.matchLength, eloWeightOf(sysState, t.seasonYear));
          });
        });
      }
      const eloNow = await loadElo();
      const top5Elo = Object.values(eloNow.players)
        .sort((a, b) => b.rating - a.rating)
        .slice(0, 5)
        .map((p, i) => {
          const key = normalizeName(p.name);
          const before = eloBefore.players[key]?.rating ?? ELO_INITIAL;
          const delta = Math.round(p.rating - before);
          const deltaLabel = delta > 0 ? `Δ +${delta}` : delta < 0 ? `Δ ${delta}` : "χωρίς μεταβολή σήμερα";
          return `${i + 1}. ${p.name} — ${Math.round(p.rating)} (${deltaLabel})`;
        });

      const lines = [
        `📊 Αποτελέσματα: ${tournamentName}${dateLabel ? " — " + dateLabel : ""}`,
        introLine,
        "",
        perfectWinners.length > 0
          ? `🏆 ${perfectWinners.length > 1 ? "Νικητές της ημέρας" : "Νικητής της ημέρας"}: ${perfectWinners.map((p) => p.name).join(", ")} (${totalRounds} νίκες)`
          : `🏆 Κανείς με τέλειο σκορ σήμερα`,
        ...(runnersUp.length > 0 ? [`Από ${totalRounds - 1} νίκες έκαναν οι: ${runnersUp.map((p) => p.name).join(", ")}`] : []),
        "",
        "📈 Βαθμολογία:",
        ...top5Season,
        "",
        "⭐ Κατάταξη ELO:",
        ...top5Elo,
        "",
        "Δείτε αναλυτικά:",
        `👉 Βαθμολογία: ${APP_URL}#season`,
        `👉 Κατάταξη ELO: ${APP_URL}#elo`,
      ];

      setRecapText(lines.join("\n"));
    } catch (err) {
      showToast("Αποτυχία δημιουργίας σύνοψης — δοκίμασε ξανά.");
    } finally {
      setRecapLoading(false);
    }
  }

  /** Adds the already-generated recap as a new item in the shared RSS
   * feed (Firestore), which /api/feed turns into real RSS XML. WordPress
   * (via a plugin like Feedzy) — or anything else that reads RSS — picks
   * it up on its own schedule; nothing is pushed to bgfed.gr directly,
   * so Cloudflare's bot protection never sees an incoming request from us. */
  const [addingToFeed, setAddingToFeed] = useState(false);
  async function addRecapToFeed() {
    if (!isSuper) return; // Σ2: the feed feeds the Federation's site
    if (!recapText) return;
    setAddingToFeed(true);
    try {
      // Read strictly: a failed read must not look like an empty feed, or the
      // write below would replace every published item with this one.
      let items;
      try {
        items = await loadFeedItemsStrict();
      } catch {
        reportSaveFailure("RSS feed — δεν επιχειρήθηκε, γιατί το feed δεν διαβάστηκε");
        return;
      }

      // Group the plain-text lines into visual sections (title, winner,
      // standings, ELO, links) and render each as its own styled box —
      // only for the WordPress/HTML version. The copy/paste version stays
      // plain text, since Facebook etc. can't render boxes anyway.
      const rawLines = recapText.split("\n").filter((line) => line.trim() !== "");
      const groups = [];
      const startMarkers = ["📊", "🏆", "📈", "⭐", "Δείτε αναλυτικά:"];
      rawLines.forEach((line) => {
        const isNewGroup = startMarkers.some((m) => line.startsWith(m));
        if (isNewGroup || groups.length === 0) groups.push([line]);
        else groups[groups.length - 1].push(line);
      });
      // WordPress strips inline style="" attributes from imported content
      // for security, so custom boxes never survive, and blockquote/hr
      // didn't look good either. Use plain headings for most sections —
      // every WP theme styles <h4> distinctly with zero custom CSS needed.
      // The two ranking groups (Standings/ELO) become real <table>
      // elements instead, so the numbers line up — something plain text
      // can never do reliably (and Facebook/copy-paste can't render a
      // table at all, hence this is only worth doing for the HTML feed).
      const linkLineRe = /^👉 (.+?): (https?:\/\/\S+)$/;
      const rankLineRe = /^(\d+)\.\s+(.+?)\s+—\s+(.+?)\s+\((.+?)\)$/;
      const rankGroupHeaders = { "📈 Βαθμολογία:": "Βαθμοί", "⭐ Κατάταξη ELO:": "ELO" };
      const htmlDescription = groups
        .map((group) => {
          const header = group[0];
          if (rankGroupHeaders[header]) {
            const rows = group
              .slice(1)
              .map((line) => line.match(rankLineRe))
              .filter(Boolean)
              .map((m) => {
                // A couple of &nbsp; give the cells breathing room — WordPress
                // strips inline style="" (incl. padding) from imported content,
                // so real CSS spacing isn't an option here, only literal text.
                // The "β"/"Δ" suffix-prefix make sense in plain-text copy/paste
                // but are redundant once there's an actual column header, so
                // they're stripped only for this table version.
                const value = m[3].replace(/β$/, "");
                const trend = m[4].replace(/^Δ\s*/, "");
                return `<tr><td>&nbsp;${m[1]}&nbsp;</td><td>&nbsp;${m[2]}&nbsp;</td><td>&nbsp;${value}&nbsp;</td><td>&nbsp;${trend}&nbsp;</td></tr>`;
              })
              .join("");
            // Fixed, matching column widths on both tables (the "width"
            // attribute, not style="" — WordPress keeps this one), so the
            // Player column lines up the same whether the longest name in
            // this particular table happens to be short or long.
            return `<h4>${header}</h4><table width="100%"><thead><tr><th width="8%">#</th><th width="46%">Παίκτης</th><th width="20%">${rankGroupHeaders[header]}</th><th width="26%">Μεταβολή</th></tr></thead><tbody>${rows}</tbody></table>`;
          }
          return group
            .map((line, i) => {
              const linkMatch = line.match(linkLineRe);
              if (linkMatch) return `<p>👉 <a href="${linkMatch[2]}">${linkMatch[1]}</a></p>`;
              if (i === 0) return line.startsWith("🏆") ? `<h3>${line}</h3>` : `<h4>${line}</h4>`;
              return `<p>${line}</p>`;
            })
            .join("");
        })
        .join("");
      const newItem = {
        guid: `${tournamentId || "tournament"}-${Date.now()}`,
        title: `Αποτελέσματα: ${tournamentName}`,
        description: htmlDescription,
        link: `https://bgfed-tournament.vercel.app/?recap=${tournamentId || "tournament"}-${Date.now()}`,
        pubDate: new Date().toISOString(),
      };
      const updated = [newItem, ...items].slice(0, 20); // keep the feed small
      if (await saveFeedItemsChecked(updated)) showToast("Προστέθηκε στο RSS feed!");
    } catch (err) {
      setNotice(`Αποτυχία προσθήκης στο feed: ${err.message}`);
    } finally {
      setAddingToFeed(false);
    }
  }

  /** Empties the RSS feed entirely — does not touch anything already
   * imported into WordPress (those are now regular WP posts/drafts,
   * independent of us); it only clears what /api/feed will show next. */
  async function clearFeed() {
    try {
      if (await saveFeedItemsChecked([])) showToast("Το RSS feed αδειάστηκε.");
    } catch (err) {
      setNotice(`Αποτυχία αδειάσματος feed: ${err.message}`);
    }
  }
  // #endregion RSS & σύνοψη

  // #region Στατιστικά & καρτέλα παίκτη
  /** Full breakdown of one player against every opponent they've ever
   * faced — across the 11 historical days and every other saved
   * tournament. Matched by normalized name (same approach as ELO/season
   * aggregation elsewhere in the app). Returns one row per opponent with
   * the full meeting list, so the UI can show a compact table with an
   * expandable per-opponent detail instead of one pair at a time. */
  async function computeOpponentBreakdown(playerName, scope = statsScope, competition = statsCompetition) {
    setH2hLoading(true);
    setH2hResult(null);
    try {
      const key = normalizeName(playerName);
      const opponentsMap = {};

      const others = archive
        .filter((t) => t.isOfficial && tournamentInScope(t, scope) && (competition === "all" || (t.competitionId || DEFAULT_COMPETITION_ID) === competition))
        .sort((a, b) => new Date(a.date) - new Date(b.date));
      for (const t of others) {
        const data = await fetchTournamentData(t.id);
        if (!data || !data.history || !data.players) continue;
        data.history.forEach((entry) => {
          entry.pairs.forEach((pr) => {
            if (!pr.result) return;
            const p1 = data.players.find((p) => p.id === pr.p1);
            const p2 = data.players.find((p) => p.id === pr.p2);
            if (!p1 || !p2) return;
            const k1 = normalizeName(p1.name);
            const k2 = normalizeName(p2.name);
            if (k1 !== key && k2 !== key) return;
            const oppPlayer = k1 === key ? p2 : p1;
            const oppKey = normalizeName(oppPlayer.name);
            if (!opponentsMap[oppKey]) opponentsMap[oppKey] = { name: oppPlayer.name, meetings: [] };
            if (pr.result.method === "double_retirement") {
              opponentsMap[oppKey].meetings.push({ date: t.date, tournamentName: shortTournamentLabel(t.name), winner: null, loser: null, method: "double_retirement" });
            } else {
              const w = data.players.find((p) => p.id === pr.result.winnerId);
              const l = data.players.find((p) => p.id === pr.result.loserId);
              if (!w || !l) return;
              opponentsMap[oppKey].meetings.push({ date: t.date, tournamentName: shortTournamentLabel(t.name), winner: w.name, loser: l.name, method: pr.result.method });
            }
          });
        });
      }

      // matches of the imported tournaments (Build 4B)
      importedMatches(scope, competition).forEach((m) => {
        if (m.p1Key !== key && m.p2Key !== key) return;
        const oppKey = m.p1Key === key ? m.p2Key : m.p1Key;
        const opp = oppKey ? registry.players[oppKey] : null;
        if (!opp) return;
        const winner = registry.players[m.winnerKey];
        const loser = registry.players[m.winnerKey === m.p1Key ? m.p2Key : m.p1Key];
        if (!opponentsMap[oppKey]) opponentsMap[oppKey] = { name: opp.name, meetings: [] };
        opponentsMap[oppKey].meetings.push({ date: m.date, tournamentName: shortTournamentLabel(m.tournamentName), winner: winner?.name, loser: loser?.name, method: m.method });
      });

      const rows = Object.values(opponentsMap).map((o) => {
        const meetings = [...o.meetings].sort((a, b) => new Date(a.date) - new Date(b.date));
        // A double retirement is listed but is not a game that anyone won or lost.
        const decided = meetings.filter((m) => m.method !== "double_retirement");
        const wins = decided.filter((m) => m.winner && normalizeName(m.winner) === key).length;
        const total = decided.length;
        const losses = total - wins;
        const pct = total > 0 ? Math.round((wins / total) * 1000) / 10 : 0;
        return { name: o.name, meetings, total, wins, losses, pct };
      });
      rows.sort((a, b) => b.total - a.total);

      setH2hResult({ playerName, rows, scope });
    } catch (err) {
      showToast("Αποτυχία υπολογισμού — δοκίμασε ξανά.");
    } finally {
      setH2hLoading(false);
    }
  }

  /** Federation-wide statistics: longest win/loss streaks, tournament title
   * counts, and how many tournament-days each player has spent leading
   * Season Standings and ELO. Replays every saved tournament in chronological
   * order once; heavier than Head-to-Head, so it's triggered by a button
   * rather than running automatically. Retirements and byes are excluded
   * entirely from streaks (as if that match never happened), matching how
   * they're already excluded from ELO and win%. */
  /** Season-level overview: how many players/tournaments this season,
   * average turnout, how many players are brand new this year, roughly
   * how many individual matches were played, plus two highlights — the
   * biggest ELO upset and the player who gained the most rating — both
   * scoped to matches that happened within this season's own tournaments
   * (ELO itself stays continuous/all-time; only the "which matches count
   * as this season's highlights" question is scoped by year). */
  async function computeSeasonOverview(year) {
    setSeasonStatsLoading(true);
    setSeasonStatsResult(null);
    try {
      // "all": every season merged into one (each tournament belongs to one season).
      let season;
      if (year === "all") {
        season = { players: {} };
        for (const y of await listSeasonYears()) {
          const s = await loadSeason(y);
          Object.entries(s.players || {}).forEach(([k, p]) => {
            if (!season.players[k]) season.players[k] = { name: p.name, entries: {} };
            Object.assign(season.players[k].entries, p.entries || {});
          });
        }
      } else {
        season = await loadSeason(year);
      }
      const playerEntries = Object.entries(season.players || {}).filter(([, p]) => Object.keys(p.entries || {}).length > 0);
      const tournamentIdSet = new Set();
      const perTournamentCounts = {};
      playerEntries.forEach(([, p]) => {
        Object.keys(p.entries || {}).forEach((id) => {
          tournamentIdSet.add(id);
          perTournamentCounts[id] = (perTournamentCounts[id] || 0) + 1;
        });
      });
      const tournamentCount = tournamentIdSet.size;
      const playerCount = playerEntries.length;
      const avgParticipants = tournamentCount > 0
        ? Math.round((Object.values(perTournamentCounts).reduce((a, b) => a + b, 0) / tournamentCount) * 10) / 10
        : 0;
      let totalMatchInstances = 0;
      playerEntries.forEach(([, p]) => Object.values(p.entries || {}).forEach((e) => { totalMatchInstances += e.matches ?? 0; }));
      const totalMatches = Math.round(totalMatchInstances / 2);

      const allYears = await listSeasonYears();
      const priorKeys = new Set();
      for (const y of year === "all" ? [] : allYears.filter((y) => y < year)) {
        const s = await loadSeason(y);
        Object.entries(s.players || {}).forEach(([key, p]) => {
          if (Object.keys(p.entries || {}).length > 0) priorKeys.add(key);
        });
      }
      const newPlayers = year === "all" ? null : playerEntries.filter(([key]) => !priorKeys.has(key)).length;

      const seenIds = new Set();
      const chronological = [...archive]
        .filter((t) => { if (seenIds.has(t.id)) return false; seenIds.add(t.id); return true; })
        .filter(countsTowardRatings)
        .sort((a, b) => new Date(a.date) - new Date(b.date));
      const eloRunning = { players: {} };
      const ratingAtSeasonStart = {};
      const ratingAtSeasonEnd = {};
      let biggestUpset = null;
      let totalNormalMatches = 0;
      let totalUpsets = 0;
      const perTournamentUpsets = {};
      for (const t of chronological) {
        const data = await fetchTournamentData(t.id);
        if (!data || !data.history) continue;
        const byId = {};
        (data.players || []).forEach((p) => { byId[p.id] = p; });
        const inSeason = tournamentIdSet.has(t.id);
        if (inSeason && !perTournamentUpsets[t.id]) perTournamentUpsets[t.id] = { name: t.name, matches: 0, upsets: 0 };
        data.history.forEach((entry) => {
          if (inSeason) {
            entry.pairs.forEach((pr) => {
              if (!pr.result || pr.result.method !== "normal") return;
              const w = byId[pr.result.winnerId];
              const l = byId[pr.result.loserId];
              if (!w || !l) return;
              const wKey = normalizeName(w.name);
              const lKey = normalizeName(l.name);
              if (ratingAtSeasonStart[wKey] === undefined) ratingAtSeasonStart[wKey] = eloRunning.players[wKey]?.rating ?? ELO_INITIAL;
              if (ratingAtSeasonStart[lKey] === undefined) ratingAtSeasonStart[lKey] = eloRunning.players[lKey]?.rating ?? ELO_INITIAL;
              const wRatingBefore = eloRunning.players[wKey]?.rating ?? ELO_INITIAL;
              const lRatingBefore = eloRunning.players[lKey]?.rating ?? ELO_INITIAL;
              totalNormalMatches += 1;
              perTournamentUpsets[t.id].matches += 1;
              if (wRatingBefore < lRatingBefore) {
                totalUpsets += 1;
                perTournamentUpsets[t.id].upsets += 1;
                const margin = Math.round(lRatingBefore - wRatingBefore);
                if (!biggestUpset || margin > biggestUpset.margin) {
                  biggestUpset = {
                    winner: w.name, loser: l.name, margin, date: t.date, tournamentName: t.name,
                    winnerRatingBefore: Math.round(wRatingBefore), loserRatingBefore: Math.round(lRatingBefore),
                  };
                }
              }
            });
          }
          eloBatchesOfEntry(entry, byId, data).forEach((b) => applyEloRoundBatch(eloRunning, b.matches, b.matchLength, eloWeightOf(sysState, t.seasonYear)));
        });
        if (inSeason) {
          (data.players || []).forEach((p) => {
            const key = normalizeName(p.name);
            if (eloRunning.players[key]) ratingAtSeasonEnd[key] = eloRunning.players[key].rating;
          });
        }
      }

      let mostImproved = null;
      Object.keys(ratingAtSeasonEnd).forEach((key) => {
        const start = ratingAtSeasonStart[key];
        const end = ratingAtSeasonEnd[key];
        if (start === undefined) return;
        const delta = Math.round(end - start);
        if (!mostImproved || delta > mostImproved.delta) {
          mostImproved = { name: eloRunning.players[key]?.name || key, delta, startRating: Math.round(start), endRating: Math.round(end) };
        }
      });

      const upsetRate = totalNormalMatches > 0 ? Math.round((totalUpsets / totalNormalMatches) * 1000) / 10 : 0;
      let mostSurprisingTournament = null;
      Object.values(perTournamentUpsets).forEach((tt) => {
        if (tt.matches === 0) return;
        const rate = Math.round((tt.upsets / tt.matches) * 1000) / 10;
        if (!mostSurprisingTournament || rate > mostSurprisingTournament.rate) {
          mostSurprisingTournament = { name: tt.name, rate, upsets: tt.upsets, matches: tt.matches };
        }
      });

      setSeasonStatsResult({ year, scope: year, tournamentCount, playerCount, avgParticipants, newPlayers, totalMatches, biggestUpset, mostImproved, upsetRate, mostSurprisingTournament });
    } catch (err) {
      showToast("Αποτυχία υπολογισμού στατιστικών σεζόν — δοκίμασε ξανά.");
    } finally {
      setSeasonStatsLoading(false);
    }
  }

  async function computeStatistics(scope = statsScope, competition = statsCompetition) {
    setStatsLoading(true);
    setStatsResult(null);
    try {
      const seenIds = new Set();
      const chronological = [...archive]
        .filter((t) => { if (seenIds.has(t.id)) return false; seenIds.add(t.id); return true; })
        .filter((t) => t.isOfficial)
        .sort((a, b) => new Date(a.date) - new Date(b.date));

      const eloRunning = { players: {} };
      const seasonRunningByYear = {}; // each season runs on its own, with its own rules
      const h2hRunningByYear = {}; // tie-break 4 of each running season
      const perPlayerSequence = {};
      const titleCounts = {};
      const eloLeaderDays = {};
      const standingsLeaderDays = {};
      const attendance = {}; // key -> { name, current, max, currentStart, maxStart, maxEnd }

      for (const t of chronological) {
        const data = await fetchTournamentData(t.id);
        if (!data || !data.players) continue;
        const tPlayers = data.players;
        const byId = {};
        tPlayers.forEach((p) => { byId[p.id] = p; });
        // ELO is continuous: every counting tournament is replayed, but only
        // tournaments inside the chosen period add to streaks, titles and
        // leadership days.
        const feedsElo = countsTowardRatings(t);
        if (!tournamentInScope(t, scope) || (competition !== "all" && (t.competitionId || DEFAULT_COMPETITION_ID) !== competition)) {
          if (feedsElo && data.history) {
            data.history.forEach((entry) => eloBatchesOfEntry(entry, byId, data).forEach((b) => applyEloRoundBatch(eloRunning, b.matches, b.matchLength, eloWeightOf(sysState, t.seasonYear))));
          }
          continue;
        }

        // Participation streak: every player ever seen gets bumped this
        // round — present (in tPlayers) extends their streak, absent
        // resets it to 0. Covers players who joined partway through too.
        const presentKeys = new Set(tPlayers.map((p) => normalizeName(p.name)));
        const allKnownKeys = new Set([...Object.keys(attendance), ...presentKeys]);
        allKnownKeys.forEach((key) => {
          const present = presentKeys.has(key);
          const name = present ? tPlayers.find((p) => normalizeName(p.name) === key).name : attendance[key]?.name;
          if (!attendance[key]) attendance[key] = { name, current: 0, max: 0, currentStart: null, maxStart: null, maxEnd: null };
          const a = attendance[key];
          a.name = name || a.name;
          if (present) {
            if (a.current === 0) a.currentStart = t.date;
            a.current += 1;
            if (a.current > a.max) { a.max = a.current; a.maxStart = a.currentStart; a.maxEnd = t.date; }
          } else {
            a.current = 0;
          }
        });

        // Tournament title — only for tournaments that have actually
        // finished; an in-progress test tournament has no real winner yet.
        if (data.phase === "finished") {
          const standings = tournamentRanking(data, tPlayers);
          if (standings.length > 0) {
            const winner = standings[0];
            const key = normalizeName(winner.name);
            if (!titleCounts[key]) titleCounts[key] = { name: winner.name, count: 0, tournaments: [] };
            titleCounts[key].count += 1;
            titleCounts[key].tournaments.push({ name: t.name, date: t.date });
          }
        }

        // Per-player chronological sequence, normal matches only
        tPlayers.forEach((p) => {
          const key = normalizeName(p.name);
          if (!perPlayerSequence[key]) perPlayerSequence[key] = { name: p.name, seq: [] };
          (p.matchLog || []).forEach((m) => {
            if (m.method !== "normal") return;
            perPlayerSequence[key].seq.push({ date: t.date, tournamentName: t.name, result: m.result });
          });
        });

        // ELO running total + leader snapshot for this tournament
        if (data.history && feedsElo) {
          data.history.forEach((entry) => {
            eloBatchesOfEntry(entry, byId, data).forEach((b) => applyEloRoundBatch(eloRunning, b.matches, b.matchLength, eloWeightOf(sysState, t.seasonYear)));
          });
        }
        const eloValues = Object.entries(eloRunning.players);
        if (eloValues.length > 0) {
          const [leaderKey] = eloValues.reduce((a, b) => (b[1].rating > a[1].rating ? b : a));
          eloLeaderDays[leaderKey] = (eloLeaderDays[leaderKey] || 0) + 1;
        }

        // Season Standings running total + leader snapshot
        const runYear = Number(t.seasonYear) || seasonForDate(t.date) || 2026;
        if (!seasonRunningByYear[runYear]) seasonRunningByYear[runYear] = { players: {} };
        const seasonRunning = seasonRunningByYear[runYear];
        tPlayers.forEach((p) => {
          const key = normalizeName(p.name);
          if (!seasonRunning.players[key]) seasonRunning.players[key] = { name: p.name, entries: {} };
          seasonRunning.players[key].name = p.name;
          const wins = p.matchLog.filter((m) => m.method === "normal" && m.result === "win").length;
          const matches = p.matchLog.filter((m) => m.method !== "bye" && m.method !== "retirement_win").length;
          const normalMatches = p.matchLog.filter((m) => m.method === "normal").length;
          seasonRunning.players[key].entries[t.id] = { points: p.wins, wins, matches, normalMatches, allRounds: playedAllRounds(p, bonusRoundsOf(data)) };
        });
        if (!h2hRunningByYear[runYear]) h2hRunningByYear[runYear] = {};
        addTournamentHeadToHead(h2hRunningByYear[runYear], tPlayers);
        const seasonStandingsNow = computeSeasonStandings(seasonRunning, rulesForSeason(sysState, runYear).bestOf, headToHeadFrom(h2hRunningByYear[runYear]), rulesForSeason(sysState, runYear).completionBonus, standingsOptions(sysState, runYear));
        if (seasonStandingsNow.length > 0) {
          const leaderKey = normalizeName(seasonStandingsNow[0].name);
          standingsLeaderDays[leaderKey] = (standingsLeaderDays[leaderKey] || 0) + 1;
        }
      }

      // Streaks: every maximal run per player, then take the global top 3.
      const winStreaks = [];
      Object.values(perPlayerSequence).forEach(({ name, seq }) => {
        let i = 0;
        while (i < seq.length) {
          let j = i;
          while (j < seq.length && seq[j].result === seq[i].result) j++;
          if (seq[i].result === "win") winStreaks.push({ name, length: j - i, startDate: seq[i].date, endDate: seq[j - 1].date });
          i = j;
        }
      });
      winStreaks.sort((a, b) => b.length - a.length);

      const participationStreaks = Object.values(attendance)
        .filter((a) => a.max > 0)
        .map((a) => ({ name: a.name, length: a.max, startDate: a.maxStart, endDate: a.maxEnd }))
        .sort((a, b) => b.length - a.length);

      // titles won in imported tournaments (Build 4B)
      Object.values(importDocs).forEach((doc) => {
        if (!doc.personMap || !doc.placements || !doc.placements[0]) return;
        const date = importDateIso(doc.date) || doc.importedAt;
        if (!tournamentInScope({ date, seasonYear: importSeason(doc) }, scope)) return;
        if (competition !== "all" && importCompetitionId(doc) !== competition) return;
        const wKey = doc.personMap[doc.placements[0].name];
        const w = wKey ? registry.players[wKey] : null;
        if (!w) return;
        if (!titleCounts[wKey]) titleCounts[wKey] = { name: w.name, count: 0, tournaments: [] };
        titleCounts[wKey].count += 1;
        titleCounts[wKey].tournaments.push({ name: doc.name, date });
      });
      const titles = Object.values(titleCounts).sort((a, b) => b.count - a.count);
      const eloLeaders = Object.entries(eloLeaderDays)
        .map(([key, days]) => ({ name: eloRunning.players[key]?.name || key, days }))
        .sort((a, b) => b.days - a.days);
      const standingsLeaders = Object.entries(standingsLeaderDays)
        .map(([key, days]) => ({
          name: Object.values(seasonRunningByYear).map((sr) => sr.players[key]?.name).find(Boolean) || displayNameFor(key, key),
          days,
        }))
        .sort((a, b) => b.days - a.days);

      setStatsResult({ scope,
        topWinStreaks: winStreaks.slice(0, 3),
        topParticipationStreaks: participationStreaks.slice(0, 3),
        titles,
        eloLeaders,
        standingsLeaders,
      });
    } catch (err) {
      showToast("Αποτυχία υπολογισμού στατιστικών — δοκίμασε ξανά.");
    } finally {
      setStatsLoading(false);
    }
  }

  async function loadPlayerMatchStats(name) {
    const key = normalizeName(name);
    const myRating = eloData.players?.[key]?.rating ?? ELO_INITIAL;
    let vsStrongerW = 0, vsStrongerL = 0, vsWeakerW = 0, vsWeakerL = 0;
    for (const t of archive) {
      const data = await fetchTournamentData(t.id);
      if (!data || !data.players) continue;
      const me = data.players.find((p) => normalizeName(p.name) === key);
      if (!me || !me.matchLog) continue;
      me.matchLog.forEach((m) => {
        if (m.method === "bye" || !m.opponentId) return;
        const opp = data.players.find((p) => p.id === m.opponentId);
        if (!opp) return;
        const oppRating = eloData.players?.[normalizeName(opp.name)]?.rating ?? ELO_INITIAL;
        const isWin = m.result === "win";
        if (oppRating > myRating) {
          if (isWin) vsStrongerW += 1; else vsStrongerL += 1;
        } else {
          if (isWin) vsWeakerW += 1; else vsWeakerL += 1;
        }
      });
    }
    setPlayerMatchStatsCache((prev) => ({ ...prev, [key]: { vsStrongerW, vsStrongerL, vsWeakerW, vsWeakerL } }));
  }

  function openPlayerDetail(key) {
    setNotice("");
    setConfirmingDeletePlayer(null);
    // The contact tab only for whoever may manage this player (a club
    // administrator: only the players of their clubs); everyone else starts —
    // and stays — on the playing stats.
    const mayManage = isSuper || (isAdminAny && adminClubIds.includes(String(registry.players?.[key]?.clubId || "")));
    setPlayerDetailTab(mayManage ? "contact" : "stats");
    setExpandedRegistryPlayer(key);
    setPlayerDetailReturnPhase(phase);
    setPhase("playerDetail");
    if (!playerHistoryCache[key]) {
      loadPlayerTournamentHistory(registry.players[key].name);
    }
    if (!playerMatchStatsCache[key]) {
      loadPlayerMatchStats(registry.players[key].name);
    }
    if (eloTimeline === null && !eloTimelineLoading) {
      computeEloTimeline();
    }
  }
  // #endregion Στατιστικά & καρτέλα παίκτη

  /* ---------------------------------------------------------------------- */
  /* Derived data                                                           */
  /* ---------------------------------------------------------------------- */

  // #region Παράγωγες τιμές για τις οθόνες
  // Tie-breaks (build 2026-10-19.02): Buchholz, Cut-1, Median, head-to-head,
  // shared place — also while the tournament runs (pairings don't use them).
  const tiebreaks = computeTiebreaks(players);

  // Shared, visible "recompute" panel — used on both Season Standings and
  // ELO Ratings so admins actually notice it, instead of a small hidden
  // link at the very bottom of one page.
  const staleReasons = isAdmin ? describeStaleReasons(health) : [];
  const staleBlock =
    isAdmin && health && health.needsRecompute && staleReasons.length > 0 ? (
      <div className="notice" style={{ borderColor: "var(--accent)", background: "var(--accent-soft)", color: "var(--ink)" }}>
        <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
        <div>
          <p style={{ margin: "0 0 4px 0", fontWeight: 700 }}>Το αποθηκευμένο ELO / η Βαθμολογία ίσως δεν ταιριάζουν με τα τουρνουά</p>
          {staleReasons.map((r, i) => (
            <p key={i} style={{ margin: "0 0 2px 0" }}>• {r}</p>
          ))}
          <p style={{ margin: "6px 0 0 0" }}>Πάτα Recompute για να ξαναχτιστούν.</p>
        </div>
      </div>
    ) : null;
  const builtFrom = eloData?.builtFrom;
  const mainRanking = eloRankingsFrom(sysState)[0]; // 5D
  const rankingsOfCompetition = (compId) => eloRankingsFrom(sysState).filter((r) => r.competitionIds.includes(compId)).map((r) => r.name).join(", ") || "δεν μετράει";
  const rankingMembersLabel = (r) => r.competitionIds.map((id) => competitionsFrom(sysState).find((c) => c.id === id)?.name || id).join(", ") || "—";
  // keep module-level helpers (ELO counting) in step with the settings
  setRuntimeCompetitionState(sysState);
  // On the Season and ELO pages only the warning stays; the tools live in
  // the admin page ("Διαχείριση").
  const staleNotice = staleBlock ? (
    <div style={{ marginBottom: 16 }}>
      {staleBlock}
      <button className="btn-secondary" onClick={() => { setControlTab("rankings"); setPhase("control"); }}>Άνοιγμα Διαχείρισης (Κατατάξεις ELO)</button>
    </div>
  ) : null;

  /* Σ2: sizes of the stored documents (the database allows 1 MiB per
   * document) — read on demand, super administrator only. */
  const [dataSizes, setDataSizes] = useState(null);
  async function computeDataSizes() {
    setDataSizes({ loading: true });
    const size = (x) => new Blob([JSON.stringify(x || {})]).size;
    const rows = [];
    const add = (label, data) => rows.push({ label, bytes: size(data) });
    try {
      add("Μητρώο (meta/registry)", await loadRegistryStrict());
      add("Στοιχεία επικοινωνίας (private/contacts)", await loadContactsStrict());
      add("Πανελλήνια ELO (meta/elo)", await loadEloStrict());
      add("Κατάλογος τουρνουά (meta/tournamentsIndex)", await loadIndexStrict());
      add("RSS feed (meta/rssFeed)", await loadFeedItemsStrict());
      add("Ρυθμίσεις (sys-state)", await fetchTournamentDataStrict(SYS_STATE_ID));
      add("Κάδος (sys-trash)", await fetchTournamentDataStrict("sys-trash"));
      for (const y of await listSeasonYearsStrict()) add(`Βαθμολογία σεζόν ${sn(y)}`, await loadSeasonStrict(y));
      const imports = await fetchTournamentDataStrict(SYS_IMPORTS_ID);
      for (const it of (imports && imports.list) || []) {
        const d = await fetchTournamentDataStrict(it.id);
        rows.push({ label: `Εισαγωγή: ${it.name || it.id}`, bytes: size(d), extra: d && (d.sourceSheetsJson || d.sourceSheets) ? `εκ των οποίων αρχικό Excel ${Math.round(size(d.sourceSheetsJson || d.sourceSheets) / 1024)} KB` : "" });
      }
      const tour = [];
      for (const it of archive) tour.push({ label: `Τουρνουά: ${it.name || it.id}`, bytes: size(await fetchTournamentData(it.id)) });
      tour.sort((a, b) => b.bytes - a.bytes);
      rows.push(...tour.slice(0, 5));
      rows.sort((a, b) => b.bytes - a.bytes);
      setDataSizes({ rows, tournaments: tour.length, total: [...rows, ...tour.slice(5)].reduce((s, r) => s + r.bytes, 0) });
    } catch {
      setDataSizes({ error: "Κάποιο έγγραφο δεν διαβάστηκε· δοκίμασε ξανά." });
    }
  }

  const recomputePanel = isSuper && (
      <>
      {staleBlock}
      <div className="recompute-panel">
        <div>
          <p style={{ fontWeight: 700, margin: "0 0 2px 0" }}>Έλεγχος δεδομένων</p>
          <p style={{ fontSize: 13, color: "var(--muted)", margin: 0 }}>Excel σύγκρισης και έλεγχος συνέπειας. Το Recompute γίνεται πλέον χωριστά: της ELO από το «Κατατάξεις ELO» και της Βαθμολογίας από τη σελίδα κάθε διοργάνωσης (ανά σεζόν).</p>
          {builtFrom && (
            <p style={{ fontSize: 12, color: "var(--muted)", margin: "4px 0 0 0" }}>
              Τελευταίο Recompute: {formatDate(builtFrom.at)} — {builtFrom.tournaments} τουρνουά, {builtFrom.matches} αγώνες, {builtFrom.players} παίκτες.
              {builtFrom.seasons && (
                  <> Ανά σεζόν: {Object.entries(builtFrom.seasons).map(([y, v]) => `${sn(y)}: ${v.tournaments} τουρνουά${v.imports ? ` + ${v.imports} εισαγωγές` : ""}, ${v.players} παίκτες`).join(" · ")}.</>
                )}
            </p>
          )}
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button className="btn-secondary" onClick={exportBaselineExcel}>
            <Download size={15} /> Εξαγωγή σε Excel
          </button>
          <button className="btn-secondary" onClick={runConsistencyCheck} disabled={consistencyLoading}>
            <Check size={15} /> {consistencyLoading ? "Έλεγχος…" : "Έλεγχος συνέπειας"}
          </button>
          <button className="btn-secondary" onClick={computeDataSizes} disabled={dataSizes?.loading}>
            <Info size={15} /> {dataSizes?.loading ? "Μέτρηση…" : "Μεγέθη δεδομένων"}
          </button>
        </div>
      </div>
      {dataSizes && !dataSizes.loading && (
        <div className="card" style={{ marginTop: 10 }}>
          {dataSizes.error ? <p className="field-warning">{dataSizes.error}</p> : (
            <>
              <p className="control-sub">Όριο της βάσης: 1.024 KB ανά έγγραφο. Σύνολο ~{Math.round(dataSizes.total / 1024)} KB ({dataSizes.tournaments} τουρνουά· φαίνονται τα 5 μεγαλύτερα).</p>
              <table className="cal-table">
                <thead><tr><th>Έγγραφο</th><th style={{ textAlign: "right" }}>KB</th><th style={{ textAlign: "right" }}>% ορίου</th></tr></thead>
                <tbody>
                  {dataSizes.rows.map((r) => (
                    <tr key={r.label}>
                      <td>{r.label}{r.extra ? <span className="cal-note"> · {r.extra}</span> : null}</td>
                      <td style={{ textAlign: "right" }}>{(r.bytes / 1024).toFixed(1)}</td>
                      <td style={{ textAlign: "right", color: r.bytes > 700 * 1024 ? "var(--accent)" : undefined, fontWeight: r.bytes > 700 * 1024 ? 700 : undefined }}>{Math.round((r.bytes / (1024 * 1024)) * 100)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <button className="btn-ghost" onClick={() => setDataSizes(null)}>Κλείσιμο</button>
            </>
          )}
        </div>
      )}
      {consistencyError && <p className="field-warning">{consistencyError}</p>}
      {consistencyReport && <ConsistencyReportView report={consistencyReport} onClose={() => setConsistencyReport(null)} />}
      </>
  );
  // 2026-12-07.04: elimination tournaments rank those still in first.
  const elimState = isKO ? null : eliminationState(players, eliminateAfterLosses);
  // 2026-12-08.02: one place for the ranking (knockout standings or Swiss order).
  const koData = isKO && knockout ? { format: "knockout", knockout } : null;
  const standings = koData ? tournamentRanking(koData, players) : tournamentRanking({ eliminateAfterLosses }, players, tiebreaks);
  const stillIn = koData ? knockoutRemaining(standings) : elimState ? Object.values(elimState).filter((e) => e.active).length : null;
  // Does the tournament end once the live round is closed (with its results so far)?
  const endsAfterThisRound = (() => {
    if (!eliminateAfterLosses) return round >= totalRounds;
    if (phase !== "tournament" || !currentPairings) return false;
    const after = replayPlayersFromHistory(players, [...history, { round, pairs: currentPairings.pairs, bye: currentPairings.bye }]);
    return tournamentEndsAfterRound({ n: eliminateAfterLosses, totalRounds, round, playersAfter: after });
  })();
  // Header line: «Swiss, 5 γύροι» or «Αποκλεισμός με 2 ήττες, μέχρι να μείνει ένας».
  const formatLine = koData
    ? L.koFinalTo(knockout.lengths.final)
    : eliminateAfterLosses
      ? `${L.tElimMeta(eliminateAfterLosses)} · ${phase === "finished" ? L.tRoundsN(totalRounds) : totalRounds ? L.tMaxRounds(totalRounds) : L.tUntilOne}`
      : L.tSwissRounds(totalRounds);
  // Knockout counters: the current round's name and its matches decided.
  const koCounters = (() => {
    if (!koData) return null;
    const states = matchStates(knockout);
    const ms = matchesOfRound(knockout, round).filter((m) => states[m.id].status !== "void" && !(m.result && (m.result.method === "bye" || m.result.method === "walkover")));
    const done = ms.filter((m) => m.result).length;
    return { roundLabel: koRoundName(round), done, total: ms.length };
  })();
  function koRoundName(r, isThird = false) {
    return knockoutRoundName(r, knockout ? knockout.rounds : 1, L, isThird);
  }
  const byId = {};
  players.forEach((p) => (byId[p.id] = p));

  function getRoundData(r) {
    if (phase === "tournament" && r === round) {
      return currentPairings ? { pairs: currentPairings.pairs, bye: currentPairings.bye, editable: true } : null;
    }
    const h = history.find((entry) => entry.round === r);
    if (!h) return null;
    return { pairs: h.pairs, bye: h.bye, editable: false };
  }

  const availableRounds =
    phase === "finished"
      ? Array.from({ length: totalRounds }, (_, i) => i + 1)
      : Array.from({ length: round }, (_, i) => i + 1);

  const roundData = getRoundData(selectedRound);
  // 2026-11-09.03: record before the shown round (win dots) and display order.
  const roundRecs = recordsBeforeRound(history, selectedRound);
  const roundOrder = roundData ? pairDisplayOrder(roundData.pairs, roundRecs) : [];

  const filteredArchive = [...archive, ...importedCatalogue()]
    .filter((t) => (searchName ? matchesSearch(t.name, searchName) : true))
    .filter((t) => (dateFrom ? new Date(t.date) >= new Date(dateFrom) : true))
    .filter((t) => (dateTo ? new Date(t.date) <= new Date(dateTo + "T23:59:59") : true))
    .filter((t) => (archiveSeason ? (Number(t.seasonYear) || seasonForDate(t.date)) === Number(archiveSeason) : true))
    .filter((t) => (archiveCompetition ? (t.competitionId || DEFAULT_COMPETITION_ID) === archiveCompetition : true))
    .sort((a, b) => new Date(b.date) - new Date(a.date));
  const archiveHasFilter = searchName || dateFrom || dateTo || archiveSeason || archiveCompetition;
  // Season options follow the chosen competition: only seasons that have
  // tournaments of that competition (all seasons when no competition is chosen).
  const archiveSeasonsFor = (comp) => [...new Set([...archive, ...importedCatalogue()]
    .filter((t) => (comp ? (t.competitionId || DEFAULT_COMPETITION_ID) === comp : true))
    .map((t) => Number(t.seasonYear) || seasonForDate(t.date)).filter(Boolean))].sort((a, b) => b - a);
  const archiveSeasonOptions = archiveSeasonsFor(archiveCompetition);
  const visibleArchive = archiveHasFilter || showAllArchive ? filteredArchive : filteredArchive.slice(0, 10);
  // #endregion Παράγωγες τιμές για τις οθόνες

  // #region Βοηθητικά οθονών: ανάλυση ELO, λίστα ζευγαρωμάτων
  /** "How this rating was reached" for one player: summary line and the
   * per-match table. Used on the player card and on the ELO page. Needs the
   * ELO replay (computeEloTimeline) to have run. */
  function renderEloLedger(key) {
    if (!eloTimeline || !eloTimeline.__ledger) {
      return <p style={{ fontSize: 13, color: "var(--muted)", margin: "8px 0" }}>{L.calculating}</p>;
    }
    const rows = eloTimeline.__ledger[key] || [];
    const stored = eloData.players?.[key]?.rating;
    const final = rows.length ? rows[rows.length - 1].ratingAfter : ELO_INITIAL;
    const agrees = stored === undefined || Math.abs(stored - final) < 0.5;
    return (
      <>
        <p style={{ fontSize: 13, color: "var(--muted)", margin: "8px 0" }}>
          {L.ledgerIntro(ELO_INITIAL, rankingMembersLabel(mainRanking))}{" "}{L.ledgerFinal} <strong>{Math.round(final)}</strong>
          {agrees ? L.ledgerAgrees : L.ledgerDiffers(Math.round(stored))}
        </p>
        <div style={{ overflowX: "auto", maxHeight: 420, overflowY: "auto" }}>
          <table className="cal-table ledger-table">
            <thead>
              <tr><th>{L.lgTournament}</th><th>{L.tRound}</th><th>{L.lgOpponent}</th><th>{L.lgResult}</th><th>{L.lgChange}</th><th>ELO</th></tr>
            </thead>
            <tbody>
              {[...rows].reverse().map((r, i) => (
                <tr key={i}>
                  <td>
                    {r.matchlist ? (
                      <span>{r.tournamentName}</span>
                    ) : (
                      <button className="history-link" onClick={() => (r.imported ? openImportPublic(r.tournamentId, { kind: "player", key }) : openTournamentFromPlayer(r.tournamentId, key))}>{r.imported ? r.tournamentName : shortTournamentLabel(r.tournamentName)}</button>
                    )}
                    <span className="cal-note"> · {formatDate(r.date)}</span>
                  </td>
                  <td>{r.round}</td>
                  <td>{pn(r.opponent)} <span className="cal-note">({Math.round(r.opponentRating)})</span></td>
                  <td>{r.ret ? (r.result === "win" ? `${L.wShort} (${L.retShort})` : `${L.lShort} (${L.retShort})`) : r.result === "win" ? L.winWord : L.lossWord}</td>
                  <td className={r.delta > 0 ? "pos" : r.delta < 0 ? "neg" : ""}>{r.ret ? "—" : `${r.delta > 0 ? "+" : ""}${r.delta.toFixed(1)}`}{!r.ret && eloWeightLabel(r.weight) && <span className="cal-note" title={L.eloWeightTip}> {eloWeightLabel(r.weight)}</span>}</td>
                  <td>{Math.round(r.ratingAfter)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </>
    );
  }

  /* ---- Pairings: list layout (same data and actions as the cards) ---- */

  /** Compact table of a round. Admin clicks the score to open the same
   * result actions the cards offer. `live` = tournament still running. */
  function renderPairingsList(live) {
    if (!roundData) return null;
    const rows = [];
    if (roundData.bye) {
      rows.push(
        <tr key="bye" className="pl-decided">
          <td className="cal-note">BYE</td>
          <td className="pl-name pl-win">{pn(byId[roundData.bye]?.name)}</td>
          <td className="pl-score">bye</td>
          <td className="pl-name cal-note">—</td>
        </tr>
      );
    }
    roundOrder.forEach((i) => {
      const pr = roundData.pairs[i];
      const p1 = byId[pr.p1];
      const p2 = byId[pr.p2];
      if (!p1 || !p2) return;
      const result = pr.result;
      const isDoubleRet = result && result.method === "double_retirement";
      const ret = result && result.method === "retirement";
      const s1 = !result || isDoubleRet ? 0 : result.winnerId === p1.id ? matchLength : 0;
      const s2 = !result || isDoubleRet ? 0 : result.winnerId === p2.id ? matchLength : 0;
      const doSetResult = (winnerId, loserId, method) =>
        live && roundData.editable ? setResult(i, winnerId, loserId, method) : setHistoricalResult(selectedRound, i, winnerId, loserId, method);
      const doClearResult = () => (live && roundData.editable ? clearResult(i) : clearHistoricalResult(selectedRound, i));
      const open = isAdmin && expandedMatch === i;
      rows.push(
        <tr key={`m${i}`} className={result ? "pl-decided" : ""}>
          <td className="cal-note">M{i + 1}-{selectedRound}</td>
          <td className={`pl-name ${result && !isDoubleRet ? (result.winnerId === p1.id ? "pl-win" : "pl-lose") : isDoubleRet ? "pl-lose" : ""}`}>{pn(p1.name)}<WinDots rec={roundRecs[p1.id]} /></td>
          <td className="pl-score">
            {isAdmin ? (
              <button className={`pl-score-btn ${open ? "active" : ""}`} onClick={() => setExpandedMatch(open ? null : i)} title="Καταχώρηση / αλλαγή αποτελέσματος">
                {result ? (isDoubleRet ? "Α.Α. – Α.Α." : `${s1} – ${s2}`) : "–  :  –"}
                <Pencil size={11} style={{ marginLeft: 6, opacity: 0.6 }} />
              </button>
            ) : result ? (
              isDoubleRet ? "Α.Α. – Α.Α." : `${s1} – ${s2}`
            ) : (
              <span className="cal-note">σε εξέλιξη</span>
            )}
          </td>
          <td className={`pl-name ${result && !isDoubleRet ? (result.winnerId === p2.id ? "pl-win" : "pl-lose") : isDoubleRet ? "pl-lose" : ""}`}>
            {pn(p2.name)}<WinDots rec={roundRecs[p2.id]} />
            {ret && <span className="cal-note"> · {pn(byId[result.loserId]?.name)} {L.retShort}</span>}
          </td>
        </tr>
      );
      if (open) {
        rows.push(
          <tr key={`e${i}`} className="pl-edit">
            <td colSpan={4}>
              {!result ? (
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                  <button className="btn-secondary" onClick={() => { doSetResult(p1.id, p2.id, "normal"); setExpandedMatch(null); }}>Νίκη {p1.name}</button>
                  <button className="btn-secondary" onClick={() => { doSetResult(p2.id, p1.id, "normal"); setExpandedMatch(null); }}>Νίκη {p2.name}</button>
                  <button className="btn-ghost" onClick={() => { doSetResult(p2.id, p1.id, "retirement"); setExpandedMatch(null); }}><UserX size={13} /> {p1.name} Α.Α.</button>
                  <button className="btn-ghost" onClick={() => { doSetResult(p1.id, p2.id, "retirement"); setExpandedMatch(null); }}><UserX size={13} /> {p2.name} Α.Α.</button>
                  <button className="btn-ghost" style={{ color: "var(--muted)" }} onClick={() => { doSetResult(null, null, "double_retirement"); setExpandedMatch(null); }}><UserX size={13} /> Και οι δύο Α.Α.</button>
                  <button className="btn-ghost" onClick={() => setExpandedMatch(null)}>Κλείσιμο</button>
                </div>
              ) : (
                <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                  <span style={{ fontSize: 13 }}>Για να αλλάξεις το αποτέλεσμα, αναίρεσέ το πρώτα.</span>
                  <button className="btn-secondary" onClick={doClearResult}>Αναίρεση αποτελέσματος</button>
                  <button className="btn-ghost" onClick={() => setExpandedMatch(null)}>Κλείσιμο</button>
                </div>
              )}
            </td>
          </tr>
        );
      }
    });
    return (
      <div style={{ overflowX: "auto" }}>
        <table className="cal-table pairings-list">
          <tbody>{rows}</tbody>
        </table>
      </div>
    );
  }

  function choosePairingsLayout(layout) {
    setPairingsLayout(layout);
    setExpandedMatch(null);
    try {
      localStorage.setItem("bgfed.pairingsLayout", layout);
    } catch {
      /* per-device convenience only */
    }
  }
  // #endregion Βοηθητικά οθονών: ανάλυση ELO, λίστα ζευγαρωμάτων

  /* ---- Imported tournaments (isolated preview) ---- */

  // #region Εισαγωγές & Πανελλήνια ELO
  async function loadImportsList() {
    try {
      const d = await fetchTournamentDataStrict(SYS_IMPORTS_ID);
      setImportsList(d && Array.isArray(d.list) ? d.list : []);
    } catch {
      setImportsList(null);
      showToast("Η λίστα εισαγωγών δεν διαβάστηκε — δοκίμασε ξανά.");
    }
  }

  /** Competition and season the bundle starts with: those of its first
   * tournament if they exist here, else the last choice of this visit, else
   * none — a new import never gets a competition silently. */
  function initialImportTarget(items) {
    const comps = competitionsFrom(sysState).filter((c) => canEditCompetition(c.id));
    const compOk = (id) => !!id && comps.some((c) => c.id === id);
    const seasonOk = (cid, sid) => !!sid && seasonsOfCompetition(sysState, cid, controlSeasons).some((x) => String(x.id) === String(sid));
    const first = (items[0] && items[0].doc) || {};
    if (compOk(first.competitionId)) {
      return { competitionId: first.competitionId, seasonYear: seasonOk(first.competitionId, first.seasonYear) ? String(first.seasonYear) : "" };
    }
    const last = lastImportTargetRef.current;
    if (last && compOk(last.competitionId)) {
      return { competitionId: last.competitionId, seasonYear: seasonOk(last.competitionId, last.seasonYear) ? String(last.seasonYear) : "" };
    }
    return { competitionId: "", seasonYear: "" };
  }

  /** bgfed-import-bundle/1, or a single bgfed-import/1 as a bundle of one;
   * or a match list (bgfed-matchlist/1). */
  function onImportFile(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      let data = null;
      try {
        data = JSON.parse(String(reader.result));
      } catch {
        showToast("Το αρχείο δεν διαβάζεται (δεν είναι έγκυρο JSON).");
        return;
      }
      if (data && data.format === MATCHLIST_FORMAT) {
        // A match list replaces the one with the same sourceId.
        const checked = validateMatchlist(data);
        const existing = (importsList || []).find((t) => t.kind === "matchlist" && data.sourceId && t.sourceId === data.sourceId);
        setImportView(null);
        setImportTarget(initialImportTarget([{ doc: data }]));
        setImportPreview({ kind: "matchlist", doc: data, ...checked, replaceId: existing ? existing.id : null, matching: data.matching && data.matching.format === "bgfed-matching/1" ? data.matching : null, fileName: file.name });
        return;
      }
      const checked = validateImportBundle(data);
      const items = checked.items.map((it) => {
        const existing = (importsList || []).find((t) => it.doc && t.sourceUrl && t.sourceUrl === it.doc.sourceUrl);
        return { ...it, replaceId: existing ? existing.id : null };
      });
      // countsInStandings of the file (the bundle's, or of its tournaments)
      // is only the switch's starting value.
      const fileCounts = data.countsInStandings === true || items.some((it) => it.doc && it.doc.countsInStandings === true);
      setImportView(null);
      setImportTarget({ ...initialImportTarget(items), countsInStandings: fileCounts });
      setImportPreview({ ...checked, items, fileName: file.name });
    };
    reader.readAsText(file);
  }

  async function saveImportList(list) {
    if (await saveTournamentData(SYS_IMPORTS_ID, { list })) {
      setImportsList(list);
      return true;
    }
    reportSaveFailure("Εισαγωγές — η λίστα δεν αποθηκεύτηκε");
    return false;
  }

  /** The preview's standings switch and calendar links (2026-10-24.01):
   * countsInStandings only for a competition with standings and a season
   * that is not locked; the links from the chosen season's calendar. */
  function importBundlePlan() {
    const sid = Number(importTarget.seasonYear);
    const comp = competitionsFrom(sysState).find((c) => c.id === importTarget.competitionId);
    const available = !!comp && competitionHasStandings(comp);
    const locked = !!sid && seasonLocked(sysState, sid);
    const items = (importPreview && importPreview.items) || [];
    const view = sid ? buildCalendarView(sysState, sid, archive, calendarImports) : [];
    const calendar = {
      ...importCalendarLinks(view, items),
      label: (e) => {
        if (!e.date) return "—";
        const [y, m, d] = e.date.split("-").map(Number);
        const day = e.day ? calendarEntryTitle(e, sid, competitionsFrom(sysState), sysState).replace(/^.* - /, "") : (e.note || "Αγωνιστική");
        return `${day} — ${d}/${m}/${y}`;
      },
    };
    return { standings: { available, locked }, countsInStandings: available && !locked && !!importTarget.countsInStandings, calendar };
  }

  /** «Εισαγωγή όλων»: every tournament with the chosen competition and
   * season, one after the other ("k/N"); the list of imports once at the
   * end. Then, if the bundle carries matching decisions, the matching opens
   * with them loaded — nothing is applied without the admin. */
  async function confirmImport() {
    if (!importPreview || !importsList || importBusy) return;
    if (importPreview.kind === "matchlist") return confirmMatchlistImport();
    const { items, problems, matching } = importPreview;
    if (!importTarget.competitionId || !importTarget.seasonYear) return;
    if (problems.length > 0 || items.length === 0 || items.some((it) => it.problems.length > 0)) return;
    setImportBusy(true);
    try {
      const plan = importBundlePlan();
      if (plan.calendar.duplicates) return;
      const res = await saveImportBundle(items.map((it, i) => ({ ...it, calendarEntryId: plan.calendar.links[i] })), { ...importTarget, countsInStandings: plan.countsInStandings, importsList }, {
        newId: () => `imp-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
        now: () => new Date().toISOString(),
        saveDoc: (id, d) => saveTournamentData(id, d),
        saveList: (l) => saveImportList(l),
        onProgress: (k, n) => setImportProgress(`${k}/${n}`),
      });
      lastImportTargetRef.current = { ...importTarget };
      if (!res.ok) {
        const savedTxt = res.saved.length ? `Αποθηκεύτηκαν (${res.saved.length}): ${res.saved.join(", ")}.` : "Δεν αποθηκεύτηκε κανένα.";
        reportSaveFailure(
          res.failed
            ? `Εισαγωγή — σταμάτησε στο «${res.failed}». ${savedTxt} Ανέβασε ξανά το αρχείο για τα υπόλοιπα.`
            : `Εισαγωγή — τα τουρνουά γράφτηκαν, αλλά η λίστα εισαγωγών δεν αποθηκεύτηκε. ${savedTxt}`
        );
        setImportPreview(null);
        refreshImports();
        return;
      }
      setImportPreview(null);
      showToast(
        (items.length === 1 ? "Το τουρνουά εισήχθη." : `Εισήχθησαν ${items.length} τουρνουά.`) +
        (plan.countsInStandings ? " Μετά την αντιστοίχιση των παικτών η Βαθμολογία της σεζόν ενημερώνεται μόνη της." : "")
      );
      refreshImports();
      if (matching) await buildMatchPlan(matching, res.list);
    } finally {
      setImportBusy(false);
      setImportProgress("");
    }
  }

  /** A match list: competition required, no season. The document, then the
   * list of imports; then the matching, as with a bundle. */
  async function confirmMatchlistImport() {
    const { doc, summary, problems, replaceId, matching } = importPreview;
    if (!importTarget.competitionId || problems.length > 0 || !summary) return;
    setImportBusy(true);
    try {
      const res = await saveMatchlistImport(doc, summary, { competitionId: importTarget.competitionId, importsList, replaceId }, {
        newId: () => `imp-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
        now: () => new Date().toISOString(),
        saveDoc: (id, d) => saveTournamentData(id, d),
        saveList: (l) => saveImportList(l),
      });
      lastImportTargetRef.current = { ...importTarget };
      if (!res.ok) {
        reportSaveFailure(res.docSaved ? "Εισαγωγή λίστας αγώνων — η λίστα γράφτηκε, αλλά η λίστα εισαγωγών δεν αποθηκεύτηκε. Ανέβασε ξανά το αρχείο." : "Εισαγωγή λίστας αγώνων — δεν αποθηκεύτηκε");
        setImportPreview(null);
        refreshImports();
        return;
      }
      setImportPreview(null);
      showToast(`Η λίστα αγώνων εισήχθη (${summary.counted} αγώνες). Μετά την αντιστοίχιση: Recompute της κατάταξης ELO.`);
      refreshImports();
      if (matching) await buildMatchPlan(matching, res.list);
    } finally {
      setImportBusy(false);
    }
  }

  async function openImport(id) {
    try {
      const doc = await fetchTournamentDataStrict(id);
      if (!doc) {
        showToast("Το τουρνουά δεν βρέθηκε.");
        return;
      }
      setImportPreview(null);
      setImportDateDraft(null);
      setImportConfirmDelete(false);
      setSourceLinkDraft(null);
      const b0 = doc.brackets && doc.brackets.length ? doc.brackets[0].id : "main";
      setImportView({ id, doc, tab: "standings", bracket: b0, round: Math.min(...(doc.matches || []).filter((m) => (m.bracket || "main") === b0).map((m) => m.round)) });
    } catch {
      showToast("Το τουρνουά δεν διαβάστηκε — δοκίμασε ξανά.");
    }
  }

  async function saveImportDates() {
    if (!importView || !importDateDraft || !importsList) return;
    const doc = { ...importView.doc, date: importDateDraft.date, dateEnd: importDateDraft.dateEnd, dateAssumed: !!importDateDraft.dateAssumed, seasonYear: Number(importDateDraft.seasonYear) || importSeason({ date: importDateDraft.date }) };
    if (!(await saveTournamentData(importView.id, doc))) {
      reportSaveFailure("Εισαγωγές — οι ημερομηνίες δεν αποθηκεύτηκαν");
      return;
    }
    const list = importsList.map((t) => (t.id === importView.id ? { ...t, date: doc.date, dateEnd: doc.dateEnd, dateAssumed: doc.dateAssumed, seasonYear: doc.seasonYear } : t));
    if (await saveImportList(list)) {
      const before = importView.doc;
      setImportView({ ...importView, doc });
      setImportDateDraft(null);
      showToast("Οι ημερομηνίες αποθηκεύτηκαν.");
      refreshImports();
      if (importCountsInStandings(doc)) await offerStandingsRecompute([importSeason(before), importSeason(doc)], "Η εισαγωγή μετράει στη Βαθμολογία.");
    }
  }

  async function deleteImport() {
    if (!importView || !importsList) return;
    const counted = importCountsInStandings(importView.doc) ? importSeason(importView.doc) : null;
    const list = importsList.filter((t) => t.id !== importView.id);
    if (!(await saveImportList(list))) return;
    await deleteTournamentData(importView.id);
    setImportView(null);
    setImportConfirmDelete(false);
    showToast("Το εισαγόμενο τουρνουά διαγράφηκε.");
      refreshImports();
    if (counted) await offerStandingsRecompute([counted], "Η εισαγωγή μετρούσε στη Βαθμολογία.");
  }

  /** After a change to an import that counts toward the standings (switch,
   * season, deletion): offers the Recompute of the season(s) — as the trash
   * does for our tournaments. */
  async function offerStandingsRecompute(years, why) {
    const ys = [...new Set((years || []).filter(Boolean).map(Number))].sort((a, b) => a - b);
    if (ys.length === 0) return;
    if (!window.confirm(`${why} Recompute της Βαθμολογίας της σεζόν ${ys.map(sn).join(", ")} τώρα; (Η ELO δεν αλλάζει.)`)) return;
    for (const y of ys) await recomputeEloAndSeasonFromScratch(undefined, { scope: { season: y } });
  }

  /** Admin: «Μετράει στη Βαθμολογία της σεζόν» of an imported tournament
   * (2026-10-24.01) — the document and the list of imports, then the offer
   * of a Recompute of its season. Not allowed in a locked season. */
  /** Admin: the calendar day of an imported tournament (2026-10-24.02) —
   * linked, changed or removed after the import; the document and the list
   * of imports. Not in a locked season (its calendar is read-only). */
  async function setImportCalendarEntry(entryId) {
    if (!importView || !importsList) return;
    if (seasonLocked(sysState, importSeason(importView.doc))) {
      showToast("Η σεζόν είναι κλειδωμένη — το Ημερολόγιό της δεν αλλάζει.");
      return;
    }
    let cur;
    try {
      cur = await fetchTournamentDataStrict(importView.id);
    } catch {
      cur = null;
    }
    if (!cur) {
      showToast("Το τουρνουά δεν διαβάστηκε — δοκίμασε ξανά.");
      return;
    }
    const { calendarEntryId: _old, ...rest } = cur;
    const next = entryId ? { ...rest, calendarEntryId: entryId } : rest;
    if (!(await saveTournamentData(importView.id, next))) {
      reportSaveFailure("Εισαγωγές — η σύνδεση με το Ημερολόγιο δεν αποθηκεύτηκε");
      return;
    }
    const list = importsList.map((t) => {
      if (t.id !== importView.id) return t;
      const { calendarEntryId: _e, ...r } = t;
      return entryId ? { ...r, calendarEntryId: entryId } : r;
    });
    if (!(await saveImportList(list))) return;
    setImportView({ ...importView, doc: next });
    refreshImports();
    showToast(entryId ? "Η εισαγωγή συνδέθηκε με την αγωνιστική." : "Η σύνδεση με το Ημερολόγιο αφαιρέθηκε.");
  }

  async function setImportCountsInStandings(on) {
    if (!importView || !importsList) return;
    const sid = importSeason(importView.doc);
    if (seasonLocked(sysState, sid)) {
      showToast("Η σεζόν είναι κλειδωμένη — η επιλογή δεν αλλάζει.");
      return;
    }
    let cur;
    try {
      cur = await fetchTournamentDataStrict(importView.id);
    } catch {
      cur = null;
    }
    if (!cur) {
      showToast("Το τουρνουά δεν διαβάστηκε — δοκίμασε ξανά.");
      return;
    }
    const next = { ...cur, countsInStandings: on };
    if (!(await saveTournamentData(importView.id, next))) {
      reportSaveFailure("Εισαγωγές — η επιλογή «Μετράει στη Βαθμολογία» δεν αποθηκεύτηκε");
      return;
    }
    const list = importsList.map((t) => (t.id === importView.id ? { ...t, countsInStandings: on } : t));
    if (!(await saveImportList(list))) return;
    setImportView({ ...importView, doc: next });
    refreshImports();
    await offerStandingsRecompute([sid], on ? "Η εισαγωγή θα μετράει στη Βαθμολογία." : "Η εισαγωγή δεν θα μετράει στη Βαθμολογία.");
  }

  function importDateLabel(t) {
    if (!t.date) return "χωρίς ημερομηνία";
    const f = (d) => { const [y, m, dd] = d.split("-"); return `${Number(dd)}/${Number(m)}/${y}`; };
    return `${f(t.date)}${t.dateEnd && t.dateEnd !== t.date ? ` – ${f(t.dateEnd)}` : ""}${t.dateAssumed ? " (εκτίμηση)" : ""}`;
  }

  /** Name in an imported tournament: the registry person when matched
   * (linked to their card, except guests), otherwise the source spelling. */
  function renderImportedName(doc, sourceName) {
    const key = doc.personMap ? doc.personMap[sourceName] : null;
    const person = key ? registry.players[key] : null;
    if (!person) return pn(sourceName);
    if (person.guest) return <span>{pn(person.name)}<span className="cal-note"> · {L.guestShort}</span></span>;
    return (
      <button className="history-link" onClick={() => openPlayerDetail(key)} title={L.playerCard}>{pn(formatNameForDisplay(person.name, nameDisplayMode))}</button>
    );
  }

  /* ---- Bracket tree (knock-out imports) ---- */

  /** Draws one bracket of a knock-out import as a tree (2026-12-08.03: the
   * shared components/BracketTree.jsx with the nodes of lib/bracketTree.js —
   * the same picture as before). */
  function renderBracketTree(doc, bracketId) {
    const short = (n) => {
      const key = doc.personMap ? doc.personMap[n] : null;
      const p = key ? registry.players[key] : null;
      return p ? p.name : n;
    };
    const tree = bracketNodesFromImport(doc, bracketId, short);
    if (!tree) return null;
    return (
      <BracketTree
        columns={tree.columns}
        nodes={tree.nodes}
        rows={tree.rows}
        highlight={importView?.highlight || null}
        onHighlight={(key) => setImportView({ ...importView, highlight: key })}
      />
    );
  }

  /** The organiser's original spreadsheet, as it was (read-only). Cells that
   * contain the highlighted player's surname are marked. */
  function renderSourceSheets(doc) {
    const sheets = sourceSheetsOf(doc);
    if (sheets.length === 0) return null;
    const si = Math.min(importView?.sheet || 0, sheets.length - 1);
    const sh = sheets[si];
    const bold = new Set((sh.bold || []).map(([r, c]) => `${r}:${c}`));
    const hl = importView?.highlight || null;
    const hlSur = hl ? stripAccents(sourceSurname(hl)).toUpperCase() : null;
    const colName = (i) => {
      let n = "";
      let x = i + 1;
      while (x > 0) {
        const m = (x - 1) % 26;
        n = String.fromCharCode(65 + m) + n;
        x = Math.floor((x - 1) / 26);
      }
      return n;
    };
    const download = () => {
      try {
        const f = doc.sourceFile;
        const bin = atob(f.base64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        const url = URL.createObjectURL(new Blob([bytes], { type: f.mime || "application/octet-stream" }));
        const a = document.createElement("a");
        a.href = url;
        a.download = f.name || "source.xlsx";
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
      } catch {
        showToast("Η λήψη απέτυχε.");
      }
    };
    return (
      <>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginBottom: 8 }}>
          <div className="tabs" style={{ margin: 0 }}>
            {sheets.map((x, i) => (
              <button key={x.name} className={`tab ${i === si ? "active" : ""}`} onClick={() => setImportView({ ...importView, sheet: i })}>{x.name}</button>
            ))}
          </div>
          {doc.sourceLink && (
            <a className="btn-secondary" href={doc.sourceLink} target="_blank" rel="noreferrer" style={{ textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 6 }}>
              <LinkIcon size={14} /> Άνοιγμα σε νέα καρτέλα
            </a>
          )}
          {doc.sourceFile && (
            <button className="btn-secondary" onClick={download}><Download size={14} /> Λήψη αρχικού αρχείου</button>
          )}
        </div>
        <div className="xs-wrap">
          <table className="xs-table">
            <thead>
              <tr>
                <th className="xs-corner"></th>
                {(sh.widths || sh.rows[0].map(() => 9)).map((w, c) => (
                  <th key={c} style={{ minWidth: Math.max(28, Math.round(w * 7)) }}>{colName(c)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sh.rows.map((row, r) => (
                <tr key={r}>
                  <th>{r + 1}</th>
                  {row.map((v, c) => {
                    const mark = hlSur && v && stripAccents(v).toUpperCase().includes(hlSur);
                    return (
                      <td key={c} className={`${bold.has(`${r}:${c}`) ? "b" : ""} ${mark ? "mark" : ""}`}>{v}</td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </>
    );
  }

  /** Admin: saves the public link of the original file (e.g. Google Drive). */
  async function saveSourceLink() {
    if (!importView || sourceLinkDraft === null) return;
    const link = sourceLinkDraft.trim();
    if (link && !/^https:\/\//i.test(link)) {
      showToast("Ο σύνδεσμος πρέπει να ξεκινά με https://");
      return;
    }
    let cur;
    try {
      cur = await fetchTournamentDataStrict(importView.id);
    } catch {
      cur = null;
    }
    if (!cur) {
      showToast("Το τουρνουά δεν διαβάστηκε — δοκίμασε ξανά.");
      return;
    }
    const next = { ...cur, sourceLink: link };
    if (await saveTournamentData(importView.id, next)) {
      setImportView({ ...importView, doc: next });
      setSourceLinkDraft(null);
      refreshImports();
      showToast(link ? "Ο σύνδεσμος αποθηκεύτηκε." : "Ο σύνδεσμος αφαιρέθηκε.");
    } else {
      reportSaveFailure("Εισαγωγές — ο σύνδεσμος του αρχικού αρχείου δεν αποθηκεύτηκε");
    }
  }

  /** Admin: attaches the organiser's original spreadsheet (a prepared
   * «bgfed-source/1» file) to an imported tournament, keeping everything else. */
  function onSourceFile(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !importView) return;
    const reader = new FileReader();
    reader.onload = async () => {
      let src;
      try {
        src = JSON.parse(String(reader.result));
        if (src.format !== "bgfed-source/1" || !Array.isArray(src.sourceSheets)) throw new Error("format");
      } catch {
        showToast("Το αρχείο δεν είναι αρχείο πηγής (bgfed-source/1).");
        return;
      }
      let cur;
      try {
        cur = await fetchTournamentDataStrict(importView.id);
      } catch {
        cur = null;
      }
      if (!cur) {
        showToast("Το τουρνουά δεν διαβάστηκε — δοκίμασε ξανά.");
        return;
      }
      const { sourceSheets: _old, ...rest } = cur;
      const next = { ...rest, sourceSheetsJson: JSON.stringify(src.sourceSheets), ...(src.sourceFile ? { sourceFile: src.sourceFile } : {}) };
      if (await saveTournamentData(importView.id, next)) {
        setImportView({ ...importView, doc: next });
        refreshImports();
        showToast("Το αρχικό αρχείο προστέθηκε.");
      } else {
        reportSaveFailure("Εισαγωγές — το αρχικό αρχείο δεν αποθηκεύτηκε");
      }
    };
    reader.readAsText(file);
  }

  /** The body of an imported tournament (tabs: standings, rounds, details). */
  function renderImportBody(adminMode) {
    if (!importView) return null;
    const { doc, tab, round } = importView;
    const brackets = doc.brackets && doc.brackets.length ? doc.brackets : [{ id: "main", name: "" }];
    const bracket = importView.bracket || brackets[0].id;
    const inBracket = (doc.matches || []).filter((m) => (m.bracket || "main") === bracket);
    const rounds = [...new Set(inBracket.map((m) => m.round))].sort((a, b) => a - b);
    const roundLabelOf = (r) => (inBracket.find((m) => m.round === r && m.roundLabel) || {}).roundLabel || L.tRoundN(r);
    const roundMatches = inBracket.filter((m) => m.round === round);
    const scoreText = (m) => {
      if (m.method === "bye") return "bye";
      if (m.method === "retirement") return "α.α.";
      if (m.score1 == null || m.score2 == null) return "—";
      return `${m.score1} – ${m.score2}${m.scoreRecorded === false ? "*" : ""}`;
    };
    const hasSeats = !!doc.seats;
    return (
      <>
          <div className="tabs" style={{ marginBottom: 12 }}>
            {[["standings", L.tTabStandings], ["rounds", L.tRounds], ["info", L.tTabDetails]].map(([k, v]) => (
              <button key={k} className={`tab ${tab === k ? "active" : ""}`} onClick={() => setImportView({ ...importView, tab: k })}>{v}</button>
            ))}
          </div>
          {tab === "standings" && (
            <div style={{ overflowX: "auto" }}>
              <table className="cal-table">
                <thead><tr><th>{L.thRank}</th><th>{L.thPlayer}</th>{hasSeats && <th title={L.imSeatTitle}>{L.imSeat}</th>}{adminMode && doc.personMap && <th>Στην πηγή</th>}<th>{L.thWins}</th><th>{L.imLosses}</th><th>{L.thMatches}</th></tr></thead>
                <tbody>
                  {(doc.placements || []).map((p) => {
                    return (
                      <tr key={p.name}>
                        <td>{p.positionLabel || p.position}</td>
                        <td>{renderImportedName(doc, p.name)}</td>
                        {hasSeats && <td className="cal-note">{doc.seats[p.name] || ""}</td>}
                        {adminMode && doc.personMap && <td className="cal-note">{p.name}</td>}
                        <td>{p.wins}</td><td>{p.losses}</td><td>{p.matches}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <p className="cal-note" style={{ marginTop: 6 }}>
                {doc.brackets && doc.brackets.length > 1
                  ? L.imNoteBracket
                  : L.imNoteSwiss}
              </p>
            </div>
          )}
          {tab === "rounds" && (
            <>
              {brackets.length > 1 && importView.view !== "excel" && (
                <div className="tabs" style={{ marginBottom: 8 }}>
                  {brackets.map((b) => (
                    <button
                      key={b.id}
                      className={`tab ${bracket === b.id ? "active" : ""}`}
                      onClick={() => {
                        const rs = [...new Set((doc.matches || []).filter((m) => (m.bracket || "main") === b.id).map((m) => m.round))];
                        setImportView({ ...importView, bracket: b.id, round: Math.min(...rs) });
                      }}
                    >
                      {b.name}
                    </button>
                  ))}
                </div>
              )}
              {(brackets.length > 1 || sourceSheetsOf(doc).length > 0) && (
                <div className="layout-toggle" role="group" aria-label={L.tLayoutLabel} style={{ marginBottom: 10 }}>
                  <button className={importView.view !== "tree" ? "active" : ""} onClick={() => setImportView({ ...importView, view: "list" })}>
                    <List size={14} /> {L.tList}
                  </button>
                  {brackets.length > 1 && (
                    <button className={importView.view === "tree" ? "active" : ""} onClick={() => setImportView({ ...importView, view: "tree" })}>
                      <LayoutGrid size={14} /> {L.imTree}
                    </button>
                  )}
                  {sourceSheetsOf(doc).length > 0 && (
                    <button className={importView.view === "excel" ? "active" : ""} onClick={() => setImportView({ ...importView, view: "excel" })}>
                      <FileSpreadsheet size={14} /> Excel
                    </button>
                  )}
                </div>
              )}
              {importView.view === "excel" && sourceSheetsOf(doc).length > 0 ? (
                <>
                  <p className="cal-note" style={{ margin: "0 0 8px 0" }}>
                    {L.imExcelNote} {importView.highlight ? L.imExcelMarked(sourceSurname(importView.highlight)) : L.imExcelPick}
                  </p>
                  {renderSourceSheets(doc)}
                </>
              ) : importView.view === "tree" && brackets.length > 1 ? (
                <>
                  <p className="cal-note" style={{ margin: "0 0 8px 0" }}>
                    {L.imTreeNote1} <strong>Ο1, Κ6…</strong> {L.imTreeSlot} · <strong>↓85</strong> {L.imTreeLoser} · <strong>Ν123</strong> {L.imTreeWinner}
                  </p>
                  {renderBracketTree(doc, bracket)}
                </>
              ) : (
              <>
              <div className="round-pills" style={{ marginBottom: 10 }}>
                {rounds.map((r) => (
                  <button key={r} className={`round-pill ${round === r ? "active" : ""}`} onClick={() => setImportView({ ...importView, round: r })}>{roundLabelOf(r)}</button>
                ))}
              </div>
              <div style={{ overflowX: "auto" }}>
              <table className="cal-table">
                <tbody>
                  {roundMatches.map((m) => (
                    <tr key={m.match}>
                      <td className="cal-note">{m.match}</td>
                      <td style={{ fontWeight: m.winner === m.p1 ? 700 : 400 }}>{renderImportedName(doc, m.p1)}</td>
                      <td style={{ whiteSpace: "nowrap", textAlign: "center" }}>{scoreText(m)}</td>
                      <td style={{ fontWeight: m.winner === m.p2 ? 700 : 400 }}>{m.p2 ? renderImportedName(doc, m.p2) : ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
              </>
              )}
              {inBracket.some((m) => m.scoreRecorded === false && m.method !== "retirement") && (
                <p className="cal-note" style={{ marginTop: 6 }}>{L.imNoScore}</p>
              )}
            </>
          )}
          {tab === "info" && (
            <>
              <dl className="details-list">
                <dt>{L.imDates}</dt><dd>{importDateLabel(doc)}{doc.venue ? ` · ${doc.venue}` : ""}</dd>
                <dt>{L.stSeason}</dt><dd>{importSeason(doc) ? sn(importSeason(doc)) : "—"}</dd>
                <dt>{L.stCompetition}</dt><dd>{competitionName(competitionsFrom(sysState), importCompetitionId(doc))}</dd>
                {importCountsInStandings(doc) && (<><dt>{L.navSeason}</dt><dd>{L.imCounts}{doc.personMap ? "" : L.imAfterMatch}</dd></>)}
                {doc.calendarEntryId && (() => {
                  const e = buildCalendarView(sysState, importSeason(doc), archive, calendarImports).find((x) => x.id === doc.calendarEntryId);
                  return (<><dt>{L.navCalendar}</dt><dd>{e ? `${calendarEntryTitle(e, importSeason(doc), competitionsFrom(sysState), sysState)} · ${formatYMD(e.date)}` : L.imCalGone}</dd></>);
                })()}
                <dt>{L.imOrganiser}</dt><dd>{doc.organiser || "—"}</dd>
                <dt>{L.imSystem}</dt><dd>{doc.system || "—"}</dd>
                <dt>{L.imMatchLength}</dt><dd>{doc.matchLength ? L.imPoints(doc.matchLength) : "—"}</dd>
                <dt>{L.imPlayersMatches}</dt><dd>{(doc.players || []).length} / {(doc.matches || []).filter((m) => m.method !== "bye").length}</dd>
                <dt>{L.imSource}</dt><dd>{doc.sourceUrl ? <a href={doc.sourceUrl} target="_blank" rel="noreferrer">{doc.sourceName || doc.sourceUrl}</a> : doc.sourceName || "—"}</dd>
                {doc.sourceLink && (<><dt>{L.imOriginal}</dt><dd><a href={doc.sourceLink} target="_blank" rel="noreferrer">{L.imOpenNewTab}</a></dd></>)}
                <dt>{L.imImported}</dt><dd>{doc.importedAt ? new Date(doc.importedAt).toLocaleDateString(dloc) : "—"}</dd>
              </dl>
              {adminMode && competitionHasStandings(competitionById(importCompetitionId(doc))) && (
                <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 14, marginTop: 12 }}>
                  <input type="checkbox" checked={doc.countsInStandings === true} disabled={seasonLocked(sysState, importSeason(doc))} onChange={(e) => setImportCountsInStandings(e.target.checked)} />
                  Μετράει στη Βαθμολογία της σεζόν{seasonLocked(sysState, importSeason(doc)) ? " (κλειδωμένη σεζόν)" : ""}
                </label>
              )}
              {adminMode && importSeason(doc) && (() => {
                const sid = importSeason(doc);
                const options = importCalendarOptions(buildCalendarView(sysState, sid, archive, calendarImports), importView.id);
                if (options.length === 0 && !doc.calendarEntryId) return null;
                const locked = seasonLocked(sysState, sid);
                return (
                  <div style={{ marginTop: 12 }}>
                    <label>Αγωνιστική Ημερολογίου</label>
                    <select
                      value={doc.calendarEntryId || ""}
                      disabled={locked}
                      onChange={(e) => setImportCalendarEntry(e.target.value)}
                      style={{ fontSize: 14, padding: "6px 8px", border: "1px solid var(--border)", borderRadius: 6, maxWidth: 360 }}
                    >
                      <option value="">— χωρίς σύνδεση —</option>
                      {options.map((e) => (
                        <option key={e.id} value={e.id}>{calendarEntryTitle(e, sid, competitionsFrom(sysState), sysState)} · {formatYMD(e.date)}</option>
                      ))}
                    </select>
                    <div className="cal-note">
                      {locked ? "Κλειδωμένη σεζόν: η σύνδεση δεν αλλάζει." : "Οι αγωνιστικές με τουρνουά της εφαρμογής δεν εμφανίζονται· για να συνδεθεί μια τέτοια, μετακίνησε πρώτα το τουρνουά της στον κάδο."}
                    </div>
                  </div>
                );
              })()}
              {adminMode && (importDateDraft ? (
                <div className="row" style={{ marginTop: 12, alignItems: "flex-end" }}>
                  <div style={{ width: 160 }}><label>Από</label><input type="date" value={importDateDraft.date} onChange={(e) => setImportDateDraft({ ...importDateDraft, date: e.target.value })} /></div>
                  <div style={{ width: 160 }}><label>Έως</label><input type="date" value={importDateDraft.dateEnd} onChange={(e) => setImportDateDraft({ ...importDateDraft, dateEnd: e.target.value })} /></div>
                  <label style={{ display: "flex", gap: 6, alignItems: "center", paddingBottom: 10 }}>
                    <input type="checkbox" checked={!!importDateDraft.dateAssumed} onChange={(e) => setImportDateDraft({ ...importDateDraft, dateAssumed: e.target.checked })} /> εκτίμηση
                  </label>
                  <div style={{ width: 100 }}><label>Σεζόν</label><input type="number" value={importDateDraft.seasonYear} onChange={(e) => setImportDateDraft({ ...importDateDraft, seasonYear: e.target.value })} /></div>
                  <button className="btn-secondary" onClick={() => setImportDateDraft(null)}>Άκυρο</button>
                  <button className="btn-primary" onClick={saveImportDates} disabled={!importDateDraft.date}>Αποθήκευση</button>
                </div>
              ) : (
                <button className="btn-secondary" style={{ marginTop: 12 }} onClick={() => setImportDateDraft({ date: doc.date || "", dateEnd: doc.dateEnd || "", dateAssumed: !!doc.dateAssumed, seasonYear: importSeason(doc) || "" })}>
                  <Pencil size={14} /> Αλλαγή ημερομηνιών και σεζόν
                </button>
              ))}
              {adminMode && (
                <div className="row" style={{ marginTop: 12, alignItems: "flex-end" }}>
                  <div className="field">
                    <label>Σύνδεσμος αρχικού αρχείου (π.χ. Google Drive)</label>
                    <input type="text" value={sourceLinkDraft ?? (doc.sourceLink || "")} onChange={(e) => setSourceLinkDraft(e.target.value)} placeholder="https://drive.google.com/…" />
                  </div>
                  <button className="btn-secondary" onClick={saveSourceLink} disabled={sourceLinkDraft === null || sourceLinkDraft.trim() === (doc.sourceLink || "")}>
                    <Save size={14} /> Αποθήκευση
                  </button>
                </div>
              )}
              {adminMode && (
                <div style={{ marginTop: 12 }}>
                  <button className="btn-secondary" onClick={() => sourceFileRef.current?.click()}>
                    <FileSpreadsheet size={14} /> {sourceSheetsOf(doc).length ? "Αντικατάσταση αρχικού αρχείου" : "Προσθήκη αρχικού αρχείου (.json)"}
                  </button>
                  <input type="file" accept="application/json,.json" ref={sourceFileRef} onChange={onSourceFile} style={{ display: "none" }} />
                </div>
              )}
              {adminMode && <div style={{ marginTop: 16, borderTop: "1px solid var(--border)", paddingTop: 12 }}>
                {!importConfirmDelete ? (
                  <button className="btn-ghost" onClick={() => setImportConfirmDelete(true)}><Trash2 size={14} /> Διαγραφή εισαγωγής</button>
                ) : (
                  <span style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", fontSize: 14 }}>
                    Οριστική διαγραφή του «{doc.name}»; {importCountsInStandings(doc) ? "(Μετράει στη Βαθμολογία: μετά θα προταθεί Recompute της σεζόν.)" : "(Δεν επηρεάζει τίποτα άλλο.)"}
                    <button className="btn-ghost" onClick={() => setImportConfirmDelete(false)}>Άκυρο</button>
                    <button className="btn-secondary" onClick={deleteImport}>Ναι, διαγραφή</button>
                  </span>
                )}
              </div>}
            </>
          )}
      </>
    );
  }

  function renderImportsTab() {
    if (importView && isMatchlist(importView.doc)) {
      const { doc } = importView;
      const counted = (doc.matches || []).filter((m) => m.method === "normal").length;
      return (
        <div className="card control-section">
          <button className="btn-ghost" onClick={() => setImportView(null)} style={{ marginBottom: 8 }}>
            <ArrowLeft size={14} /> Πίσω στις εισαγωγές
          </button>
          <h2 className="control-h">{doc.name} <span className="status-chip imported" style={{ marginLeft: 6 }}>Λίστα αγώνων</span></h2>
          <p className="control-sub">
            {importDateLabel({ date: doc.dateFrom, dateEnd: doc.dateTo })} · {competitionName(competitionsFrom(sysState), importCompetitionId(doc))} · {[doc.organiser, doc.sourceName].filter(Boolean).join(" · ") || "εξωτερική πηγή"}
          </p>
          <p style={{ fontSize: 13, margin: "0 0 6px 0" }}>
            {(doc.players || []).length} παίκτες · {counted} αγώνες μετράνε · {(doc.matches || []).length - counted} χωρίς αγώνα · {doc.personMap ? "αντιστοιχισμένη" : "χωρίς αντιστοίχιση παικτών (δεν μετράει ακόμα)"} · εισαγωγή {doc.importedAt ? formatDate(doc.importedAt) : "—"}
          </p>
          <p className="cal-note" style={{ margin: 0 }}>Μετράει μόνο στην ELO (κατατάξεις που περιέχουν τη διοργάνωση, μετά από Recompute) και στα στατιστικά των παικτών· όχι σε Βαθμολογία, λίστα τουρνουά ή τίτλους.</p>
          <MatchlistTable matches={doc.matches} nameOf={(n) => renderImportedName(doc, n)} />
          <div style={{ marginTop: 16, borderTop: "1px solid var(--border)", paddingTop: 12 }}>
            {!importConfirmDelete ? (
              <button className="btn-ghost" onClick={() => setImportConfirmDelete(true)}><Trash2 size={14} /> Διαγραφή εισαγωγής</button>
            ) : (
              <span style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", fontSize: 14 }}>
                Οριστική διαγραφή του «{doc.name}»; (Μετά: Recompute της κατάταξης ELO.)
                <button className="btn-ghost" onClick={() => setImportConfirmDelete(false)}>Άκυρο</button>
                <button className="btn-secondary" onClick={deleteImport}>Ναι, διαγραφή</button>
              </span>
            )}
          </div>
        </div>
      );
    }
    if (importView) {
      const { doc } = importView;
      return (
        <div className="card control-section">
          <button className="btn-ghost" onClick={() => setImportView(null)} style={{ marginBottom: 8 }}>
            <ArrowLeft size={14} /> Πίσω στις εισαγωγές
          </button>
          <h2 className="control-h">{doc.name}</h2>
          <p className="control-sub">
            {importDateLabel(doc)} · {competitionName(competitionsFrom(sysState), importCompetitionId(doc))} · Εισαγόμενο από {doc.sourceName || "εξωτερική πηγή"}
          </p>
          {renderImportBody(true)}
        </div>
      );
    }

    return (
      <div className="card control-section">
        <h2 className="control-h">Εισαγωγές (δοκιμαστικά)</h2>
        <p className="control-sub">
          Τουρνουά που έγιναν εκτός εφαρμογής (π.χ. DrawBoss) και λίστες αγώνων άλλων συλλόγων. Δεν μπαίνουν στον κατάλογο τουρνουά και δεν μετράνε σε Βαθμολογία, εκτός αν επιλεγεί «Μετράει στη Βαθμολογία της σεζόν» στην εισαγωγή· μετράνε στις κατατάξεις ELO που περιέχουν τη διοργάνωσή τους (μετά από Recompute) και στα στατιστικά των παικτών. Αρχεία: τουρνουά ή πακέτο τουρνουά (bgfed-import/1, bgfed-import-bundle/1) ή λίστα αγώνων (bgfed-matchlist/1).
        </p>
        {importsList === null ? (
          <button className="btn-secondary" onClick={loadImportsList}>Φόρτωση</button>
        ) : importsList.length === 0 ? (
          <p style={{ fontSize: 14 }}>Δεν υπάρχουν εισαγόμενα τουρνουά.</p>
        ) : (
          <table className="cal-table">
            <thead><tr><th>Τουρνουά</th><th>Διοργάνωση · Σεζόν</th><th>Ημερομηνίες</th><th>Παίκτες</th><th>Αγώνες</th><th>Νικητής</th></tr></thead>
            <tbody>
              {[...importsList].sort((a, b) => (b.date || "").localeCompare(a.date || "")).map((t) => (
                <tr key={t.id}>
                  <td>
                    <button className="history-link" onClick={() => openImport(t.id)}>{t.name}</button>
                    {t.kind === "matchlist" && <span className="status-chip imported" style={{ marginLeft: 6 }}>Λίστα αγώνων</span>}
                    {importCountsInStandings(t) && <span className="status-chip imported" style={{ marginLeft: 6 }} title="Μετράει στη Βαθμολογία της σεζόν">Βαθμολογία</span>}
                  </td>
                  <td>{competitionName(competitionsFrom(sysState), importCompetitionId(t))} · {importSeason(t) ? sn(importSeason(t)) : "—"}</td>
                  <td>{importDateLabel(t)}</td>
                  <td>{t.players}</td>
                  <td>{t.matches}{t.walkovers ? <span className="cal-note"> + {t.walkovers} χωρίς αγώνα</span> : null}</td>
                  <td>{t.winner}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {importsList !== null && !importPreview && (
          <button className="btn-secondary" style={{ marginTop: 12 }} onClick={() => importFileRef.current?.click()}>
            <Upload size={15} /> Εισαγωγή αρχείου (.json)
          </button>
        )}
        <input type="file" accept="application/json,.json" ref={importFileRef} onChange={onImportFile} style={{ display: "none" }} />
        {importsList && importsList.length > 0 && !importPreview && renderOrphanCard()}
        {importsList && importsList.length > 0 && !importPreview && renderMatchingCard()}
        {importPreview && importPreview.kind === "matchlist" && (
          <MatchlistPreview
            preview={importPreview}
            competitions={competitionsFrom(sysState).filter((c) => canEditCompetition(c.id))}
            target={importTarget}
            onTarget={setImportTarget}
            busy={importBusy}
            onCancel={() => setImportPreview(null)}
            onConfirm={confirmImport}
          />
        )}
        {importPreview && importPreview.kind !== "matchlist" && (
          <ImportBundlePreview
            preview={importPreview}
            competitions={competitionsFrom(sysState).filter((c) => canEditCompetition(c.id))}
            seasonsOf={(cid) => seasonsOfCompetition(sysState, cid, controlSeasons)}
            target={importTarget}
            onTarget={(t) => {
              // another season: the calendar links start again from the suggestions
              if (String(t.seasonYear) !== String(importTarget.seasonYear)) {
                setImportPreview((pv) => (pv ? { ...pv, items: pv.items.map(({ calendarChoice: _c, ...it }) => it) } : pv));
              }
              setImportTarget(t);
            }}
            standings={importBundlePlan().standings}
            calendar={importBundlePlan().calendar}
            onItemCalendar={(i, v) => setImportPreview((pv) => ({ ...pv, items: pv.items.map((it, j) => (j === i ? { ...it, calendarChoice: v } : it)) }))}
            busy={importBusy}
            progress={importProgress}
            onCancel={() => setImportPreview(null)}
            onConfirm={confirmImport}
            dateLabel={importDateLabel}
          />
        )}
      </div>
    );
  }

  /* ---- Build 4C: national ELO ---- */

  /** The national ELO, computed from the imported tournaments of national
   * competitions (owner club marked as organiser, e.g. «Πανελλήνιες
   * Διοργανώσεις»). Everyone starts at 1500; guests play every match at a
   * fixed 1500 and keep no rating of their own; walkovers do not count.
   * Same formula as the federation ELO. Recomputed whenever the imports or
   * the registry change — no stored copy to drift. */
  /* ---- Build 4B: imported tournaments in public view ---- */

  /** Loads the imported tournaments for everyone (read-only use). */
  async function refreshImports() {
    const d = await fetchTournamentData(SYS_IMPORTS_ID);
    const list = d && Array.isArray(d.list) ? d.list : [];
    const docs = {};
    for (const t of list) {
      const doc = await fetchTournamentData(t.id);
      if (doc) docs[t.id] = doc;
    }
    setImportDocs(docs);
    if (isAdmin) setImportsList(list);
  }

  /** Imported tournaments as rows of the tournaments list. */
  function importedCatalogue() {
    // Match lists are not tournaments: never in the tournaments list.
    return Object.entries(importDocs).filter(([, doc]) => !isMatchlist(doc)).map(([id, doc]) => {
      const date = importDateIso(doc.date) || doc.importedAt;
      return {
        id, name: doc.name, date, status: "Completed", isOfficial: true, imported: true,
        competitionId: importCompetitionId(doc), seasonYear: importSeason(doc),
      };
    });
  }

  function openImportPublic(id, back) {
    const doc = importDocs[id];
    if (!doc || isMatchlist(doc)) return;
    setImportReturn(back || { kind: "archive" });
    const b0 = doc.brackets && doc.brackets.length ? doc.brackets[0].id : "main";
    setImportView({ id, doc, tab: "standings", bracket: b0, round: Math.min(...(doc.matches || []).filter((m) => (m.bracket || "main") === b0).map((m) => m.round)) });
    setPhase("imported");
  }

  /** A calendar day's tournament: an imported one opens in the public
   * import view, an app tournament as before. */
  function openCalendarTournament(t, back) {
    if (!t) return;
    if (t.imported) openImportPublic(t.id, back || { kind: "archive" });
    else openArchived(t.id);
  }

  function backFromImport() {
    const r = importReturn;
    setImportView(null);
    if (r && (r.kind === "season" || r.kind === "calendar")) {
      setPhase(r.kind);
    } else if (r && r.kind === "player" && registry.players[r.key]) {
      setExpandedRegistryPlayer(r.key);
      setPlayerDetailTab("stats");
      setPhase("playerDetail");
    } else {
      setPhase("archive");
    }
  }

  /** Matches of the imported tournaments in the chosen period/competition,
   * as { date, tournamentName, p1Key, p2Key, winnerKey, method }. */
  function importedMatches(scope, competition) {
    const out = [];
    Object.values(importDocs).forEach((doc) => {
      if (!doc.personMap) return;
      if (competition !== "all" && importCompetitionId(doc) !== competition) return;
      // Match lists: every counted match at its own date (walkovers never).
      if (isMatchlist(doc)) {
        countedMatchlistMatches(doc).forEach((m) => {
          if (!tournamentInScope({ date: m.iso }, scope)) return;
          out.push({ date: m.iso, tournamentName: doc.name, p1Key: doc.personMap[m.p1], p2Key: doc.personMap[m.p2], winnerKey: doc.personMap[m.winner], method: "normal" });
        });
        return;
      }
      const date = importDateIso(doc.date) || doc.importedAt;
      const t = { date, seasonYear: importSeason(doc) };
      if (!tournamentInScope(t, scope)) return;
      (doc.matches || []).forEach((m) => {
        if (m.method === "bye" || !m.p2) return;
        out.push({ date, tournamentName: doc.name, p1Key: doc.personMap[m.p1], p2Key: doc.personMap[m.p2], winnerKey: doc.personMap[m.winner], method: m.method });
      });
    });
    return out;
  }
  // #endregion Εισαγωγές & Πανελλήνια ELO

  /* ---- Build 4A: matching imported names to persons ---- */

  // #region Εισαγωγές: αντιστοίχιση παικτών
  /** Builds the matching table for every imported tournament not matched yet.
   * `decisions` (optional) is a prepared file: rows of { names, action,
   * person | name, club, guest }. Changes nothing. */
  async function buildMatchPlan(decisions, listOverride) {
    setMatchBusy(true);
    try {
      const list = listOverride || importsList || [];
      const imports = [];
      for (const t of list) {
        let d;
        try {
          d = await fetchTournamentDataStrict(t.id);
        } catch {
          showToast("Κάποιο εισαγόμενο τουρνουά δεν διαβάστηκε — δοκίμασε ξανά.");
          return;
        }
        if (d && !d.personMap) imports.push({ id: t.id, name: d.name, doc: d });
      }
      if (imports.length === 0) {
        showToast("Όλα τα εισαγόμενα τουρνουά έχουν ήδη αντιστοιχιστεί.");
        return;
      }
      // every source name with where it appears
      const occ = {};
      imports.forEach((imp) => {
        const pos = Object.fromEntries((imp.doc.placements || []).map((p) => [p.name, p.position]));
        (imp.doc.players || []).forEach((n) => {
          occ[n] = occ[n] || [];
          occ[n].push({ importId: imp.id, importName: imp.name, position: pos[n] });
        });
      });
      const persons = Object.entries(registry.players);
      const byName = (nm) => persons.find(([, p]) => p.name.trim().toLowerCase() === String(nm || "").trim().toLowerCase());
      const clubByName = (nm) => {
        if (!nm) return null;
        const k = normClubKey(nm);
        return clubsFrom(sysState).find((c) => !c.organiserOnly && (normClubKey(c.name) === k || (c.aliases || []).some((a) => normClubKey(a) === k))) || null;
      };
      const rows = [];
      const taken = new Set();
      // 1. groups from the prepared decisions
      (decisions?.rows || []).forEach((r) => {
        const names = (r.names || []).filter((n) => occ[n] && !taken.has(n));
        if (names.length === 0) return;
        names.forEach((n) => taken.add(n));
        let choice = null;
        let note = "";
        if (r.action === "existing") {
          const hit = byName(r.person);
          if (hit) choice = { type: "existing", key: hit[0], ...(r.rename ? { rename: r.rename } : {}) };
          else note = `Το πρόσωπο «${r.person}» δεν βρέθηκε στο μητρώο — διάλεξε.`;
        } else if (r.action === "new") {
          const club = clubByName(r.club);
          choice = { type: "new", name: r.name || titleCaseName(names[0]), clubId: club ? club.id : null, guest: !!r.guest };
          if (r.club && !club && !r.guest) note = `Ο σύλλογος «${r.club}» δεν υπάρχει στη λίστα.`;
        }
        rows.push({ names, level: "Από το αρχείο αποφάσεων", choice, note });
      });
      // 2. the rest, grouped by skeleton across imports
      Object.keys(occ).filter((n) => !taken.has(n)).forEach((n) => {
        const sk = nameSkeletons(sourceSurname(n));
        const g = rows.find((r) => r.auto && r.names.every((m) => !occ[m].some((o) => occ[n].some((p) => p.importId === o.importId))) && [...nameSkeletons(sourceSurname(r.names[0]))].some((x) => sk.has(x)));
        if (g) g.names.push(n);
        else rows.push({ names: [n], auto: true });
        taken.add(n);
      });
      rows.filter((r) => r.auto).forEach((r) => {
        const known = persons.filter(([, p]) => (p.extNames || []).some((x) => r.names.includes(x)));
        if (known.length === 1) {
          r.level = "Γνωστή γραφή";
          r.choice = { type: "existing", key: known[0][0] };
          return;
        }
        const sks = new Set(r.names.flatMap((n) => [...nameSkeletons(sourceSurname(n))]));
        const exact = persons.filter(([, p]) => [...nameSkeletons(sourceSurname(p.name))].some((x) => sks.has(x)));
        if (exact.length === 1) {
          r.level = "Βέβαιο";
          r.choice = { type: "existing", key: exact[0][0] };
        } else if (exact.length > 1) {
          r.level = "Αμφίσημο";
          r.candidates = exact.map(([k]) => k);
        } else {
          const close = persons.filter(([, p]) => skeletonsMinDistance(sks, nameSkeletons(sourceSurname(p.name))) <= 1 && sourceSurname(r.names[0]).length >= 5);
          if (close.length) {
            r.level = "Πιθανό";
            r.candidates = close.map(([k]) => k);
          } else {
            r.level = "Νέο πρόσωπο";
            r.choice = { type: "new", name: titleCaseName(r.names[0]), clubId: null, guest: false };
          }
        }
      });
      rows.forEach((r) => { r.occ = r.names.flatMap((n) => occ[n].map((o) => ({ ...o, name: n }))); });
      const order = { "Αμφίσημο": 0, "Πιθανό": 1, "Από το αρχείο αποφάσεων": 2, "Γνωστή γραφή": 3, "Βέβαιο": 4, "Νέο πρόσωπο": 5 };
      rows.sort((a, b) => (order[a.level] ?? 9) - (order[b.level] ?? 9) || a.names[0].localeCompare(b.names[0]));
      setMatchPlan({ rows, imports: imports.map((i) => ({ id: i.id, name: i.name })) });
    } finally {
      setMatchBusy(false);
    }
  }

  function onMatchFile(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const doc = JSON.parse(String(reader.result));
        if (doc.format !== "bgfed-matching/1") throw new Error("format");
        buildMatchPlan(doc);
      } catch {
        showToast("Το αρχείο αποφάσεων δεν διαβάζεται (bgfed-matching/1).");
      }
    };
    reader.readAsText(file);
  }

  function setMatchChoice(i, choice) {
    setMatchPlan((mp) => ({ ...mp, rows: mp.rows.map((r, j) => (j === i ? { ...r, choice } : r)) }));
  }

  /** Problems that block applying the plan. */
  function matchPlanProblems(mp) {
    const out = [];
    mp.rows.forEach((r) => {
      if (!r.choice) out.push(`«${r.names.join(" / ")}»: δεν έχει γίνει επιλογή.`);
      else if (r.choice.type === "new" && !String(r.choice.name || "").trim()) out.push(`«${r.names.join(" / ")}»: το νέο πρόσωπο χρειάζεται όνομα.`);
    });
    // the same person twice in one tournament is impossible
    const seen = {};
    mp.rows.forEach((r) => {
      if (r.choice?.type !== "existing") return;
      r.occ.forEach((o) => {
        const k = `${o.importId}|${r.choice.key}`;
        if (seen[k] && seen[k] !== r) out.push(`${registry.players[r.choice.key]?.name}: αντιστοιχίζεται σε δύο διαφορετικά ονόματα του «${o.importName}».`);
        seen[k] = r;
      });
    });
    // a new person's name must not belong to someone else already
    const spellings = new Map();
    Object.entries(registry.players).forEach(([k, p]) => personSpellings(p).forEach((sp) => spellings.set(sp, k)));
    const newNames = new Set();
    mp.rows.forEach((r) => {
      if (r.choice?.type !== "new") return;
      const b = baseName(r.choice.name || "");
      if (mp.rows.some((o) => o.choice?.type === "existing" && o.choice.rename && baseName(o.choice.rename) === b)) out.push(`Το όνομα «${r.choice.name}» δίνεται και ως νέο όνομα σε υπάρχον πρόσωπο.`);
      if (spellings.has(b)) out.push(`Το όνομα «${r.choice.name}» υπάρχει ήδη στο μητρώο (${registry.players[spellings.get(b)]?.name}) — διάλεξε «Ίδιο με» ή άλλαξε το όνομα.`);
      if (newNames.has(b)) out.push(`Δύο νέα πρόσωπα με το ίδιο όνομα «${r.choice.name}».`);
      newNames.add(b);
    });
    return [...new Set(out)];
  }

  async function applyMatchPlan() {
    if (!matchPlan || matchBusy) return;
    const problems = matchPlanProblems(matchPlan);
    if (problems.length) {
      showToast("Υπάρχουν εκκρεμότητες στην αντιστοίχιση.");
      return;
    }
    const last = sysState.lastExportAt ? new Date(sysState.lastExportAt).getTime() : 0;
    if (Date.now() - last > 24 * 3600 * 1000) {
      showToast("Κάνε πρώτα Export All Data (των τελευταίων 24 ωρών).");
      return;
    }
    setMatchBusy(true);
    try {
      const players = { ...registry.players };
      let topNo = nextRegNo(registry) - 1;
      const created = [];
      const renamed = {}; // key -> previous name
      const linked = {}; // key -> names added to extNames
      const keyOfName = {};
      matchPlan.rows.forEach((r) => {
        let key;
        if (r.choice.type === "existing") {
          key = r.choice.key;
          const p = players[key];
          players[key] = { ...p, extNames: [...new Set([...(p.extNames || []), ...r.names])] };
          if (r.choice.rename && r.choice.rename.trim() && r.choice.rename.trim() !== p.name) {
            // enrich the name (e.g. a first name learned from this tournament); the old spelling stays as an alias
            const nn = r.choice.rename.trim();
            players[key] = { ...players[key], name: nn, aliases: [...new Set([...personSpellings(p), baseName(nn)])] };
            renamed[key] = p.name;
          }
          linked[key] = [...new Set([...(linked[key] || []), ...r.names])];
        } else {
          key = registry.identityVersion === 2 ? newPersonId(players) : normalizeName(r.choice.name);
          const name = r.choice.name.trim();
          const club = r.choice.clubId ? clubsFrom(sysState).find((c) => c.id === r.choice.clubId) : null;
          players[key] = {
            name,
            ...(registry.identityVersion === 2 ? { aliases: [baseName(name)] } : {}),
            club: club ? club.name : "",
            clubId: club ? club.id : null,
            email: "", phone: "", membership: [], needsInfo: false, hasDiscount: false, discountAmount: 32,
            guest: !!r.choice.guest,
            ...(registry.regNoVersion === 1 && !r.choice.guest ? { regNo: ++topNo } : {}),
            extNames: [...r.names],
            createdByImport: true,
          };
          created.push(key);
        }
        r.names.forEach((n) => { keyOfName[n] = key; });
      });
      const nextRegistry = { ...registry, players, ...(registry.regNoVersion === 1 ? { regNoMax: Math.max(registry.regNoMax || 0, topNo) } : {}) };
      if (!(await saveRegistryChecked(nextRegistry))) return;
      setPersonLookup(nextRegistry);
      setRegistry(nextRegistry);
      const standingsSeasons = new Set(); // seasons whose standings include one of these imports
      for (const imp of matchPlan.imports) {
        let d;
        try {
          d = await fetchTournamentDataStrict(imp.id);
        } catch {
          d = null;
        }
        if (!d) {
          reportSaveFailure(`Αντιστοίχιση — το «${imp.name}» δεν διαβάστηκε· τα πρόσωπα δημιουργήθηκαν, ξανάνοιξε την αντιστοίχιση για να συνδεθεί`);
          return;
        }
        const personMap = Object.fromEntries((d.players || []).map((n) => [n, keyOfName[n]]).filter(([, k]) => k));
        if (!(await saveTournamentData(imp.id, { ...d, personMap }))) {
          reportSaveFailure(`Αντιστοίχιση — το «${imp.name}» δεν αποθηκεύτηκε`);
          return;
        }
        if (importCountsInStandings(d) && importSeason(d)) standingsSeasons.add(importSeason(d));
      }
      const record = { at: new Date().toISOString(), created, linked, renamed, imports: matchPlan.imports.map((i) => i.id) };
      const patch = { importMatching: [...(sysState.importMatching || []), record] };
      if (await saveSysState(patch)) setSysState((st) => ({ ...st, ...patch }));
      else reportSaveFailure("Αντιστοίχιση — ολοκληρώθηκε, αλλά δεν καταγράφηκε (η αναίρεση δεν θα είναι διαθέσιμη)");
      setMatchPlan(null);
      showToast(`Αντιστοίχιση: ${created.length} νέα πρόσωπα, ${Object.keys(linked).length} υπάρχοντα.`);
      refreshImports();
      // 2026-10-24.01: imports that count toward the standings — the
      // season's standings are rebuilt now, without a manual step.
      for (const y of [...standingsSeasons].sort((a, b) => a - b)) await recomputeEloAndSeasonFromScratch(undefined, { scope: { season: y } });
    } finally {
      setMatchBusy(false);
    }
  }

  /** Undo of the last matching: removes the persons it created (unless they
   * have played in one of our tournaments since) and unlinks the imports. */
  async function undoLastMatching() {
    const all = sysState.importMatching || [];
    const rec = all[all.length - 1];
    if (!rec || matchBusy) return;
    setMatchBusy(true);
    try {
      const players = { ...registry.players };
      const kept = [];
      rec.created.forEach((k) => {
        if (eloData.players?.[k]) kept.push(players[k]?.name || k);
        else delete players[k];
      });
      Object.entries(rec.linked || {}).forEach(([k, names]) => {
        if (players[k]) players[k] = { ...players[k], extNames: (players[k].extNames || []).filter((n) => !names.includes(n)) };
      });
      Object.entries(rec.renamed || {}).forEach(([k, oldName]) => {
        if (players[k]) players[k] = { ...players[k], name: oldName };
      });
      const nextRegistry = { ...registry, players };
      if (!(await saveRegistryChecked(nextRegistry))) return;
      setPersonLookup(nextRegistry);
      setRegistry(nextRegistry);
      const standingsSeasons = new Set();
      for (const id of rec.imports) {
        let d;
        try {
          d = await fetchTournamentDataStrict(id);
        } catch {
          d = null;
          reportSaveFailure(`Εισαγωγή «${id}» — δεν διαβάστηκε· η αντιστοίχισή της δεν αναιρέθηκε`); // Σ1
        }
        if (d && d.personMap) {
          const { personMap: _drop, ...rest } = d;
          if (!(await saveTournamentData(id, rest))) reportSaveFailure(`Εισαγωγή «${d.name || id}» — καθάρισμα αντιστοίχισης`);
          else if (importCountsInStandings(d) && importSeason(d)) standingsSeasons.add(importSeason(d));
        }
      }
      const patch = { importMatching: all.slice(0, -1) };
      if (await saveSysState(patch)) setSysState((st) => ({ ...st, ...patch }));
      else reportSaveFailure("Ρυθμίσεις — το ιστορικό αντιστοιχίσεων δεν ενημερώθηκε"); // Σ1
      showToast(kept.length ? `Αναιρέθηκε. Κρατήθηκαν (έχουν παίξει από τότε): ${kept.join(", ")}` : "Η αντιστοίχιση αναιρέθηκε.");
      refreshImports();
      // the unlinked imports leave their seasons' standings
      for (const y of [...standingsSeasons].sort((a, b) => a - b)) await recomputeEloAndSeasonFromScratch(undefined, { scope: { season: y } });
    } finally {
      setMatchBusy(false);
    }
  }

  /** Rows of the repair card: imports whose person is missing from the
   * registry, each with the likely person (suggestPersonFor). */
  function orphanRows() {
    return orphanPersonMapEntries(importDocsList, registry.players).map((o) => {
      const d = importDocs[o.importId];
      const exclude = new Set(Object.values((d && d.personMap) || {}));
      const comp = competitionById(importCompetitionId(d));
      const sug = suggestPersonFor(o.sourceName, registry.players, { exclude, clubId: comp ? comp.ownerClubId : null });
      return { ...o, id: `${o.importId}|${o.sourceName}`, candidates: sug.candidates, suggested: sug.key };
    });
  }

  /** «Εφαρμογή» of the repair card: each import is re-read strictly and
   * saved with the chosen persons; then the standings of the seasons where
   * such an import counts are rebuilt. */
  async function applyOrphanFix(rows, choices) {
    if (orphanBusy) return;
    setOrphanBusy(true);
    try {
      const seasons = new Set();
      for (const importId of [...new Set(rows.map((r) => r.importId))]) {
        let d;
        try {
          d = await fetchTournamentDataStrict(importId);
        } catch {
          d = null;
        }
        if (!d || !d.personMap) {
          reportSaveFailure(`Εισαγωγές — το «${importId}» δεν διαβάστηκε· δεν διορθώθηκε`);
          continue;
        }
        const personMap = { ...d.personMap };
        rows.filter((r) => r.importId === importId).forEach((r) => {
          if (personMap[r.sourceName] === r.key && choices[r.id]) personMap[r.sourceName] = choices[r.id];
        });
        if (!(await saveTournamentData(importId, { ...d, personMap }))) {
          reportSaveFailure(`Εισαγωγές — το «${d.name || importId}» δεν αποθηκεύτηκε`);
          continue;
        }
        if (importCountsInStandings(d) && importSeason(d)) seasons.add(importSeason(d));
      }
      setOrphanChoices({});
      refreshImports();
      showToast("Οι εισαγωγές διορθώθηκαν. Μετά: Recompute της κατάταξης ELO.");
      for (const y of [...seasons].sort((a, b) => a - b)) await recomputeEloAndSeasonFromScratch(undefined, { scope: { season: y } });
    } finally {
      setOrphanBusy(false);
    }
  }

  function renderOrphanCard() {
    const rows = orphanRows();
    if (rows.length === 0) return null;
    const choices = Object.fromEntries(rows.map((r) => [r.id, orphanChoices[r.id] ?? r.suggested ?? ""]));
    return (
      <OrphanPersonsCard
        rows={rows}
        players={registry.players}
        choices={choices}
        onChoice={(id, k) => setOrphanChoices((c) => ({ ...c, [id]: k }))}
        busy={orphanBusy}
        onApply={() => applyOrphanFix(rows, choices)}
      />
    );
  }

  function renderMatchingCard() {
    const recs = sysState.importMatching || [];
    const last = recs[recs.length - 1];
    const playersSorted = Object.entries(registry.players).sort((a, b) => a[1].name.localeCompare(b[1].name, "el"));
    const playerClubs = [...clubsFrom(sysState)].filter((c) => !c.organiserOnly).sort((a, b) => a.name.localeCompare(b.name, "el"));
    const sel = { fontSize: 14, padding: "5px 8px", border: "1px solid var(--border)", borderRadius: 6, background: "#fff", maxWidth: 260 };
    return (
      <div className="control-sub-card">
        <strong>Αντιστοίχιση παικτών με το μητρώο</strong>
        {last && !matchPlan && (
          <p style={{ fontSize: 13, margin: "6px 0" }}>
            ✓ Τελευταία αντιστοίχιση: {formatDate(last.at)} — {last.created.length} νέα πρόσωπα, {Object.keys(last.linked || {}).length} υπάρχοντα.{" "}
            <button className="btn-ghost" onClick={undoLastMatching} disabled={matchBusy}>Αναίρεση</button>
          </p>
        )}
        {!matchPlan ? (
          <>
            <p className="control-sub" style={{ marginTop: 6 }}>
              Κάθε όνομα των εισαγόμενων τουρνουά γίνεται πρόσωπο του μητρώου — υπάρχον ή νέο. Πρώτα βλέπεις τον πίνακα· τίποτα δεν αλλάζει μέχρι την «Εφαρμογή».
            </p>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button className="btn-secondary" onClick={() => buildMatchPlan(null)} disabled={matchBusy || !importsList || importsList.length === 0}>
                {matchBusy ? "Υπολογισμός…" : "Αντιστοίχιση (με αυτόματες προτάσεις)"}
              </button>
              <button className="btn-secondary" onClick={() => matchFileRef.current?.click()} disabled={matchBusy || !importsList || importsList.length === 0}>
                <Upload size={14} /> Με αρχείο αποφάσεων (.json)
              </button>
            </div>
          </>
        ) : (
          (() => {
            const problems = matchPlanProblems(matchPlan);
            const exportFresh = !!sysState.lastExportAt && Date.now() - new Date(sysState.lastExportAt).getTime() < 24 * 3600 * 1000;
            const nNew = matchPlan.rows.filter((r) => r.choice?.type === "new").length;
            const nGuests = matchPlan.rows.filter((r) => r.choice?.type === "new" && r.choice.guest).length;
            const nExisting = matchPlan.rows.filter((r) => r.choice?.type === "existing").length;
            return (
              <>
                <p style={{ fontSize: 13, margin: "6px 0" }}>
                  {matchPlan.rows.length} πρόσωπα από {matchPlan.imports.map((i) => i.name).join(", ")} · {nExisting} υπάρχοντα · {nNew} νέα ({nGuests} φιλοξενούμενοι)
                </p>
                <div style={{ overflowX: "auto", maxHeight: 560, overflowY: "auto" }}>
                  <table className="cal-table">
                    <thead><tr><th>Όνομα στην πηγή</th><th>Επίπεδο</th><th>Πρόσωπο</th><th>Στοιχεία νέου προσώπου</th></tr></thead>
                    <tbody>
                      {matchPlan.rows.map((r, i) => {
                        const c = r.choice;
                        const value = !c ? "" : c.type === "new" ? "__new" : c.key;
                        const cand = new Set(r.candidates || []);
                        return (
                          <tr key={i}>
                            <td>
                              {r.occ.map((o, j) => (
                                <div key={j}>{o.name} <span className="cal-note">· {o.importName}{o.position ? `, ${o.position}ος` : ""}</span></div>
                              ))}
                              {r.note && <div className="field-warning" style={{ margin: 0 }}>{r.note}</div>}
                            </td>
                            <td>
                              {r.level}
                              {c?.type === "existing" && c.rename && <div className="cal-note">νέο όνομα: {c.rename}</div>}
                            </td>
                            <td>
                              <select
                                value={value}
                                style={sel}
                                onChange={(e) => {
                                  const v = e.target.value;
                                  if (!v) setMatchChoice(i, null);
                                  else if (v === "__new") setMatchChoice(i, { type: "new", name: titleCaseName(r.names[0]), clubId: null, guest: false });
                                  else setMatchChoice(i, { type: "existing", key: v });
                                }}
                              >
                                <option value="">— επίλεξε —</option>
                                <option value="__new">Νέο πρόσωπο</option>
                                {cand.size > 0 && (
                                  <optgroup label="Προτάσεις">
                                    {[...cand].map((k) => <option key={k} value={k}>{registry.players[k]?.name}</option>)}
                                  </optgroup>
                                )}
                                <optgroup label="Όλο το μητρώο">
                                  {playersSorted.filter(([k]) => !cand.has(k)).map(([k, p]) => <option key={k} value={k}>{p.name}{p.guest ? " (φιλοξ.)" : ""}</option>)}
                                </optgroup>
                              </select>
                            </td>
                            <td>
                              {c?.type === "new" && (
                                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                                  <input type="text" value={c.name} onChange={(e) => setMatchChoice(i, { ...c, name: e.target.value })} style={{ width: 170, padding: "5px 8px", fontSize: 14 }} />
                                  <select value={c.clubId || ""} style={sel} disabled={c.guest} onChange={(e) => setMatchChoice(i, { ...c, clubId: e.target.value || null })}>
                                    <option value="">χωρίς σύλλογο</option>
                                    {playerClubs.map((cl) => <option key={cl.id} value={cl.id}>{cl.name}</option>)}
                                  </select>
                                  <label style={{ fontSize: 13, display: "flex", gap: 4, alignItems: "center" }}>
                                    <input type="checkbox" checked={!!c.guest} onChange={(e) => setMatchChoice(i, { ...c, guest: e.target.checked, clubId: e.target.checked ? null : c.clubId })} /> φιλοξ.
                                  </label>
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                {problems.length > 0 && (
                  <div className="field-warning">
                    ⚠ Πριν την εφαρμογή:
                    <ul style={{ margin: "4px 0 0 0", paddingLeft: 18 }}>{problems.slice(0, 10).map((p, k) => <li key={k}>{p}</li>)}</ul>
                  </div>
                )}
                {!exportFresh && (
                  <div className="notice" style={{ borderColor: "var(--accent)", background: "var(--accent-soft)", color: "var(--ink)", alignItems: "center", justifyContent: "space-between", marginTop: 8 }}>
                    <span>Για την εφαρμογή χρειάζεται <strong>Export All Data των τελευταίων 24 ωρών</strong>.</span>
                    <button className="btn-secondary" onClick={exportAllData} disabled={busyActive}><Download size={15} /> Export τώρα</button>
                  </div>
                )}
                <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                  <button className="btn-secondary" onClick={() => setMatchPlan(null)} disabled={matchBusy}>Άκυρο</button>
                  <button className="btn-primary" onClick={applyMatchPlan} disabled={matchBusy || problems.length > 0 || !exportFresh}>
                    {matchBusy ? "Εφαρμογή… (περίμενε)" : "Εφαρμογή αντιστοίχισης"}
                  </button>
                </div>
              </>
            );
          })()
        )}
        <input type="file" accept="application/json,.json" ref={matchFileRef} onChange={onMatchFile} style={{ display: "none" }} />
      </div>
    );
  }
  // #endregion Εισαγωγές: αντιστοίχιση παικτών

  /* ---- Build 3D: locked seasons ---- */

  // #region Σεζόν: κλείσιμο & κλείδωμα
  /** True when the open tournament may be changed. In a locked season the
   * admin must first unlock changes for this one tournament (tab «Στοιχεία»). */
  function tournamentEditable() {
    if (!seasonLocked(sysState, seasonYear) || lockOverrideId === tournamentId) return true;
    showToast(`Η σεζόν ${sn(seasonYear)} είναι κλειδωμένη — ξεκλείδωσε τις αλλαγές από το tab «Στοιχεία».`);
    return false;
  }

  async function confirmLockAction() {
    if (!lockAction || String(lockTyped).trim() !== String(sn(lockAction.year)).trim()) {
      showToast("Πληκτρολόγησε το όνομα της σεζόν για επιβεβαίωση.");
      return;
    }
    const { kind, year } = lockAction;
    if (kind === "tournament") {
      setLockOverrideId(tournamentId);
      setLockAction(null);
      setLockTyped("");
      showToast("Επιτρέπονται αλλαγές σε αυτό το τουρνουά, μέχρι να ανοίξεις άλλο.");
      return;
    }
    const locks = { ...(sysState.seasonLocks || {}) };
    if (kind === "lock") locks[String(year)] = { lockedAt: new Date().toISOString() };
    else delete locks[String(year)];
    if (await saveSysState({ seasonLocks: locks })) {
      setSysState((st) => ({ ...st, seasonLocks: locks }));
      setLockAction(null);
      setLockTyped("");
      showToast(kind === "lock" ? `Η σεζόν ${sn(year)} έκλεισε και κλειδώθηκε.` : `Η σεζόν ${sn(year)} ξεκλειδώθηκε.`);
    } else {
      reportSaveFailure(`Σεζόν ${sn(year)} — το ${kind === "lock" ? "κλείδωμα" : "ξεκλείδωμα"} δεν αποθηκεύτηκε`);
    }
  }

  function renderLockPrompt(kind, year, text) {
    const open = lockAction && lockAction.kind === kind && lockAction.year === year;
    if (!open) return null;
    return (
      <div className="lock-prompt">
        <p style={{ margin: "0 0 8px 0", fontSize: 14 }}>{text}</p>
        <div className="row" style={{ alignItems: "flex-end" }}>
          <div style={{ width: 160 }}>
            <label>Πληκτρολόγησε «{sn(year)}»</label>
            <input type="text" value={lockTyped} onChange={(e) => setLockTyped(e.target.value)} />
          </div>
          <button className="btn-secondary" onClick={() => { setLockAction(null); setLockTyped(""); }}>Άκυρο</button>
          <button className="btn-primary" onClick={confirmLockAction} disabled={String(lockTyped).trim() !== String(sn(year)).trim()}>Επιβεβαίωση</button>
        </div>
      </div>
    );
  }

  /** Admin: closing and locking a season (Σεζόν tab). */
  function renderSeasonCloseCard(year) {
    const locked = seasonLocked(sysState, year);
    const prog = calendarProgress(buildCalendarView(sysState, year, archive, calendarImports));
    // Σεζόν πριν το 5B έχουν id το έτος· οι νέες (id ≥ 100001) δεν έχουν ημερομηνίες — μόνο το ημερολόγιο.
    const ended = Number(year) < 100000 && todayYMD() > `${year}-12-31`;
    const calendarDone = prog.total > 0 && prog.done === prog.total;
    const exportFresh = !!sysState.lastExportAt && Date.now() - new Date(sysState.lastExportAt).getTime() < 24 * 3600 * 1000;
    if (locked) {
      return (
        <div className="control-sub-card">
          <strong>Σεζόν {sn(year)} — κλειστή 🔒</strong>
          <p style={{ margin: "6px 0 0 0", fontSize: 13, color: "var(--muted)" }}>
            Κλείδωσε στις {formatDate(sysState.seasonLocks[String(year)].lockedAt)}. Οι κανόνες και το ημερολόγιό της δεν αλλάζουν, κάθε αλλαγή σε τουρνουά της θέλει ξεχωριστό ξεκλείδωμα, και ένα Recompute που θα άλλαζε τη Βαθμολογία της σταματά και ρωτά.
          </p>
          {!lockAction && (
            <button className="btn-ghost" style={{ marginTop: 8 }} onClick={() => { setLockAction({ kind: "unlock", year }); setLockTyped(""); }}>
              Ξεκλείδωμα σεζόν…
            </button>
          )}
          {renderLockPrompt("unlock", year, `Το ξεκλείδωμα επιτρέπει ξανά αλλαγές στη σεζόν ${sn(year)}. Χρησιμοποίησέ το μόνο για διόρθωση λάθους.`)}
        </div>
      );
    }
    return (
      <div className="control-sub-card">
        <strong>Σεζόν {sn(year)} — κλείσιμο</strong>
        <p style={{ margin: "6px 0 8px 0", fontSize: 13, color: ended || calendarDone ? "var(--win)" : "var(--muted)" }}>
          {ended || calendarDone
            ? "✓ Η σεζόν έχει ολοκληρωθεί και μπορεί να κλείσει."
            : `Η σεζόν δεν έχει ολοκληρωθεί ακόμα${prog.total > 0 ? ` (${prog.done} από ${prog.total} αγωνιστικές)` : ""}. Μπορεί να κλείσει, αλλά συνήθως κλείνει μετά την τελευταία αγωνιστική.`}
        </p>
        <ol className="close-steps">
          <li className={exportFresh ? "done" : ""}>
            Πλήρες backup: {exportFresh ? `✓ ${formatDate(sysState.lastExportAt)}` : isSuper ? <button className="btn-secondary" onClick={exportAllData} disabled={busyActive}><Download size={14} /> Export All Data</button> : <span className="cal-note">ζήτησε από τον υπερ-διαχειριστή να κάνει Export (ισχύει 24 ώρες)</span>}
          </li>
          <li className={excelDoneAt ? "done" : ""}>
            Τελική Βαθμολογία σε Excel: {excelDoneAt ? "✓ κατέβηκε" : <button className="btn-secondary" onClick={async () => { await exportBaselineExcel(); setExcelDoneAt(new Date().toISOString()); }}><Download size={14} /> Εξαγωγή Excel</button>}
          </li>
          <li>
            Κλείδωμα:{" "}
            <button className="btn-primary" disabled={!exportFresh || !excelDoneAt || !!lockAction} onClick={() => { setLockAction({ kind: "lock", year }); setLockTyped(""); }}>
              🔒 Κλείσιμο σεζόν {sn(year)}
            </button>
            {(!exportFresh || !excelDoneAt) && (
              <div className="cal-note" style={{ marginTop: 4 }}>
                Ενεργοποιείται όταν ολοκληρωθούν {!exportFresh && !excelDoneAt ? "τα βήματα 1 και 2" : !exportFresh ? "το βήμα 1" : "το βήμα 2"}.
              </div>
            )}
          </li>
        </ol>
        {renderLockPrompt("lock", year, `Μετά το κλείσιμο, οι κανόνες, το ημερολόγιο και τα αποτελέσματα της σεζόν ${sn(year)} προστατεύονται από αλλαγές.`)}
      </div>
    );
  }
  // #endregion Σεζόν: κλείσιμο & κλείδωμα

  /* ---- Competitions owned by clubs (Build 4A) ---- */

  // #region Διοργανώσεις
  /** One-off upgrade: every competition gets the club it belongs to. The
   * finals go to a new organiser-only club «Πανελλήνιες Διοργανώσεις» and are
   * renamed. Numbers do not change: the home club's ranking is today's ELO. */

  async function saveCompDraft() {
    const name = (compDraft?.name || "").trim();
    if (!name) return;
    const comps = competitionsFrom(sysState);
    if (comps.some((c) => c.id !== compDraft.id && c.name.trim().toLowerCase() === name.toLowerCase())) {
      showToast("Υπάρχει ήδη διοργάνωση με αυτό το όνομα.");
      return;
    }
    let next;
    if (compDraft.id) {
      // Optional link name (#season/<slug>); empty = the id is used.
      const slug = String(compDraft.slug || "").trim();
      const problem = slugProblem(sysState, compDraft.id, slug);
      if (problem) {
        showToast(problem);
        return;
      }
      next = comps.map((c) => {
        if (c.id !== compDraft.id) return c;
        const rest = { ...c, name };
        delete rest.slug;
        return slug ? { ...rest, slug } : rest;
      });
    } else {
      if (!compDraft.ownerClubId) {
        showToast("Διάλεξε σε ποιον σύλλογο ανήκει η διοργάνωση.");
        return;
      }
      const id = `comp_${Date.now().toString(36)}`;
      next = [...comps, { id, name, ownerClubId: compDraft.ownerClubId, countsElo: compDraft.countsElo !== false, level: "club", pool: "club" }];
    }
    if (await saveSysState({ competitions: next })) {
      setSysState((st) => ({ ...st, competitions: next }));
      setCompDraft(null);
      showToast("Η διοργάνωση αποθηκεύτηκε.");
    } else {
      reportSaveFailure("Διοργανώσεις — η αλλαγή δεν αποθηκεύτηκε");
    }
  }

  async function deleteCompetition(id) {
    if (id === DEFAULT_COMPETITION_ID) return;
    const used = [...archive, ...trash].some((t) => (t.competitionId || DEFAULT_COMPETITION_ID) === id);
    let imported = 0;
    try {
      const d = await fetchTournamentDataStrict(SYS_IMPORTS_ID);
      imported = importsCountFor(d && Array.isArray(d.list) ? d.list : [], id);
    } catch {
      showToast("Η λίστα εισαγωγών δεν διαβάστηκε — η διοργάνωση δεν διαγράφηκε.");
      return;
    }
    if (used || imported > 0) {
      showToast("Η διοργάνωση έχει τουρνουά — μπορεί μόνο να μετονομαστεί.");
      return;
    }
    const next = competitionsFrom(sysState).filter((c) => c.id !== id);
    if (await saveSysState({ competitions: next })) {
      setSysState((st) => ({ ...st, competitions: next }));
      showToast("Η διοργάνωση διαγράφηκε.");
    }
  }

  async function toggleClubOrganiserOnly(club) {
    if (!club.organiserOnly && Object.values(registry.players).some((p) => p.clubId === club.id)) {
      showToast("Ο σύλλογος έχει παίκτες — δεν μπορεί να γίνει φορέας.");
      return;
    }
    const next = clubsFrom(sysState).map((c) => (c.id === club.id ? { ...c, organiserOnly: !c.organiserOnly } : c));
    if (await saveSysState({ clubs: next })) setSysState((st) => ({ ...st, clubs: next }));
  }

  /** Σ3: a club's colour in the calendar (empty = automatic). */
  async function saveClubColor(club, color) {
    if ((club.color || "") === (color || "")) return;
    const next = clubsFrom(sysState).map((c) => (c.id === club.id ? { ...c, color: color || undefined } : c));
    if (await saveSysState({ clubs: next })) setSysState((st) => ({ ...st, clubs: next }));
    else reportSaveFailure("Σύλλογοι — το χρώμα δεν αποθηκεύτηκε");
  }

  /** 5B.2γ: open a competition's page on its current season. */
  function openCompetitionPage(compId, seasonId) {
    setControlCompId(compId);
    setControlSeasonYear(seasonId ?? currentSeasonId(sysState, compId, controlSeasons));
    setNewSeasonYear(null);
    setCalDraft(null);
    setRulesDraft(null);
    setLockAction(null);
    setCompPageOpen(true);
    setControlTab("competitions");
  }

  function renderCompetitionsCard() {
    const comps = competitionsFrom(sysState);
    const clubsSorted = [...clubsFrom(sysState)].sort((a, b) => a.name.localeCompare(b.name, "el"));
    return (
      <div className="control-sub-card">
        <strong>Διοργανώσεις</strong>
        <p className="control-sub" style={{ marginTop: 6 }}>
          Κάθε διοργάνωση ανήκει σε έναν σύλλογο (κλειδώνει μετά τη δημιουργία). Σε ποια κατάταξη ELO μετράει ορίζεται στο «Κατατάξεις ELO»· Βαθμολογία σεζόν και οικονομικά ορίζονται στη σελίδα της διοργάνωσης.
        </p>
        <table className="cal-table">
          <thead><tr><th>Διοργάνωση</th><th>Σύλλογος</th><th>ELO</th><th title="Έχει πίνακα Βαθμολογίας σεζόν">Βαθμολογία</th><th>Τουρνουά</th><th></th></tr></thead>
          <tbody>
            {comps.filter((c) => canEditCompetition(c.id)).map((c) => {
              const inC = (t) => (t.competitionId || DEFAULT_COMPETITION_ID) === c.id;
              const imported = importsCountFor(importsList, c.id);
              const count = archive.filter(inC).length + imported;
              const deletable = importsList !== null && count === 0 && !trash.some(inC);
              const editing = compDraft && compDraft.id === c.id;
              return (
                <tr key={c.id}>
                  <td>{editing ? (
                    <>
                      <input type="text" value={compDraft.name} onChange={(e) => setCompDraft({ ...compDraft, name: e.target.value })} />
                      <label style={{ fontSize: 12, color: "var(--muted)", marginTop: 6, display: "block" }}>Όνομα συνδέσμου (προαιρετικό, π.χ. trikala)</label>
                      <input type="text" value={compDraft.slug || ""} placeholder={c.id} onChange={(e) => setCompDraft({ ...compDraft, slug: e.target.value.toLowerCase() })} />
                      {slugProblem(sysState, c.id, compDraft.slug) && <p className="field-warning" style={{ margin: "4px 0 0 0" }}>{slugProblem(sysState, c.id, compDraft.slug)}</p>}
                    </>
                  ) : <button className="history-link" title="Άνοιγμα διοργάνωσης: σεζόν, κανόνες, ημερολόγιο" onClick={() => openCompetitionPage(c.id)}>{c.name}</button>}
                    <div className="cal-note" style={{ display: "flex", gap: 6, alignItems: "center" }}>
                      id: <code>{c.id}</code>
                      <button className="btn-ghost" style={{ padding: "0 4px" }} title="Αντιγραφή id διοργάνωσης" onClick={() => { navigator.clipboard?.writeText(c.id).then(() => showToast("Το id αντιγράφηκε."), () => showToast(c.id)); }}><Copy size={12} /></button>
                    </div>
                    {competitionHasStandings(c) && <div className="cal-note" title="Σύνδεσμος της Βαθμολογίας αυτής της διοργάνωσης">σύνδεσμος: <code>#season/{competitionSlug(c)}</code></div>}
                  </td>
                  <td>{clubDisplay(sysState, c.ownerClubId, "—")}</td>
                  <td>{rankingsOfCompetition(c.id)}</td>
                  <td><input type="checkbox" checked={competitionHasStandings(c)} onChange={() => toggleCompetitionStandings(c)} title="Έχει Βαθμολογία σεζόν" /></td>
                  <td>{count}{imported > 0 && <div style={{ fontSize: 12, color: "var(--muted)" }}>από τα οποία {imported} εισαγωγές</div>}</td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    {editing ? (
                      <>
                        <button className="btn-ghost" onClick={() => setCompDraft(null)}>Άκυρο</button>
                        <button className="btn-secondary" onClick={saveCompDraft}>Αποθήκευση</button>
                      </>
                    ) : (
                      <>
                        <button className="btn-ghost" style={{ padding: "2px 6px" }} title="Μετονομασία / όνομα συνδέσμου" onClick={() => setCompDraft({ id: c.id, name: c.name, slug: c.slug || "" })}><Pencil size={13} /></button>
                        {c.id !== DEFAULT_COMPETITION_ID && deletable && (
                          <button className="btn-ghost" style={{ padding: "2px 6px" }} title="Διαγραφή" onClick={() => deleteCompetition(c.id)}><Trash2 size={13} /></button>
                        )}
                      </>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {compDraft && !compDraft.id ? (
          <div className="row" style={{ marginTop: 10, alignItems: "flex-end" }}>
            <div className="field"><label>Νέα διοργάνωση</label><input type="text" value={compDraft.name} onChange={(e) => setCompDraft({ ...compDraft, name: e.target.value })} /></div>
            <div style={{ width: 220 }}>
              <label>Ανήκει στον σύλλογο</label>
              <select value={compDraft.ownerClubId || ""} onChange={(e) => setCompDraft({ ...compDraft, ownerClubId: e.target.value })} style={{ width: "100%", fontSize: 15, padding: "9px 12px", border: "1px solid var(--border)", borderRadius: 7, background: "#fff" }}>
                <option value="">—</option>
                {clubsSorted.filter((c) => isSuper || adminClubIds.includes(String(c.id))).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <span className="cal-note" style={{ paddingBottom: 10 }}>Σε ποια κατάταξη ELO μετράει ορίζεται στο «Κατατάξεις ELO».</span>
            <button className="btn-secondary" onClick={() => setCompDraft(null)}>Άκυρο</button>
            <button className="btn-primary" onClick={saveCompDraft} disabled={!compDraft.name.trim() || !compDraft.ownerClubId}>Δημιουργία</button>
          </div>
        ) : (
          <button className="btn-secondary" style={{ marginTop: 10 }} onClick={() => setCompDraft({ name: "", ownerClubId: "", countsElo: isSuper })}><Plus size={14} /> Νέα διοργάνωση</button>
        )}
      </div>
    );
  }
  // #endregion Διοργανώσεις

  /* ---- Build 3B3: clubs and registry numbers ---- */

  // #region Σύλλογοι
  /** Dry run of the clubs migration: every club name in use today (players,
   * tournaments, the home club), grouped by spelling. Changes nothing. */

  /** The key a club name ends up under, following "same as" choices. */


  async function saveClubDraft() {
    const name = (clubDraft?.name || "").trim();
    if (!name) return;
    const clubs = clubsFrom(sysState);
    const clash = clubs.find((c) => c.id !== clubDraft.id && normClubKey(c.name) === normClubKey(name));
    if (clash) {
      showToast(`Υπάρχει ήδη ο σύλλογος «${clash.name}».`);
      return;
    }
    const next = clubDraft.id
      ? clubs.map((c) => (c.id === clubDraft.id ? { ...c, name, aliases: [...new Set([...(c.aliases || []), c.name])] } : c))
      : [...clubs, { id: newClubId(), name, aliases: [] }];
    const patch = { clubs: next };
    if (clubDraft.id && clubDraft.id === sysState.homeClubId) patch.homeClub = name;
    if (await saveSysState(patch)) {
      setSysState((st) => ({ ...st, ...patch }));
      setClubDraft(null);
      showToast("Ο σύλλογος αποθηκεύτηκε.");
    } else {
      reportSaveFailure("Σύλλογοι — η αλλαγή δεν αποθηκεύτηκε");
    }
  }

  async function setHomeClubId(id) {
    if (sysState.competitionsVersion === 2 && sysState.homeClubId && id !== sysState.homeClubId) {
      // The home club decides which ELO is the app's ranking — not a casual switch.
      showToast("Ο σύλλογός σου ορίζει την κατάταξη ELO της εφαρμογής και δεν αλλάζει από εδώ.");
      return;
    }
    const patch = { homeClubId: id, homeClub: clubDisplay(sysState, id, "") };
    if (await saveSysState(patch)) {
      setSysState((st) => ({ ...st, ...patch }));
      showToast("Ο σύλλογός σου ορίστηκε.");
    } else {
      reportSaveFailure("Σύλλογοι — ο σύλλογός σου δεν αποθηκεύτηκε");
    }
  }
  // #endregion Σύλλογοι

  // #region Αριθμός Μητρώου
  /** Dry run of the registry numbers: order of first participation. */

  // #endregion Αριθμός Μητρώου

  /* ---- Build 3B2: calendar ---- */

  // #region Σεζόν & ημερολόγιο
  /** Fills the new-tournament form from a calendar day (or clears the link). */
  function applyCalendarEntry(entry, year) {
    if (!entry) {
      setCalendarEntryId(null);
      return;
    }
    setCalendarEntryId(entry.id);
    setTournamentName(calendarEntryTitle(entry, year, competitionsFrom(sysState), sysState));
    setCreatedAt((prev) => withLocalDate(prev || new Date().toISOString(), entry.date));
    setSeasonYear(year);
    // The calendar belongs to a season, and the season to a competition.
    setCompetitionId(entry.competitionId || seasonCompetitionId(sysState, year));
  }

  async function saveCalendar(year, entries) {
    const all = { ...(sysState.seasonCalendars || {}), [String(year)]: entries };
    setCalBusy(true);
    try {
      if (await saveSysState({ seasonCalendars: all })) {
        setSysState((st) => ({ ...st, seasonCalendars: all }));
        return true;
      }
      reportSaveFailure(`Ημερολόγιο σεζόν ${sn(year)} — δεν αποθηκεύτηκε`);
      return false;
    } finally {
      setCalBusy(false);
    }
  }

  function calendarOf(year) {
    return [...((sysState.seasonCalendars && sysState.seasonCalendars[String(year)]) || [])];
  }

  async function saveCalDraft() {
    if (!calDraft || !calDraft.date) return;
    const { year } = calDraft;
    const entries = calendarOf(year);
    const clean = { date: calDraft.date, competitionId: calDraft.competitionId || seasonCompetitionId(sysState, year), note: (calDraft.note || "").trim() };
    let next;
    if (calDraft.id) next = entries.map((e) => (e.id === calDraft.id ? { ...e, ...clean } : e));
    else next = [...entries, { id: newCalendarEntryId(), ...clean, tournamentId: null }];
    if (await saveCalendar(year, next)) {
      setCalDraft(null);
      showToast("Το ημερολόγιο αποθηκεύτηκε.");
    }
  }

  async function deleteCalEntry(year, id) {
    const next = calendarOf(year).filter((e) => e.id !== id);
    if (await saveCalendar(year, next)) showToast("Η αγωνιστική διαγράφηκε από το ημερολόγιο.");
  }

  /** Adds a calendar day for every tournament of the season that is not on
   * the calendar yet (used once, for 2026). Dates come from the tournaments. */
  async function fillCalendarFromTournaments(year) {
    const entries = calendarOf(year);
    const linked = new Set(entries.map((e) => e.tournamentId).filter(Boolean));
    const view = buildCalendarView(sysState, year, archive, calendarImports);
    view.forEach((e) => e.tournament && linked.add(e.tournament.id));
    const toAdd = archive
      .filter((t) => Number(t.seasonYear) === Number(year) && t.isOfficial && !linked.has(t.id))
      .map((t) => ({ id: newCalendarEntryId() + t.id.slice(-4), date: isoToLocalYMD(t.date), competitionId: t.competitionId || DEFAULT_COMPETITION_ID, note: "", tournamentId: t.id }));
    if (toAdd.length === 0) {
      showToast("Όλα τα επίσημα τουρνουά της σεζόν υπάρχουν ήδη στο ημερολόγιο.");
      return;
    }
    if (await saveCalendar(year, [...entries, ...toAdd])) showToast(`Προστέθηκαν ${toAdd.length} αγωνιστικές από τα υπάρχοντα τουρνουά.`);
  }

  async function createSeason() {
    // 5B.2β: a season belongs to a competition and has a free name; it is
    // not tied to dates. New seasons get ids from NEW_SEASON_ID_BASE up.
    const name = String(newSeasonYear || "").trim();
    const comp = controlCompId || DEFAULT_COMPETITION_ID;
    if (!name) {
      showToast("Δώσε όνομα σεζόν (π.χ. 2027 ή 2026–27).");
      return;
    }
    const existing = seasonsOfCompetition(sysState, comp, controlSeasons);
    if (existing.some((s) => s.name.trim().toLowerCase() === name.toLowerCase())) {
      showToast(`Η σεζόν ${name} υπάρχει ήδη σε αυτή τη διοργάνωση.`);
      return;
    }
    const id = nextSeasonId(sysState, controlSeasons);
    const now = new Date().toISOString();
    // Pin the rules of this competition's earlier seasons that still inherit,
    // then give the new season a copy of the latest rules.
    const rules = { ...(sysState.seasonRules || {}) };
    existing.filter((s) => !rules[String(s.id)]).forEach((s) => {
      rules[String(s.id)] = storedRules(rulesForSeason({ ...sysState, seasonRules: rules }, s.id), now);
    });
    const seasons = { ...(sysState.seasons || {}), [String(id)]: { competitionId: comp, name, createdAt: now } };
    // Rules come ONLY from the latest season of the same competition. The
    // first season of a competition gets the system defaults marked «προς
    // έλεγχο», without qualification zones.
    const base = rulesForSeason({ ...sysState, seasons, seasonRules: rules }, id);
    rules[String(id)] = base.from !== null
      ? storedRules(base, now)
      : { ...storedRules({ ...DEFAULT_SEASON_RULES, qualZones: false }, now), toReview: true };
    const calendars = { ...(sysState.seasonCalendars || {}), [String(id)]: [] };
    const patch = { seasons, seasonRules: rules, seasonCalendars: calendars, seasonsOpened: { ...(sysState.seasonsOpened || {}), [String(id)]: now } };
    if (await saveSysState(patch)) {
      setSysState((st) => ({ ...st, ...patch }));
      setNewSeasonYear(null);
      setControlSeasonYear(id);
      showToast(`Η σεζόν ${name} δημιουργήθηκε· έλεγξε τους κανόνες και πρόσθεσε τις αγωνιστικές.`);
    } else {
      reportSaveFailure(`Νέα σεζόν ${name} — δεν δημιουργήθηκε`);
    }
  }

  /** 5B.2β: «Έχει Βαθμολογία σεζόν» per competition. */
  async function toggleCompetitionStandings(comp) {
    const next = competitionsFrom(sysState).map((c) => (c.id === comp.id ? { ...c, hasStandings: !competitionHasStandings(c) } : c));
    if (await saveSysState({ competitions: next })) setSysState((st) => ({ ...st, competitions: next }));
    else reportSaveFailure("Διοργανώσεις — η αλλαγή δεν αποθηκεύτηκε");
  }

  /** 5B.4: finances of a competition (switch and amounts). New tournaments
   * copy them when they start; running and finished ones keep their copy. */
  async function saveCompetitionFinance(comp, patch) {
    const next = competitionsFrom(sysState).map((c) => (c.id === comp.id ? { ...c, ...patch } : c));
    if (await saveSysState({ competitions: next })) {
      setSysState((st) => ({ ...st, competitions: next }));
      return true;
    }
    reportSaveFailure("Διοργανώσεις — τα οικονομικά δεν αποθηκεύτηκαν");
    return false;
  }

  /* ---- 5D: ELO rankings (super administrator) ---- */
  const [rankingDraft, setRankingDraft] = useState(null); // { id?, name, competitionIds, public }

  async function saveRankings(next, msg) {
    if (await saveSysState({ eloRankings: next })) {
      setSysState((st) => ({ ...st, eloRankings: next }));
      if (msg) showToast(msg);
      return true;
    }
    reportSaveFailure("Κατατάξεις ELO — δεν αποθηκεύτηκαν");
    return false;
  }

  async function saveRankingDraft() {
    const d = rankingDraft;
    if (!d || !d.name.trim()) return;
    const list = eloRankingsFrom(sysState);
    const isMain = d.id === PRIMARY_RANKING_ID;
    const before = list.find((r) => r.id === d.id);
    const entry = { id: d.id || `rk${Date.now()}`, name: d.name.trim(), competitionIds: d.competitionIds, public: isMain ? true : d.public !== false };
    const next = d.id ? list.map((r) => (r.id === d.id ? entry : r)) : [...list, entry];
    const membersChanged = !before || [...before.competitionIds].sort().join() !== [...entry.competitionIds].sort().join();
    const ok = await saveRankings(next, membersChanged
      ? (isMain ? "Αποθηκεύτηκε. Οι διοργανώσεις άλλαξαν: πάτα «Recompute» της κατάταξης για να ξαναχτιστεί." : "Αποθηκεύτηκε. Πάτα «Recompute» της κατάταξης για να χτιστεί.")
      : "Αποθηκεύτηκε.");
    if (ok) setRankingDraft(null);
  }

  /** Rebuilds an additional (non-main) ranking and stores it in eloRankings/{id}. */
  async function recomputeRanking(r) {
    if (busy.isActive()) return;
    return busy.run(`Recompute «${r.name}»`, (p) => recomputeRankingRun(r, p));
  }

  async function recomputeRankingRun(r, p) {
    setNotice(`Recompute κατάταξης «${r.name}»…`);
    try {
      const importsList = await fetchTournamentDataStrict(SYS_IMPORTS_ID);
      const importIds = (importsList && Array.isArray(importsList.list) ? importsList.list : []).map((x) => x.id);
      const members = new Set(r.competitionIds);
      p.phase(`Recompute «${r.name}»`, importIds.length + archive.filter((t) => t.isOfficial && members.has(t.competitionId || DEFAULT_COMPETITION_ID)).length);
      const load = async (id) => {
        const d = await fetchTournamentDataStrict(id);
        p.tick();
        return d;
      };
      const built = await buildRankingElo({
        members, catalogue: archive, importIds,
        loadTournament: load, loadImport: load, registry,
        weightOf: (sid) => eloWeightOf(sysState, sid),
      });
      const doc = { ...built.elo, appliedTournaments: built.applied, appliedImports: built.appliedImports, builtFrom: { at: new Date().toISOString(), matches: built.matches, players: Object.keys(built.elo.players).length } };
      setNotice("");
      if (await saveRankingElo(r.id, doc)) {
        setRankingDocs((s) => ({ ...s, [r.id]: doc }));
        showToast(`Η κατάταξη «${r.name}» ξαναχτίστηκε (${built.matches} αγώνες).`);
      } else reportSaveFailure(`Κατάταξη «${r.name}» — δεν αποθηκεύτηκε`);
    } catch {
      setNotice("");
      reportSaveFailure(`Κατάταξη «${r.name}» — κάποιο τουρνουά ή εισαγωγή δεν διαβάστηκε· ΔΕΝ γράφτηκε τίποτα.`);
    }
  }

  function renderRankingsCard() {
    const list = eloRankingsFrom(sysState);
    const comps = competitionsFrom(sysState);
    const d = rankingDraft;
    const form = (
      <div className="control-sub-card" style={{ marginTop: 10 }}>
        <div className="field"><label>Όνομα</label><input type="text" value={d?.name || ""} onChange={(e) => setRankingDraft({ ...d, name: e.target.value })} /></div>
        <label style={{ marginTop: 8 }}>Διοργανώσεις που «γράφουν» στην κατάταξη</label>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 14, margin: "6px 0 10px 0" }}>
          {comps.map((c) => (
            <label key={c.id} style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
              <input type="checkbox" checked={!!d?.competitionIds.includes(c.id)} onChange={(e) => setRankingDraft({ ...d, competitionIds: e.target.checked ? [...d.competitionIds, c.id] : d.competitionIds.filter((x) => x !== c.id) })} />
              {competitionLabel(sysState, c)}
            </label>
          ))}
        </div>
        {d?.id !== PRIMARY_RANKING_ID && (
          <label style={{ display: "inline-flex", gap: 6, alignItems: "center", marginBottom: 10 }}>
            <input type="checkbox" checked={d?.public !== false} onChange={(e) => setRankingDraft({ ...d, public: e.target.checked })} /> Δημόσια (φαίνεται στη σελίδα ELO)
          </label>
        )}
        <div className="row">
          <button className="btn-secondary" onClick={() => setRankingDraft(null)}>Άκυρο</button>
          <button className="btn-primary" onClick={saveRankingDraft} disabled={!d?.name.trim()}>Αποθήκευση</button>
        </div>
      </div>
    );
    return (
      <div className="card control-section">
        <h2 className="control-h">Κατατάξεις ELO</h2>
        <p className="control-sub">Κάθε κατάταξη ξαναπαίζει, με σειρά ημερομηνίας, τα επίσημα τουρνουά και τις εισαγωγές των διοργανώσεών της. Η κύρια κατάταξη ενημερώνεται σε κάθε τουρνουά· οι πρόσθετες μόνο με το Recompute τους. Recompute χρειάζεται μετά από νέα εισαγωγή ή αλλαγή διοργανώσεων.</p>
        <table className="cal-table">
          <thead><tr><th>Κατάταξη</th><th>Διοργανώσεις</th><th></th></tr></thead>
          <tbody>
            {list.map((r) => (
              <tr key={r.id}>
                <td><strong>{r.name}</strong>{r.id === PRIMARY_RANKING_ID ? <span className="cal-note"> · κύρια</span> : r.public === false ? <span className="cal-note"> · κρυφή</span> : null}</td>
                <td>{rankingMembersLabel(r)}</td>
                <td style={{ whiteSpace: "nowrap" }}>
                  <button className="btn-ghost" style={{ padding: "2px 6px" }} title="Επεξεργασία" onClick={() => setRankingDraft({ id: r.id, name: r.name, competitionIds: [...r.competitionIds], public: r.public })}><Pencil size={13} /></button>
                  <button className="btn-ghost" style={{ padding: "2px 6px" }} title="Recompute κατάταξης" disabled={busyActive} onClick={() => {
                    if (r.id === PRIMARY_RANKING_ID) {
                      if (window.confirm(`Recompute της «${r.name}»: ξαναχτίζεται από την αρχή από τα επίσημα τουρνουά και τις εισαγωγές των διοργανώσεών της. Η Βαθμολογία δεν αλλάζει. Συνέχεια;`)) recomputeEloAndSeasonFromScratch(undefined, { scope: "elo" });
                    } else recomputeRanking(r);
                  }}><RefreshCw size={13} /> Recompute</button>
                  {r.id !== PRIMARY_RANKING_ID && (
                    <>
                      <button className="btn-ghost" style={{ padding: "2px 6px" }} title="Διαγραφή" onClick={() => { if (window.confirm(`Διαγραφή της κατάταξης «${r.name}»;`)) saveRankings(list.filter((x) => x.id !== r.id), "Η κατάταξη διαγράφηκε."); }}><Trash2 size={13} /></button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {d ? form : (
          <button className="btn-secondary" style={{ marginTop: 10 }} onClick={() => setRankingDraft({ name: "", competitionIds: [], public: true })}><Plus size={14} /> Νέα κατάταξη</button>
        )}
      </div>
    );
  }

  /** 5B.2β: season picker limited to one competition's seasons. */
  function renderSeasonSelect(compId, value, onChange) {
    const list = seasonsOfCompetition(sysState, compId, controlSeasons).map((s) => s.id);
    if (value && !list.includes(Number(value))) list.push(Number(value));
    return (
      <select value={value || ""} onChange={(e) => onChange(Number(e.target.value))} style={{ width: "100%", fontFamily: "'Source Sans 3', sans-serif", fontSize: 15, padding: "9px 12px", border: "1px solid var(--border)", borderRadius: 7, background: "#fff" }}>
        {[...list].sort((a, b) => b - a).map((id) => (
          <option key={id} value={id}>{sn(id)}{seasonLocked(sysState, id) ? " 🔒" : ""}</option>
        ))}
      </select>
    );
  }

  /** Admin: calendar card of one season (inside the admin page). */
  function renderCalendarCard(year) {
    const comps = competitionsFrom(sysState);
    const view = buildCalendarView(sysState, year, archive, calendarImports);
    const prog = calendarProgress(view);
    const editing = calDraft && calDraft.year === year;
    const unlinkedOfficial = archive.filter(
      (t) => Number(t.seasonYear) === Number(year) && t.isOfficial && !view.some((e) => e.tournament && e.tournament.id === t.id)
    );
    return (
      <div className="control-sub-card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <strong>Σεζόν {sn(year)} — ημερολόγιο</strong>
          <span style={{ fontSize: 13, color: "var(--muted)" }}>
            {prog.total > 0 ? `Premier League: ${prog.done} από ${prog.total} αγωνιστικές` : "Χωρίς αγωνιστικές ακόμα"}
          </span>
        </div>
        {view.length > 0 && (
          <div style={{ overflowX: "auto", marginTop: 8 }}>
            <table className="cal-table">
              <thead>
                <tr><th>Αγωνιστική</th><th>Ημερομηνία</th><th>Διοργάνωση</th><th>Κατάσταση</th><th></th></tr>
              </thead>
              <tbody>
                {view.map((e) => (
                  <tr key={e.id} className={`cal-${e.status}`}>
                    <td>{e.day ? `Ημέρα ${e.day}` : "—"}{e.note ? <span className="cal-note"> · {e.note}</span> : null}</td>
                    <td>{formatYMD(e.effectiveDate)}</td>
                    <td>{competitionName(comps, e.competitionId)}</td>
                    <td>
                      {e.tournament ? (
                        <button className="history-link" onClick={() => openCalendarTournament(e.tournament)}>{L.calStatus(e.status)}{e.tournament.imported ? " (εισαγωγή)" : ""}</button>
                      ) : (
                        L.calStatus(e.status)
                      )}
                    </td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      {!e.tournament && !seasonLocked(sysState, year) && (
                        <>
                          <button className="btn-ghost" style={{ padding: "2px 6px" }} onClick={() => setCalDraft({ year, id: e.id, date: e.date, competitionId: e.competitionId || DEFAULT_COMPETITION_ID, note: e.note || "" })} title="Αλλαγή ημερομηνίας">
                            <Pencil size={13} />
                          </button>
                          <button className="btn-ghost" style={{ padding: "2px 6px" }} onClick={() => deleteCalEntry(year, e.id)} disabled={calBusy} title="Διαγραφή αγωνιστικής">
                            <Trash2 size={13} />
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {seasonLocked(sysState, year) ? null : editing ? (
          <div className="row" style={{ marginTop: 10, alignItems: "flex-end" }}>
            <div style={{ width: 160 }}>
              <label>Ημερομηνία</label>
              <input type="date" value={calDraft.date} onChange={(ev) => setCalDraft({ ...calDraft, date: ev.target.value })} />
            </div>
            <div style={{ width: 200 }}>
              <label>Διοργάνωση</label>
              <select
                value={calDraft.competitionId}
                onChange={(ev) => setCalDraft({ ...calDraft, competitionId: ev.target.value })}
                style={{ width: "100%", fontFamily: "'Source Sans 3', sans-serif", fontSize: 15, padding: "9px 12px", border: "1px solid var(--border)", borderRadius: 7, background: "#fff" }}
              >
                {comps.filter((c) => canEditCompetition(c.id) || c.id === calDraft.competitionId).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="field">
              <label>Σημείωση (προαιρετική)</label>
              <input type="text" value={calDraft.note} onChange={(ev) => setCalDraft({ ...calDraft, note: ev.target.value })} placeholder="π.χ. χώρος, ώρα" />
            </div>
            <button className="btn-secondary" onClick={() => setCalDraft(null)}>Άκυρο</button>
            <button className="btn-primary" onClick={saveCalDraft} disabled={!calDraft.date || calBusy}>Αποθήκευση</button>
          </div>
        ) : (
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
            <button className="btn-secondary" onClick={() => setCalDraft({ year, date: "", competitionId: seasonCompetitionId(sysState, year), note: "" })}>
              <Plus size={14} /> Προσθήκη αγωνιστικής
            </button>
            {unlinkedOfficial.length > 0 && (
              <button className="btn-secondary" onClick={() => fillCalendarFromTournaments(year)} disabled={calBusy}>
                Συμπλήρωση από τα υπάρχοντα τουρνουά ({unlinkedOfficial.length})
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  /** Visitors and admin: progress line + collapsible schedule (Season page). */
  function renderSeasonSchedule(year) {
    const view = buildCalendarView(sysState, year, archive, calendarImports);
    if (view.length === 0) return null;
    const prog = calendarProgress(view);
    const comps = competitionsFrom(sysState);
    return (
      <div className="card" style={{ padding: "12px 18px", marginBottom: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <span style={{ fontSize: 15 }}>
            {prog.total > 0 && <><strong>{L.calDayOf(prog.done, prog.total)}</strong></>}
            {prog.next && (
              <span style={{ color: "var(--muted)" }}>
                {prog.total > 0 ? " · " : ""}
                {prog.next.status === "live" ? `${L.tInProgress}: ` : `${L.calNext}: `}
                {formatYMD(prog.next.effectiveDate)}
              </span>
            )}
            {!prog.next && prog.total > 0 && <span style={{ color: "var(--muted)" }}> · {L.calSeasonDone}</span>}
          </span>
          <button className="btn-ghost" onClick={() => setShowSchedule(!showSchedule)}>
            {showSchedule ? <ChevronUp size={14} /> : <ChevronDown size={14} />} {L.calSchedule}
          </button>
        </div>
        {showSchedule && (
          <div style={{ overflowX: "auto", marginTop: 8 }}>
            <table className="cal-table">
              <tbody>
                {view.map((e) => (
                  <tr key={e.id} className={`cal-${e.status}`}>
                    <td>{e.day ? L.calDayN(e.day) : competitionName(comps, e.competitionId)}</td>
                    <td>{formatYMD(e.effectiveDate)}</td>
                    <td>
                      {e.tournament && e.status === "done" ? (
                        <button className="history-link" onClick={() => openCalendarTournament(e.tournament)}>{L.calResults}</button>
                      ) : (
                        L.calStatus(e.status)
                      )}
                      {e.note ? <span className="cal-note"> · {e.note}</span> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  }

  /** Admin card on the Season page: the rules of the season being viewed. */
  function renderSeasonRulesCard(year) {
    const rules = rulesForSeason(sysState, year);
    const editing = rulesDraft && rulesDraft.year === year;
    const d = editing ? rulesDraft : null;
    const valid =
      d &&
      Number.isInteger(Number(d.bestOf)) && Number(d.bestOf) >= 1 &&
      Number.isInteger(Number(d.completionBonus || 0)) && Number(d.completionBonus || 0) >= 0 && Number(d.completionBonus || 0) <= 5 &&
      (!d.qualZones || (
        Number.isInteger(Number(d.cutoffR32)) && Number(d.cutoffR32) >= 1 &&
        Number.isInteger(Number(d.cutoffR48)) && Number(d.cutoffR48) >= Number(d.cutoffR32)));
    // ELO weight (2026-12-06.01): shown for competitions that feed an ELO
    // ranking; only the super-admin changes it.
    const ruleComp = seasonCompetitionId(sysState, year);
    const feedsElo = eloRankingsFrom(sysState).some((r) => (r.competitionIds || []).includes(ruleComp));
    const weightNow = cleanEloWeight(rules.eloWeight);
    const weightOk = !d || !feedsElo || !isSuper || (Number(d.eloWeight) >= ELO_WEIGHT_MIN && Number(d.eloWeight) <= ELO_WEIGHT_MAX);
    const startEdit = () => setRulesDraft({ year, bestOf: rules.bestOf, cutoffR32: rules.cutoffR32, cutoffR48: rules.cutoffR48, qualZones: !!rules.qualZones, eloWeight: weightNow, completionBonus: cleanCompletionBonus(rules.completionBonus), ruleset: rulesetOf(rules) });
    const r27 = rulesetOf(rules) === "2027";
    return (
      <div className="control-sub-card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <strong>Σεζόν {sn(year)} — κανόνες</strong>
          {!editing && !seasonLocked(sysState, year) && (
            <button className="btn-ghost" onClick={startEdit}>
              <Pencil size={13} /> Αλλαγή
            </button>
          )}
        </div>
        {!editing ? (
          <>
            <p style={{ margin: "6px 0 0 0", fontSize: 14 }}>
              Μετράνε τα <strong>{rules.bestOf}</strong> καλύτερα αποτελέσματα.
              {rules.qualZones
                ? r27
                  ? <> 1η θέση: Παίκτης της Χρονιάς και πρόκριση στην Τελική Φάση με +0,5 στο Ελβετικό · θέσεις 2–{rules.cutoffR32}: πρόκριση με +0,5 · θέσεις {rules.cutoffR32 + 1}–{rules.cutoffR48}: πρόκριση στην Τελική Φάση.</>
                  : <> 1η θέση: Παίκτης της Χρονιάς και πρόκριση στους 32 · θέσεις 2–{rules.cutoffR32}: πρόκριση στους 32 · θέσεις {rules.cutoffR32 + 1}–{rules.cutoffR48}: πρόκριση στους 48.</>
                : <> Χωρίς ζώνες πρόκρισης.</>}
            </p>
            <p style={{ margin: "4px 0 0 0", fontSize: 14 }}>
              Κανονισμός Βαθμολογίας: <strong>{r27 ? "2027" : "2026"}</strong>
              <span style={{ color: "var(--muted)" }}>{r27 ? " — ισοβαθμία: ποσοστό νικών, ποσοστό στα καλύτερα, σύνολο βαθμών, μεταξύ τους, μπαράζ/κλήρωση" : " — ισοβαθμία: σύνολο βαθμών, ποσοστό νικών, ποσοστό στα καλύτερα, μεταξύ τους"}</span>
            </p>
            {cleanCompletionBonus(rules.completionBonus) > 0 && (
              <p style={{ margin: "4px 0 0 0", fontSize: 14 }}>
                Μπόνους ολοκλήρωσης: <strong>+{cleanCompletionBonus(rules.completionBonus)}</strong>
                <span style={{ color: "var(--muted)" }}> {cleanCompletionBonus(rules.completionBonus) === 1 ? "πόντος" : "πόντοι"} σε όποιον παίξει σε όλους τους γύρους του τουρνουά</span>
              </p>
            )}
            {feedsElo && (
              <p style={{ margin: "4px 0 0 0", fontSize: 14 }}>
                Βαρύτητα ELO: <strong>{eloWeightLabel(weightNow) || "×1"}</strong>
                <span style={{ color: "var(--muted)" }}>{weightNow === 1 ? " (κανονική)" : ` — κάθε αγώνας της σεζόν κινεί ${String(weightNow).replace(".", ",")} φορές τους βαθμούς`}</span>
              </p>
            )}
            {rules.toReview && (
              <p className="field-warning" style={{ margin: "4px 0 0 0" }}>
                ⚠ Προς έλεγχο: πρώτη σεζόν της διοργάνωσης — ισχύουν οι αρχικές τιμές του συστήματος. Όρισε τους κανόνες από την προκήρυξη.
              </p>
            )}
            {rules.inherited && (
              <p style={{ margin: "4px 0 0 0", fontSize: 13, color: "var(--muted)" }}>
                {rules.from ? `Δεν έχουν οριστεί ακόμα κανόνες για το ${sn(year)}· ισχύουν όσοι της σεζόν ${sn(rules.from)}.` : "Δεν έχουν οριστεί ακόμα κανόνες· ισχύουν οι αρχικοί."} Όρισέ τους όταν βγει η προκήρυξη.
              </p>
            )}
          </>
        ) : (
          <>
            <div className="row" style={{ marginTop: 10 }}>
              <div style={{ width: 150 }}>
                <label>Καλύτερα αποτελέσματα</label>
                <input type="number" min={1} value={d.bestOf} onChange={(e) => setRulesDraft({ ...d, bestOf: e.target.value })} />
              </div>
              <div style={{ width: 170 }}>
                <label title="+N πόντοι σε όποιον παίξει σε όλους τους γύρους του τουρνουά (0 = χωρίς μπόνους)">Μπόνους ολοκλήρωσης</label>
                <input type="number" min={0} max={5} step={1} value={d.completionBonus ?? 0} onChange={(e) => setRulesDraft({ ...d, completionBonus: e.target.value })} />
              </div>
              <div style={{ width: 300 }}>
                <label>Κανονισμός Βαθμολογίας</label>
                <select value={d.ruleset || "2026"} onChange={(e) => setRulesDraft({ ...d, ruleset: e.target.value })}>
                  <option value="2026">2026 (Γύροι 32/48)</option>
                  <option value="2027">2027 (Ελβετικό Τελικής Φάσης)</option>
                </select>
              </div>
              <div style={{ width: 170, alignSelf: "flex-end", paddingBottom: 10 }}>
                <label style={{ display: "inline-flex", gap: 6, alignItems: "center", cursor: "pointer" }}>
                  <input type="checkbox" checked={!!d.qualZones} onChange={(e) => setRulesDraft({ ...d, qualZones: e.target.checked })} /> Ζώνες πρόκρισης
                </label>
              </div>
              {d.qualZones && (
                <>
                  <div style={{ width: 170 }}>
                    <label>{d.ruleset === "2027" ? "Θέσεις με +0,5 έως θέση" : "Πρόκριση στους 32 έως θέση"}</label>
                    <input type="number" min={1} value={d.cutoffR32} onChange={(e) => setRulesDraft({ ...d, cutoffR32: e.target.value })} />
                  </div>
                  <div style={{ width: 170 }}>
                    <label>{d.ruleset === "2027" ? "Θέσεις πρόκρισης έως θέση" : "Πρόκριση στους 48 έως θέση"}</label>
                    <input type="number" min={1} value={d.cutoffR48} onChange={(e) => setRulesDraft({ ...d, cutoffR48: e.target.value })} />
                  </div>
                </>
              )}
            </div>
            {feedsElo && isSuper && (
              <div className="row" style={{ marginTop: 6 }}>
                <div style={{ width: 150 }}>
                  <label>Βαρύτητα ELO</label>
                  <input type="number" min={ELO_WEIGHT_MIN} max={ELO_WEIGHT_MAX} step={0.05} value={d.eloWeight} onChange={(e) => setRulesDraft({ ...d, eloWeight: e.target.value })} />
                </div>
                <span style={{ fontSize: 13, color: "var(--muted)", alignSelf: "flex-end", paddingBottom: 10, maxWidth: 460 }}>
                  1 = κανονική. Κάθε αγώνας της σεζόν κινεί 4 × √N × βαρύτητα βαθμούς ELO. Οι νέες σεζόν της διοργάνωσης την παίρνουν από την πιο πρόσφατη.
                </span>
              </div>
            )}
            {!weightOk && <p className="field-warning">Βαρύτητα ELO από {ELO_WEIGHT_MIN} έως {ELO_WEIGHT_MAX}.</p>}
            <p style={{ fontSize: 13, color: "var(--muted)", margin: "6px 0 0 0" }}>
              Μπόνους ολοκλήρωσης: +N πόντοι στη Βαθμολογία σε όποιον παίξει σε όλους τους γύρους του τουρνουά (κανονικός αγώνας, bye ή νίκη με Α.Α.· όχι ήττα με Α.Α.). Μετράει στους πόντους, όχι στις νίκες ή στο ποσοστό. 0 = χωρίς μπόνους. Αλλαγή του αριθμού δεν χρειάζεται Recompute· αποτελέσματα γραμμένα πριν από το build 2026-12-07.03 το παίρνουν μετά από ένα Recompute Βαθμολογίας.
            </p>
            {!valid && <p className="field-warning">{Number(d.completionBonus || 0) < 0 || Number(d.completionBonus || 0) > 5 || !Number.isInteger(Number(d.completionBonus || 0)) ? "Μπόνους ολοκλήρωσης: ακέραιος από 0 έως 5." : d.qualZones ? "Ακέραιοι ≥ 1, και η θέση για τους 48 όχι μικρότερη από τη θέση για τους 32." : "Ακέραιος ≥ 1."}</p>}
            {d.qualZones && <p style={{ fontSize: 13, color: "var(--muted)", margin: "6px 0 0 0" }}>{d.ruleset === "2027"
              ? "Με ζώνες πρόκρισης η Βαθμολογία χρωματίζει τις θέσεις: 1η Παίκτης της Χρονιάς, μετά πρόκριση με +0,5 στο Ελβετικό και πρόκριση στην Τελική Φάση (Προκήρυξη 2027)."
              : "Με ζώνες πρόκρισης η Βαθμολογία χρωματίζει τις θέσεις: 1η Παίκτης της Χρονιάς, μετά πρόκριση στους 32 και στους 48 (κανόνας της Τελικής Φάσης της Ομοσπονδίας)."}</p>}
            <p style={{ fontSize: 13, color: "var(--muted)", margin: "6px 0 0 0" }}>
              Κανονισμός 2027 (Προκήρυξη 2027, άρθρο 17): σε ίσους βαθμούς 1) ποσοστό νικών σε όλα, 2) ποσοστό στα καλύτερα, 3) σύνολο βαθμών, 4) μεταξύ τους· σε πλήρη ισοβαθμία μπαράζ για την 1η και την τελευταία θέση πρόκρισης, κλήρωση για τις άλλες θέσεις πρόκρισης (καταχώριση από τη σελίδα Βαθμολογίας). Ο κανονισμός 2026 κρατά τη σειρά που ίσχυε.
            </p>
            <p style={{ fontSize: 13, color: "var(--muted)", margin: "8px 0 0 0" }}>
              Αφορά μόνο τη σεζόν {sn(year)}. Οι άλλες σεζόν δεν αλλάζουν. Δεν χρειάζεται Recompute: η Βαθμολογία υπολογίζεται αμέσως με τους νέους κανόνες.
            </p>
            <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
              <button className="btn-secondary" onClick={() => setRulesDraft(null)}>Άκυρο</button>
              <button className="btn-primary" disabled={!valid || !weightOk} onClick={saveSeasonRules}>Αποθήκευση</button>
            </div>
          </>
        )}
      </div>
    );
  }

  async function saveSeasonRules() {
    if (!rulesDraft) return;
    const year = rulesDraft.year;
    // Without zones the cut-offs are kept as they were (not shown, not used).
    const next = {
      bestOf: Number(rulesDraft.bestOf),
      cutoffR32: Number(rulesDraft.cutoffR32),
      cutoffR48: Number(rulesDraft.cutoffR48),
      qualZones: !!rulesDraft.qualZones,
      setAt: new Date().toISOString(),
    };
    // ELO weight: kept only when it is not ×1 (same rule as storedRules).
    const prevWeight = eloWeightOf(sysState, year);
    const newWeight = cleanEloWeight(rulesDraft.eloWeight ?? prevWeight);
    if (newWeight !== 1) next.eloWeight = newWeight;
    // Completion bonus (2026-12-07.03): kept only when > 0 (storedRules).
    const bonus = cleanCompletionBonus(rulesDraft.completionBonus);
    if (bonus > 0) next.completionBonus = bonus;
    // Standings ruleset (2026-12-11.02): kept only when it is not "2026".
    if (rulesetOf(rulesDraft) !== "2026") next.ruleset = rulesetOf(rulesDraft);
    // Pin the rules of every earlier season that is still only inheriting,
    // so that rules set for this season can never change a past one.
    const all = { ...(sysState.seasonRules || {}) };
    let years = [];
    try {
      years = await listSeasonYearsStrict();
    } catch {
      reportSaveFailure("Κανόνες σεζόν — η λίστα σεζόν δεν διαβάστηκε· οι κανόνες δεν αποθηκεύτηκαν");
      return;
    }
    const ruleComp = seasonCompetitionId(sysState, year);
    years.filter((y) => y < year && !all[String(y)] && seasonCompetitionId(sysState, y) === ruleComp).forEach((y) => {
      all[String(y)] = storedRules(rulesForSeason({ ...sysState, seasonRules: all }, y), next.setAt);
    });
    all[String(year)] = next;
    if (await saveSysState({ seasonRules: all })) {
      setSysState((st) => ({ ...st, seasonRules: all }));
      setRulesDraft(null);
      showToast(newWeight !== prevWeight
        ? `Οι κανόνες της σεζόν ${sn(year)} αποθηκεύτηκαν. Η βαρύτητα ELO άλλαξε: αν η σεζόν έχει ήδη αγώνες, τρέξε Recompute ELO.`
        : `Οι κανόνες της σεζόν ${sn(year)} αποθηκεύτηκαν.`);
    } else {
      reportSaveFailure(`Κανόνες σεζόν ${sn(year)} — δεν αποθηκεύτηκαν`);
    }
  }
  /** Ruleset 2027 (2026-12-11.02): stores (keys = final order) or removes
   * (keys = null) the play-off / draw result of a tied group in
   * sys-state.seasonTieOrder — built from a strict read of sys-state, so a
   * result entered meanwhile by another admin is kept. Super-admin only. */
  async function saveSeasonTieOrder(seasonId, group, keys) {
    if (!isSuper || seasonLocked(sysState, seasonId)) return;
    setTieOrderBusy(true);
    try {
      let cur;
      try {
        cur = (await fetchTournamentDataStrict(SYS_STATE_ID)) || {};
      } catch {
        reportSaveFailure(`Μπαράζ/κλήρωση σεζόν ${sn(seasonId)} — οι ρυθμίσεις δεν διαβάστηκαν· τίποτα δεν αποθηκεύτηκε`);
        return;
      }
      const all = keys
        ? withTieOrder(cur.seasonTieOrder, seasonId, keys, group.method)
        : withoutTieOrder(cur.seasonTieOrder, seasonId, group.keys);
      if (await saveSysState({ seasonTieOrder: all })) {
        setSysState((st) => ({ ...st, seasonTieOrder: all }));
        setTieOrderEdit(null);
        showToast(keys ? `Η σειρά των θέσεων ${group.from}–${group.to} αποθηκεύτηκε.` : group.from ? `Η καταχώριση για τις θέσεις ${group.from}–${group.to} αναιρέθηκε.` : "Η παλιά καταχώριση διαγράφηκε.");
      } else {
        reportSaveFailure(`Μπαράζ/κλήρωση σεζόν ${sn(seasonId)} — δεν αποθηκεύτηκε`);
      }
    } finally {
      setTieOrderBusy(false);
    }
  }
  // #endregion Σεζόν & ημερολόγιο

  // #region Βοηθητικά οθονών: επιστροφή σε παίκτη, tab «Στοιχεία» τουρνουά
  /** Way back to the player card the tournament was opened from. */
  function renderBackToPlayer() {
    if (!tournamentReturnPlayer || !registry.players[tournamentReturnPlayer]) return null;
    return (
      <div style={{ marginBottom: 12 }}>
        <button className="btn-secondary" onClick={backToPlayer}>
          <ArrowLeft size={15} /> Πίσω στον παίκτη ({registry.players[tournamentReturnPlayer].name})
        </button>
      </div>
    );
  }

  /** The "Στοιχεία" tab: everything about the tournament in one place —
   * what it is, where it counts, and (admin) the actions on it. */
  function renderTournamentDetailsTab() {
    const comps = competitionsFrom(sysState);
    const comp = comps.find((c) => c.id === competitionId);
    const matchesPlayed = history.reduce((n, h) => n + h.pairs.filter((p) => p.result).length, 0);
    const counts = countsTowardRatings({ isOfficial, competitionId });
    const rows = [
      ["Όνομα", tournamentName || "—"],
      ["Ημερομηνία", createdAt ? formatDate(createdAt) : "—"],
      ["Σεζόν", sn(seasonYear)],
      ["Διοργάνωση", comp ? `${comp.name} — ${COMPETITION_LEVEL_LABEL[comp.level] || comp.level}` : competitionName(comps, competitionId)],
      ["Σύλλογος της διοργάνωσης", (() => { const c = competitionById(competitionId); return c && c.ownerClubId ? clubDisplay(sysState, c.ownerClubId, "—") : "—"; })()],
      ["Κατάσταση", phase === "finished" ? "Ολοκληρώθηκε" : koData ? `Σε εξέλιξη — ${koRoundName(round)}` : totalRounds ? `Σε εξέλιξη — γύρος ${round} από ${totalRounds}` : `Σε εξέλιξη — γύρος ${round}`],
      // 2026-12-08.02: the format, and for a knockout the length per round.
      ["Μορφή", koData ? L.koBracketN(knockout.size) : eliminateAfterLosses ? "Ελβετικό με αποκλεισμό" : "Ελβετικό"],
      ...(koData ? [
        ["Γύροι", `${knockout.rounds} + μικρός τελικός`],
        [L.koLengths, Array.from({ length: knockout.rounds }, (_, i) => i + 1).map((r) => `${koRoundName(r)}: ${lengthOfRound(knockout, r)}`).concat(`${koRoundName(knockout.rounds, true)}: ${lengthOfRound(knockout, knockout.rounds, true)}`).join(" · ")],
      ] : [
        ["Γύροι", totalRounds || "μέχρι να μείνει ένας"],
        ...(eliminateAfterLosses ? [["Αποκλεισμός", `μετά από ${eliminateAfterLosses} ${eliminateAfterLosses === 1 ? "ήττα" : "ήττες"}`]] : []),
        ["Μήκος αγώνα", `${matchLength} πόντοι`],
      ]),
      ["Παίκτες", players.length],
      ["Αγώνες με αποτέλεσμα", matchesPlayed],
      ["Επίσημο", isOfficial ? "Ναι (Official League day)" : "Όχι (δοκιμαστικό)"],
      ["Μετράει στην ELO", counts ? "Ναι" : isOfficial ? "Όχι — η διοργάνωση δεν μετράει στην ELO της Ομοσπονδίας" : "Όχι — δεν είναι επίσημο"],
      ["Μετράει στη Βαθμολογία σεζόν", countsTowardStandings({ isOfficial, competitionId }) ? "Ναι" : isOfficial ? "Όχι — η διοργάνωση δεν έχει Βαθμολογία σεζόν" : "Όχι — δεν είναι επίσημο"],
    ];
    return (
      <div className="details-tab">
        {isAdmin && seasonLocked(sysState, seasonYear) && (
          <div className="card details-card" style={{ borderLeft: "4px solid #9a5b00" }}>
            <strong>Η σεζόν {sn(seasonYear)} είναι κλειδωμένη 🔒</strong>
            {lockOverrideId === tournamentId ? (
              <p style={{ fontSize: 13, margin: "6px 0 0 0" }}>Επιτρέπονται αλλαγές σε αυτό το τουρνουά μέχρι να ανοίξεις άλλο. Μετά από αλλαγή, τρέξε Recompute.</p>
            ) : (
              <>
                <p style={{ fontSize: 13, color: "var(--muted)", margin: "6px 0 8px 0" }}>Τα αποτελέσματα και τα στοιχεία του προστατεύονται. Για διόρθωση λάθους, ξεκλείδωσε τις αλλαγές μόνο για αυτό το τουρνουά.</p>
                {!lockAction && (
                  <button className="btn-secondary" onClick={() => { setLockAction({ kind: "tournament", year: seasonYear }); setLockTyped(""); }}>
                    Ξεκλείδωμα αλλαγών σε αυτό το τουρνουά…
                  </button>
                )}
                {renderLockPrompt("tournament", seasonYear, "Οι αλλαγές θα επιτρέπονται μόνο σε αυτό το τουρνουά και μόνο μέχρι να ανοίξεις άλλο.")}
              </>
            )}
          </div>
        )}
        {!metaEdit && (
          <div className="card details-card">
            <div className="details-head">
              <strong>Στοιχεία τουρνουά</strong>
              {isAdmin && (
                <button className="btn-secondary" onClick={() => tournamentEditable() && startMetaEdit()}>
                  <Pencil size={14} /> Αλλαγή στοιχείων
                </button>
              )}
            </div>
            <dl className="details-list">
              {rows.map(([k, v]) => (
                <React.Fragment key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </React.Fragment>
              ))}
            </dl>
          </div>
        )}

        {isAdmin && metaEdit && (
          <div className="card details-card">
            <strong>Αλλαγή στοιχείων</strong>
            <div className="row" style={{ marginTop: 10 }}>
              <div style={{ width: 160 }}>
                <label>Ημερομηνία</label>
                <input
                  type="date"
                  value={metaEdit.date}
                  onChange={(e) => {
                    if (!e.target.value) return;
                    setMetaEdit({ ...metaEdit, date: e.target.value });
                  }}
                />
              </div>
              <div style={{ width: 160 }}>
                <label>Σεζόν</label>
                {renderSeasonSelect(metaEdit.competitionId, metaEdit.seasonYear, (v) => setMetaEdit({ ...metaEdit, seasonYear: v }))}
              </div>
              <div style={{ width: 220 }}>
                <label>Διοργάνωση</label>
                <select
                  value={metaEdit.competitionId}
                  onChange={(e) => setMetaEdit({ ...metaEdit, competitionId: e.target.value, seasonYear: currentSeasonId(sysState, e.target.value, controlSeasons) })}
                  style={{ width: "100%", fontFamily: "'Source Sans 3', sans-serif", fontSize: 15, padding: "9px 12px", border: "1px solid var(--border)", borderRadius: 7, background: "#fff" }}
                >
                  {comps.map((c) => (
                    <option key={c.id} value={c.id}>{competitionLabel(sysState, c)}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Σύλλογος της διοργάνωσης</label>
                <div style={{ padding: "9px 0", fontSize: 15, color: "var(--muted)" }}>
                  {(() => {
                    const c = competitionById(metaEdit.competitionId);
                    return c && c.ownerClubId ? clubDisplay(sysState, c.ownerClubId, "—") : "—";
                  })()}
                </div>
              </div>
            </div>
            {isOfficial && (phase === "finished" || history.length > 0) && (
              <p style={{ fontSize: 13, color: "var(--muted)", margin: "8px 0 0 0" }}>
                Το τουρνουά μετράει ήδη σε ELO/Βαθμολογία. Αν αλλάξεις ημερομηνία, σεζόν ή διοργάνωση, τρέξε μετά Recompute.
              </p>
            )}
            <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
              <button className="btn-secondary" onClick={() => setMetaEdit(null)}>Άκυρο</button>
              <button className="btn-primary" onClick={saveTournamentMeta}>Αποθήκευση</button>
            </div>
          </div>
        )}

        {isAdmin && (
          <div className="card details-card">
            <strong>Επίσημο τουρνουά</strong>
            <p style={{ fontSize: 13, color: "var(--muted)", margin: "6px 0 10px 0" }}>
              Μόνο τα επίσημα τουρνουά μετράνε στο Recompute ELO και Βαθμολογίας. Η αλλαγή ζητά επιβεβαίωση.
            </p>
            <button className="btn-secondary" onClick={() => tournamentEditable() && setConfirmingOfficial(true)}>
              {isOfficial ? <Check size={14} color="var(--win)" /> : <X size={14} />} {isOfficial ? "Επίσημο — κάνε το δοκιμαστικό" : "Δοκιμαστικό — κάνε το επίσημο"}
            </button>
          </div>
        )}

        {isAdmin && !mayTrashTournament && (
          <div className="card details-card">
            <strong>Μετακίνηση στον κάδο</strong>
            <p className="cal-note" style={{ marginTop: 8 }}>Το τουρνουά είναι επίσημο και ολοκληρωμένο, οπότε μετράει στη Βαθμολογία (και ίσως στην ELO). Για να μεταφερθεί στον κάδο, ζήτησέ το από τον υπερ-διαχειριστή.</p>
          </div>
        )}
        {mayTrashTournament && (
          <div className="card details-card">
            <strong>Μετακίνηση στον κάδο</strong>
            {!isSuper && <p className="cal-note" style={{ marginTop: 6 }}>Η επαναφορά από τον κάδο γίνεται από τον υπερ-διαχειριστή.</p>}
            <div style={{ marginTop: 10 }}>
              <MoveToTrashControl
                confirming={confirmingDelete}
                onStart={() => tournamentEditable() && setConfirmingDelete(true)}
                onCancel={() => setConfirmingDelete(false)}
                onConfirm={confirmDeleteTournament}
                isOfficial={isOfficial}
                name={tournamentName}
                playersCount={players.length}
                matchesCount={matchesPlayed}
                busy={trashBusy}
              />
            </div>
          </div>
        )}
      </div>
    );
  }
  // #endregion Βοηθητικά οθονών: επιστροφή σε παίκτη, tab «Στοιχεία» τουρνουά

  /* ---------------------------------------------------------------------- */
  /* Render                                                                 */
  /* ---------------------------------------------------------------------- */

  return (
    <LangContext.Provider value={L}>
    <div className="app">
      {/* #region Στυλ (CSS) */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Literata:opsz,wght@7..72,500;7..72,600;7..72,700&family=Source+Sans+3:wght@400;500;600;700&display=swap');

        :root {
          /* 2026-11-09.02: νέο ύφος (canvas «Οπτική ανανέωση») */
          --bg: #F6F2EA;
          --surface: #FFFDF9;
          --ink: #1D1A17;
          --muted: #5E5650;
          --accent: #7B1E2B;
          --accent-soft: #F3E6E3;
          --border: #E3DACB;
          --win: #1F5C34;
          --loss: #7A3B3B;
        }
        * { box-sizing: border-box; }
        .app { background: var(--bg); color: var(--ink); font-family: 'Source Sans 3', system-ui, sans-serif; min-height: 100%; width: 100%; }
        /* Σ4: background — the «board blueprint» drawing, very faint, fixed behind
           everything (a fixed layer, not background-attachment, so it also works on
           iPhone). Intensity = the opacity below. */
        body { background: var(--bg); margin: 0; }
        .app { position: relative; isolation: isolate; }
        .app::before { content: ""; position: fixed; inset: 0; z-index: -1; pointer-events: none; background: url('/bg-blueprint.webp') center / cover no-repeat; opacity: 0.12; }
        @media print { .app::before { display: none; } }

        .topbar { display: flex; justify-content: space-between; align-items: center; padding: 14px 28px; border-bottom: 1px solid var(--border); }
        .brand { display: flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 700; letter-spacing: 0.02em; color: var(--accent); }
        .role-toggle { display: flex; gap: 2px; background: var(--surface); border: 1px solid var(--border); border-radius: 20px; padding: 3px; }

        .modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.4); display: flex; align-items: center; justify-content: center; z-index: 200; }
        .modal-card { background: var(--surface); border-radius: 12px; padding: 24px; width: 320px; max-width: 90vw; box-shadow: 0 12px 32px rgba(0,0,0,0.25); }
        .role-btn { border: none; background: none; padding: 6px 12px; border-radius: 17px; font-size: 12px; font-weight: 600; color: var(--muted); }
        .role-btn.active { background: var(--accent); color: #fff; }

        .header { padding: 24px 28px 0 28px; }
        .eyebrow { font-size: 13px; color: var(--muted); margin: 0 0 4px 0; }
        h1 { font-family: 'Literata', Georgia, serif; font-weight: 700; font-size: 34px; margin: 0; line-height: 1.12; }
        .round-tag { font-family: 'Literata', Georgia, serif; font-size: 16px; color: var(--accent); }
        .points-strip { display: flex; margin: 18px 0 0 0; height: 22px; overflow: hidden; }
        .point { width: 16px; height: 0; border-left: 8px solid transparent; border-right: 8px solid transparent; margin-right: 1px; flex-shrink: 0; }
        .point.down.a { border-top: 22px solid var(--accent); }
        .point.down.b { border-top: 22px solid var(--ink); opacity: 0.5; }
        .point.up.a { border-bottom: 22px solid var(--accent); }
        .point.up.b { border-bottom: 22px solid var(--ink); opacity: 0.5; }

        .content { padding: 24px 28px 60px 28px; max-width: 1180px; margin: 0 auto; }
        .card { background: var(--surface); border: 1px solid var(--border); border-radius: 14px; padding: 22px; margin-bottom: 16px; }

        label { font-size: 13px; color: var(--muted); display: block; margin-bottom: 6px; }
        input[type="text"], input[type="number"], input[type="date"] {
          font-family: 'Source Sans 3', sans-serif; font-size: 15px; padding: 9px 12px;
          border: 1px solid var(--border); border-radius: 7px; background: #fff; color: var(--ink); width: 100%;
        }
        textarea {
          font-family: 'Source Sans 3', sans-serif; font-size: 14px; padding: 9px 12px;
          border: 1px solid var(--border); border-radius: 7px; background: #fff; color: var(--ink); width: 100%; resize: vertical;
        }
        input:focus, textarea:focus { outline: 2px solid var(--accent); outline-offset: 1px; }

        .row { display: flex; gap: 10px; align-items: flex-end; }
        .field { flex: 1; }

        button {
          font-family: 'Source Sans 3', sans-serif; font-weight: 600; font-size: 14px; border-radius: 7px;
          border: 1px solid transparent; padding: 10px 16px; cursor: pointer; display: inline-flex; align-items: center; gap: 6px;
          transition: transform 0.08s ease, opacity 0.15s ease;
        }
        button:active { transform: scale(0.98); }
        button:disabled { opacity: 0.4; cursor: not-allowed; }
        .btn-primary { background: var(--accent); color: #fff; }
        .btn-primary:hover:not(:disabled) { opacity: 0.9; }
        .btn-secondary { background: var(--surface); color: var(--ink); border-color: var(--border); }
        .btn-secondary:hover:not(:disabled) { background: var(--accent-soft); }
        .btn-ghost { background: transparent; color: var(--muted); border: none; padding: 4px 6px; font-size: 13px; }
        .btn-ghost:hover { color: var(--accent); }

        .player-list { display: flex; flex-direction: column; gap: 8px; margin-top: 14px; }
        .player-chip { display: flex; align-items: center; justify-content: space-between; padding: 9px 12px; background: #fff; border: 1px solid var(--border); border-radius: 7px; font-size: 15px; }

        .tabs { display: flex; gap: 4px; margin-bottom: 18px; border-bottom: 1px solid var(--border); }
        .tab { background: none; border: none; padding: 10px 4px; margin-right: 18px; font-size: 15px; font-weight: 600; color: var(--muted); border-bottom: 2px solid transparent; border-radius: 0; }
        .tab.active { color: var(--accent); border-bottom-color: var(--accent); }
        .tab:hover:not(.active) { color: var(--ink); }

        .bye-card { background: var(--accent-soft); border: 1px solid var(--border); border-radius: 10px; padding: 14px 18px; margin-bottom: 14px; font-size: 14px; display: flex; align-items: center; gap: 10px; }

        .round-pills { display: flex; gap: 6px; margin-bottom: 16px; flex-wrap: wrap; }
        .round-pill { background: var(--surface); border: 1px solid var(--border); color: var(--muted); padding: 6px 13px; border-radius: 20px; font-size: 13px; font-weight: 600; }
        .round-pill.active { background: var(--accent); color: #fff; border-color: var(--accent); }
        .round-pill:hover:not(.active) { background: var(--accent-soft); color: var(--ink); }
        .live-toggle { display: flex; align-items: center; gap: 8px; font-size: 13px; color: var(--muted); margin-bottom: 14px; cursor: pointer; }
        .live-toggle input { width: 15px; height: 15px; accent-color: var(--accent); cursor: pointer; }
        .membership-row { display: flex; align-items: center; gap: 8px; margin-bottom: 6px; font-size: 13px; }
        .membership-row select { font-family: 'Source Sans 3', sans-serif; font-size: 13px; padding: 5px 8px; border: 1px solid var(--border); border-radius: 6px; background: #fff; }
        .needs-info-badge { font-size: 11px; font-weight: 700; color: var(--accent); }

        .qual-legend { display: flex; flex-direction: column; align-items: flex-start; gap: 6px; margin-bottom: 16px; }
        .qual-row { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; flex-wrap: nowrap; padding: 8px 14px; border-radius: 6px; color: #000; font-weight: 500; width: fit-content; max-width: 100%; box-sizing: border-box; }
        .qual-row.qual-tier1 { background: #00FFFF; }
        .qual-row.qual-tier2 { background: #FF00FF; }
        .qual-row.qual-tier3 { background: #00FF00; }
        tr.qual-tier1 td { background: #00FFFF; color: #000; }
        tr.qual-tier2 td { background: #FF00FF; color: #000; }
        tr.qual-tier3 td { background: #00FF00; color: #000; }
        .th-sub { font-weight: 400; font-size: 10px; color: var(--muted); text-transform: none; }
        /* σύλλογος κάτω από το όνομα: width 0 + min-width 100% = δεν φαρδαίνει ποτέ τη στήλη (κόβεται με …) */
        .elo-club { font-size: 12px; font-weight: 400; color: var(--muted); line-height: 1.25; margin: 0; width: 0; min-width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .tie-mark { display: inline-flex; align-items: center; justify-content: center; width: 14px; height: 14px; border-radius: 50%; background: var(--border); color: var(--muted); font-size: 10px; font-weight: 700; line-height: 1; margin-left: 4px; vertical-align: middle; position: relative; top: -1px; cursor: help; }
        .tie-explain { font-size: 13px; color: var(--ink); padding: 0 0 8px 0; margin-bottom: 4px; border-bottom: 1px solid var(--border); }
        .tie-explain p { margin: 0 0 2px 0; }
        .crit-notice { flex: 1; min-width: 0; }
        .crit-notice p { margin: 0; }
        .crit-notice p + p, .crit-notice .crit-defs + p { margin-top: 6px; }
        .crit-more { border: none; background: none; padding: 0; font: inherit; font-weight: 600; color: var(--ink); cursor: pointer; white-space: nowrap; }
        .crit-defs { margin: 6px 0 0 0; padding-left: 18px; }
        .crit-defs li { margin: 3px 0; }
        .st-live { display: flex; align-items: center; gap: 6px; font-size: 12.5px; color: var(--muted); margin: -4px 2px 10px 2px; }
        .st-live-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--accent); flex-shrink: 0; animation: st-live-pulse 2s ease-in-out infinite; }
        @keyframes st-live-pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }
        @media (prefers-reduced-motion: reduce) { .st-live-dot { animation: none; } }
        .elo-club-dot { display: inline-block; width: 8px; height: 8px; border-radius: 50%; margin-right: 6px; vertical-align: middle; position: relative; top: -1px; }
        .entry-breakdown { display: flex; gap: 10px; align-items: center; font-size: 12px; color: var(--muted); }
        .entry-breakdown strong { color: var(--ink); font-size: 13px; }
        .entry-breakdown .st-bonus { color: var(--muted); font-weight: 400; font-style: italic; }
        .st-tiegroup td { background: var(--accent-soft); font-size: 13px; padding: 6px 14px !important; }
        .st-tiegroup-actions { display: inline-flex; gap: 6px; margin-left: 10px; vertical-align: middle; }

        .finance-summary { display: flex; gap: 12px; margin-bottom: 16px; flex-wrap: wrap; }
        .finance-stat { flex: 1; min-width: 120px; background: var(--surface); border: 1px solid var(--border); border-radius: 10px; padding: 14px 16px; }
        .finance-stat-label { display: block; font-size: 12px; color: var(--muted); margin-bottom: 4px; }
        .finance-stat-value { font-family: 'Literata', Georgia, serif; font-size: 22px; color: var(--accent); }
        .finance-row { display: flex; justify-content: space-between; align-items: center; padding: 8px 0; border-bottom: 1px solid var(--border); font-size: 14px; }
        .finance-row:last-child { border-bottom: none; }
        .prize-badge { display: inline-block; font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 20px; background: var(--accent-soft); color: var(--accent); margin-right: 8px; }
        .prize-badge.win { background: var(--win); color: #fff; }
        .prize-badge.side { background: var(--border); color: var(--ink); }
        .winners-columns { display: grid; grid-template-columns: 1fr 1fr; gap: 28px; }
        .winners-col-label { font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; color: var(--muted); margin: 0 0 8px 0; }
        @media (max-width: 600px) { .winners-columns { grid-template-columns: 1fr; } }

        .wins-highlight { display: inline-block; min-width: 26px; font-family: 'Literata', Georgia, serif; font-weight: 700; font-size: 16px; color: var(--accent); background: var(--accent-soft); border-radius: 6px; padding: 2px 8px; }
        .buchholz-header { color: var(--muted); font-weight: 400; }
        .buchholz-cell { color: var(--muted); font-size: 13px; }
        .crit-col { background: var(--bg); padding-left: 6px; padding-right: 6px; }
        .crit-col.crit-first { border-left: 1px solid var(--border); }
        .crit-col.crit-last { border-right: 1px solid var(--border); }
        .crit-group { background: var(--bg); border: 1px solid var(--border); border-bottom: none; text-align: center; font-size: 11px; font-weight: 700; color: var(--muted); text-transform: none; letter-spacing: 0.02em; }
        .crit-decided { color: var(--accent); font-weight: 500; }
        .rounds-seq { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; white-space: nowrap; font-size: 14px; font-weight: 700; }
        .rounds-seq .round-cell { display: inline-block; width: 1.6em; text-align: left; font-size: inherit; }
        .rounds-seq .round-cell.bye { font-size: inherit; }
        .withdrawn-note { display: block; font-size: 12px; color: var(--muted); font-weight: 400; }
        .std-row-out td { color: var(--muted); }
        .std-row-out .wins-highlight, .std-row-out .round-cell { opacity: 0.6; }
        .elim-note { color: var(--accent); }

        .delete-control { display: flex; justify-content: flex-end; margin-bottom: 12px; }
        .recompute-panel { display: flex; justify-content: space-between; align-items: center; gap: 16px; background: var(--surface); border: 1px solid var(--border); border-radius: 8px; padding: 14px 18px; margin-bottom: 20px; flex-wrap: wrap; }
        .delete-confirm { display: flex; justify-content: space-between; align-items: center; gap: 12px; background: var(--accent-soft); border: 1px solid var(--accent); border-radius: 8px; padding: 12px 16px; margin-bottom: 16px; font-size: 14px; flex-wrap: wrap; }

        .name-dropdown { position: absolute; top: calc(100% + 4px); left: 0; right: 0; max-height: 220px; overflow-y: auto; background: #fff; border: 1px solid var(--border); border-radius: 7px; box-shadow: 0 6px 16px rgba(0,0,0,0.12); z-index: 20; }
        .name-dropdown-option { padding: 8px 12px; font-size: 14px; cursor: pointer; }
        .name-dropdown-option:hover { background: var(--accent-soft); }

        .match-card { padding: 18px 22px; }

        /* Compact pairings grid — dense, scan-friendly view for big-screen
           display during the live tournament day, and for the archive. */
        .pairings-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 8px; margin-top: 4px; }
        .match-compact { border: 1px solid var(--border); border-left: 5px solid var(--border); border-radius: 7px; background: var(--surface); padding: 8px 14px; }
        .match-compact.decided { border-left-color: var(--win); }
        .match-compact.clickable { cursor: pointer; }
        .match-compact.clickable:hover { background: var(--accent-soft); }
        .match-compact-num { font-size: 11px; font-weight: 700; color: var(--muted); letter-spacing: 0.03em; margin-bottom: 2px; }
        .match-row-name { display: flex; justify-content: space-between; align-items: center; padding: 3px 0; font-size: 16px; font-weight: 700; color: var(--ink); }
        .match-row-score { font-family: 'Literata', Georgia, serif; font-size: 15px; font-weight: 700; min-width: 18px; text-align: right; color: var(--muted); }
        .match-row-name.winner .match-row-score { color: var(--win); }
        .match-row-name.loser .match-row-score { color: var(--loss); }
        .match-row-name.winner { color: var(--win); background: rgba(31, 92, 52, 0.14); border-radius: 5px; padding: 4px 8px; margin: 2px -4px; }
        .match-row-name.loser { color: var(--loss); opacity: 0.8; }
        .match-row-tag { font-size: 11px; font-weight: 700; color: var(--muted); text-transform: uppercase; letter-spacing: 0.03em; }
        .match-expand { margin-top: 8px; border-top: 1px dashed var(--border); padding-top: 8px; }
        .match-names { display: flex; align-items: center; justify-content: center; gap: 16px; margin-bottom: 4px; }
        .match-name {
          font-family: 'Literata', Georgia, serif; font-weight: 700; font-size: 20px; text-align: center; flex: 1;
          padding: 6px 10px; border-radius: 6px; background: rgba(255,255,255,0.5);
        }
        .match-name.winner { color: var(--accent); background: var(--accent-soft); }
        .match-name.loser { color: var(--muted); }
        .match-vs { color: var(--muted); font-size: 12px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em; }

        .win-prob { margin: 6px 0 12px 0; }
        .win-prob-bar { height: 8px; border-radius: 4px; background: var(--accent-soft); overflow: hidden; }
        .win-prob-fill { height: 100%; background: var(--accent); border-radius: 4px 0 0 4px; transition: width 0.2s ease; }
        .win-prob-labels { display: flex; justify-content: space-between; font-size: 11px; color: var(--muted); margin-top: 4px; font-weight: 600; }
        .win-prob-headline { font-size: 13px; margin: 0 0 6px 0; color: var(--ink); }
        .win-prob-pct { color: var(--accent); font-weight: 700; }

        .elo-snapshot { display: flex; gap: 10px; flex-wrap: wrap; margin-bottom: 16px; }
        .elo-snapshot-stat { flex: 1; min-width: 90px; background: var(--surface); border: 1px solid var(--border); border-radius: 10px; padding: 10px 12px; }
        .history-table { display: flex; flex-direction: column; gap: 2px; }
        .history-row { display: flex; justify-content: space-between; font-size: 13px; padding: 6px 4px; border-bottom: 1px solid var(--border); }
        .history-row:last-child { border-bottom: none; }

        .detail-tabs { display: flex; gap: 4px; margin-bottom: 16px; border-bottom: 1px solid var(--border); }
        .detail-tab { padding: 8px 16px; font-size: 13px; font-weight: 600; color: var(--muted); background: none; border: none; border-bottom: 2px solid transparent; cursor: pointer; }
        .detail-tab.active { color: var(--accent); border-bottom-color: var(--accent); }
        .detail-tab:hover:not(.active) { color: var(--ink); }

        .trend-chart-title { font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; color: var(--muted); margin: 0 0 6px 0; }
        .trend-charts-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-bottom: 10px; }
        .trend-chart-card { background: var(--surface); border: 1px solid var(--border); border-radius: 10px; padding: 14px 16px; }
        .axis-chart-svg { width: 100%; height: 220px; display: block; }
        @media (max-width: 700px) { .trend-charts-grid { grid-template-columns: 1fr; } }

        .match-actions { display: flex; gap: 10px; margin-top: 14px; }
        .match-actions button { flex: 1; justify-content: center; }
        .retire-row { display: flex; justify-content: space-between; margin-top: 8px; }
        .result-line { display: flex; align-items: center; justify-content: space-between; margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--border); font-size: 14px; }
        .result-line.pending { color: var(--muted); font-style: italic; border-top: 1px solid var(--border); justify-content: center; }
        .result-text { display: flex; align-items: center; gap: 6px; }

        table { width: 100%; border-collapse: collapse; font-size: 14px; }
        th { text-align: left; color: var(--muted); font-weight: 600; font-size: 12px; padding: 8px 10px; border-bottom: 1px solid var(--border); }
        td { padding: 9px 10px; border-bottom: 1px solid var(--border); }
        tr:last-child td { border-bottom: none; }
        .rank { color: var(--muted); width: 32px; }
        .withdrawn-tag { font-size: 12px; color: var(--muted); display: flex; align-items: center; }
        .active-toggle { display: inline-flex; align-items: center; gap: 7px; cursor: pointer; }
        .active-toggle input { display: none; }
        .active-toggle-slider { position: relative; width: 30px; height: 16px; background: var(--border); border-radius: 10px; transition: background 0.15s ease; flex-shrink: 0; }
        .active-toggle-slider::before { content: ""; position: absolute; top: 2px; left: 2px; width: 12px; height: 12px; border-radius: 50%; background: #fff; transition: transform 0.15s ease; box-shadow: 0 1px 2px rgba(0,0,0,0.3); }
        .active-toggle input:checked + .active-toggle-slider { background: var(--win); }
        .active-toggle input:checked + .active-toggle-slider::before { transform: translateX(14px); }
        .active-toggle input:disabled + .active-toggle-slider { opacity: 0.45; cursor: not-allowed; }
        .active-toggle-label { font-size: 12px; font-weight: 700; color: var(--ink); }
        .round-cell { font-size: 15px; font-weight: 700; }
        .round-cell.win { color: var(--win); }
        .round-cell.loss { color: var(--loss); }
        .round-cell.bye { color: var(--muted); font-size: 11px; }
        .round-cell.muted { color: var(--border); }
        .standings-name { font-weight: 700; font-size: 15px; color: var(--ink); }

        .notice { display: flex; gap: 8px; align-items: flex-start; background: #fff; border: 1px solid var(--border); border-radius: 7px; padding: 10px 14px; font-size: 13px; color: var(--muted); margin-bottom: 16px; }
        .footer-actions { display: flex; gap: 10px; margin-top: 22px; flex-wrap: wrap; }

        .winner-banner { text-align: center; padding: 30px 20px; background: var(--surface); border: 1px solid var(--border); border-radius: 10px; margin-bottom: 20px; }
        .winner-banner .trophy { color: var(--accent); margin-bottom: 8px; }
        .winner-banner .name { font-family: 'Literata', Georgia, serif; font-size: 30px; margin: 6px 0 2px 0; }
        .winner-banner .sub { color: var(--muted); font-size: 14px; }

        .archive-row { display: flex; align-items: center; justify-content: space-between; padding: 8px 2px; border-bottom: 1px solid var(--border); cursor: pointer; }
        .archive-row:hover .archive-name { text-decoration: underline; }
        .archive-name { color: var(--accent); font-weight: 600; }
        .archive-meta { display: flex; align-items: center; gap: 12px; font-size: 13px; color: var(--muted); }
        .status-chip { font-size: 11px; font-weight: 700; padding: 3px 9px; border-radius: 20px; }
        .status-chip.live { background: var(--accent-soft); color: var(--accent); }
        .status-chip.done { background: #E7EBE4; color: var(--win); }
        .status-chip.test { background: var(--border); color: var(--muted); }
        .filters { display: flex; gap: 10px; margin-bottom: 16px; flex-wrap: wrap; }
        .filters .field { min-width: 150px; }
        .empty-state { text-align: center; color: var(--muted); padding: 30px 0; font-size: 14px; }

        .dashboard-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px; }
        .dashboard-card { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; background: var(--surface); border: 1px solid var(--border); border-radius: 12px; padding: 22px; text-align: left; color: var(--accent); cursor: pointer; transition: transform 0.12s ease, box-shadow 0.12s ease; }
        .dashboard-card:hover { transform: translateY(-2px); box-shadow: 0 8px 20px rgba(0,0,0,0.08); background: var(--accent-soft); }
        .dashboard-card-title { font-family: 'Literata', Georgia, serif; font-size: 19px; font-weight: 600; color: var(--ink); }
        .dashboard-card-desc { font-size: 13px; color: var(--muted); font-weight: 400; }

        .toast { position: fixed; top: 24px; left: 50%; transform: translateX(-50%); background: var(--ink); color: #fff; padding: 12px 20px; border-radius: 30px; font-size: 14px; font-weight: 600; display: flex; align-items: center; gap: 8px; box-shadow: 0 8px 24px rgba(0,0,0,0.25); z-index: 100; animation: toast-in 0.2s ease; }
        .save-failure-banner { position: fixed; bottom: 16px; left: 50%; transform: translateX(-50%); z-index: 1001; display: flex; gap: 10px; align-items: flex-start; width: min(720px, calc(100% - 24px)); background: #fff4f2; color: #7a1d12; border: 2px solid #c0392b; border-radius: 10px; padding: 12px 14px; font-size: 14px; box-shadow: 0 6px 24px rgba(0,0,0,0.18); }
        .history-link { background: none; border: none; padding: 0; font: inherit; color: var(--accent); text-decoration: underline; text-underline-offset: 2px; cursor: pointer; text-align: left; }
        .history-link:hover { color: var(--ink); }
        .control-section { padding: 16px 20px; margin-bottom: 16px; }
        .control-season { margin-top: 6px; }
        .control-tabs { flex-wrap: wrap; row-gap: 4px; }
        .lock-prompt { border: 1px solid #9a5b00; background: #fff8ec; border-radius: 8px; padding: 10px 12px; margin-top: 10px; }
        .close-steps { margin: 6px 0 0 0; padding-left: 20px; display: grid; gap: 8px; font-size: 14px; }
        .close-steps li.done { color: var(--win); }
        .ledger-table td.pos { color: var(--win); }
        .ledger-btn { padding: 4px 6px; }
        .status-chip.imported { background: #eef3fb; color: #2f5a8a; border: 1px solid #c9d8ec; }
        .layout-toggle { display: inline-flex; border: 1px solid var(--border); border-radius: 8px; overflow: hidden; margin: 0 0 14px 0; }
        .layout-toggle button { display: inline-flex; align-items: center; gap: 6px; padding: 7px 14px; border: none; background: var(--surface, #fff); color: var(--ink); font: inherit; font-size: 14px; cursor: pointer; }
        .layout-toggle button + button { border-left: 1px solid var(--border); }
        .layout-toggle button.active { background: var(--accent); color: #fff; font-weight: 600; }
        .layout-toggle.mini { margin: 0; }
        .xs-wrap { overflow: auto; max-height: 78vh; border: 1px solid var(--border); border-radius: 8px; background: #fff; }
        .xs-table { border-collapse: collapse; font-size: 12px; font-family: Arial, sans-serif; }
        .xs-table th { position: sticky; top: 0; background: #f3f3f3; color: #666; font-weight: 500; border: 1px solid #ddd; padding: 2px 4px; z-index: 1; }
        .xs-table tbody th { position: sticky; left: 0; z-index: 1; text-align: right; min-width: 28px; }
        .xs-table .xs-corner { left: 0; z-index: 2; }
        .xs-table td { border: 1px solid #e6e6e6; padding: 2px 5px; white-space: nowrap; height: 20px; color: #222; }
        .xs-table td.b { font-weight: 700; }
        .xs-table td.mark { background: #ffe8a3; }
        .bt-wrap { overflow: auto; max-height: 78vh; border: 1px solid var(--border); border-radius: 10px; background: var(--surface, #fff); padding: 10px; }
        .bt-canvas { position: relative; }
        .bt-col-head { position: absolute; top: 0; font-size: 12px; font-weight: 700; color: var(--muted); text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .bt-lines { position: absolute; left: 0; top: 0; pointer-events: none; }
        .bt-lines path { fill: none; stroke: var(--border); stroke-width: 1.5; }
        .bt-lines path.on { stroke: var(--accent); stroke-width: 3; }
        .bt-box { position: absolute; border: 1px solid var(--border); border-radius: 7px; background: #fff; box-shadow: 0 1px 2px rgba(0,0,0,0.05); display: flex; flex-direction: column; justify-content: center; padding: 0 6px; }
        .bt-box.hl { border-color: var(--accent); box-shadow: 0 0 0 2px var(--accent-soft); }
        .bt-line { display: flex; align-items: center; gap: 5px; font-size: 12.5px; line-height: 21px; cursor: pointer; color: var(--muted); }
        .bt-line.win { color: var(--ink); font-weight: 700; }
        .bt-line.me .bt-name { background: var(--accent-soft); border-radius: 4px; padding: 0 3px; }
        .bt-name { flex: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .bt-tag { font-size: 10px; font-weight: 600; color: #2f5a8a; background: #eef3fb; border-radius: 4px; padding: 0 4px; line-height: 16px; }
        .bt-score { font-variant-numeric: tabular-nums; min-width: 26px; text-align: right; }
        .bt-no { position: absolute; top: -9px; right: 6px; font-size: 10px; color: var(--muted); background: #fff; padding: 0 3px; }
        /* 2026-12-08.03: knockout tree (components/KnockoutTree.jsx) */
        .bt-box.live { border-color: var(--accent); box-shadow: 0 0 0 2px var(--accent-soft); }
        .bt-box.waiting { background: #FBF8F3; box-shadow: none; border-style: dashed; }
        .bt-line.muted { cursor: default; font-style: italic; opacity: 0.75; }
        .bt-caption { position: absolute; font-size: 11.5px; font-weight: 700; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .bt-wrap.compact .bt-line { font-size: 12px; }
        .ko-tree-from { align-items: center; margin-bottom: 10px; }
        .ko-tree-from-label { margin-right: 2px; }
        .layout-toggle.mini button { padding: 3px 9px; font-size: 12px; }
        .pairings-list td { padding: 7px 8px; font-size: 15px; }
        .pairings-list .pl-name { width: 40%; }
        .pairings-list .pl-win { font-weight: 700; }
        .pairings-list .pl-lose { color: var(--muted); }
        .pairings-list .pl-score { text-align: center; white-space: nowrap; width: 110px; }
        .pl-score-btn { border: 1px dashed var(--border); background: transparent; border-radius: 6px; padding: 3px 10px; font: inherit; font-variant-numeric: tabular-nums; cursor: pointer; color: var(--ink); }
        .pl-score-btn:hover, .pl-score-btn.active { border-style: solid; border-color: var(--accent); background: var(--accent-soft); }
        .pairings-list tr.pl-edit > td { background: var(--accent-soft); }
        .ledger-btn.active { background: var(--accent-soft); color: var(--accent); }
        .ledger-row > td { background: var(--accent-soft); padding: 12px 14px; }
        .ledger-table td.neg { color: var(--loss, #b03a2e); }
        .season-filter { display: flex; align-items: center; justify-content: space-between; gap: 10px 16px; flex-wrap: wrap; margin-bottom: 16px; }
        .season-filter-comps { display: flex; gap: 6px; flex-wrap: wrap; min-width: 0; }
        .season-filter-right { display: flex; align-items: center; gap: 6px; margin-left: auto; }
        .season-filter-field { display: inline-flex; align-items: center; gap: 8px; font-size: 14px; color: var(--muted); margin: 0; }
        .season-filter-field select { font-size: 14px; color: var(--ink); border: 1px solid var(--border); border-radius: 7px; padding: 5px 10px; background: var(--surface); max-width: 60vw; }
        .season-filter-link { padding: 5px 7px; color: var(--muted); }
        @media (max-width: 560px) { .season-filter-right { margin-left: 0; } }
        .scope-bar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 18px; font-size: 14px; color: var(--muted); }
        .cal-table { width: 100%; border-collapse: collapse; font-size: 14px; }
        .cal-table th { text-align: left; font-size: 12px; color: var(--muted); font-weight: 600; padding: 4px 8px; border-bottom: 1px solid var(--border); }
        .cal-table td { padding: 5px 8px; border-bottom: 1px solid var(--border); }
        .cal-table tr.cal-done td { color: var(--muted); }
        .cal-table tr.cal-live td { font-weight: 700; }
        .cal-table tr.cal-missed td { color: #9a5b00; }
        .cal-note { color: var(--muted); font-size: 13px; }
        .players-count { margin: 0 0 10px; font-size: 15px; color: var(--muted); }
        .players-count strong { color: var(--ink); font-size: 17px; font-variant-numeric: tabular-nums; }
        .players-count-note { font-size: 13px; }
        .control-h { font-size: 19px; margin: 0 0 8px 0; }
        .control-sub { font-size: 13px; color: var(--muted); margin: 0 0 10px 0; }
        .control-sub-card { border-top: 1px solid var(--border); padding-top: 12px; margin-top: 12px; }
        .control-sub-card:first-of-type { border-top: none; padding-top: 0; margin-top: 0; }
        .control-danger { border: 2px solid #c0392b; }
        .details-tab { display: grid; gap: 14px; max-width: 760px; }
        .details-card { padding: 16px 20px; margin: 0; }
        .details-head { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 10px; }
        .details-list { display: grid; grid-template-columns: max-content 1fr; gap: 7px 22px; margin: 0; font-size: 15px; }
        .details-list dt { color: var(--muted); }
        .details-list dd { margin: 0; font-weight: 600; color: var(--ink); }
        @media (max-width: 520px) { .details-list { grid-template-columns: 1fr; gap: 2px; } .details-list dd { margin-bottom: 8px; } }
        .field-warning { font-size: 13px; color: #9a5b00; margin: 6px 0 0 0; }
        @keyframes toast-in { from { opacity: 0; transform: translate(-50%, -10px); } to { opacity: 1; transform: translate(-50%, 0); } }
        ${VIEWS_CSS}
        ${NAV_CSS}
        ${BUSY_CSS}
        ${MOBILE_CSS}
      `}</style>
      {/* #endregion Στυλ (CSS) */}

      {/* #region Ειδοποιήσεις, πλαίσια σφαλμάτων, διάλογοι επιβεβαίωσης */}
      <BusyIndicator store={busy} />
      {toast && (
        <div className="toast">
          <Check size={16} color="var(--win)" />
          {toast}
        </div>
      )}

      {isAdmin && recomputeLockConflict && (
        <div className="save-failure-banner" role="alert" style={{ background: "#fff8ec", borderColor: "#9a5b00", color: "#5a3a00", bottom: saveFailures.length > 0 || startupReadFailed ? 140 : 16 }}>
          <Lock size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <div style={{ flex: 1 }}>
            <p style={{ margin: "0 0 8px 0" }}>
              <strong>Το Recompute θα άλλαζε τη Βαθμολογία της κλειδωμένης σεζόν {recomputeLockConflict.years.map(sn).join(", ")}.</strong> Δεν γράφτηκε τίποτα ακόμα. Συνέχισε μόνο αν η αλλαγή οφείλεται σε διόρθωση που έκανες σκόπιμα.
            </p>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button className="btn-secondary" onClick={() => setRecomputeLockConflict(null)}>Ακύρωση</button>
              <button
                className="btn-primary"
                onClick={() => {
                  const c = recomputeLockConflict;
                  setRecomputeLockConflict(null);
                  recomputeEloAndSeasonFromScratch(c.indexOverride || undefined, { allowLocked: true, scope: c.scope });
                }}
              >
                Συνέχεια παρά το κλείδωμα
              </button>
            </div>
          </div>
        </div>
      )}

      {(startupReadFailed || saveFailures.length > 0) && (
        <div className="save-failure-banner" role="alert">
          <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <div style={{ flex: 1 }}>
            {startupReadFailed && (
              <p style={{ margin: 0 }}>
                <strong>Τα δεδομένα δεν φορτώθηκαν από τη βάση.</strong> Ανανέωσε τη σελίδα. Μέχρι τότε η εφαρμογή δεν αποθηκεύει μητρώο, ELO ή κατάλογο τουρνουά, ώστε να μην αντικατασταθούν τα πραγματικά δεδομένα με κενά.
              </p>
            )}
            {saveFailures.length > 0 && (
              <>
                <p style={{ margin: startupReadFailed ? "8px 0 4px 0" : "0 0 4px 0" }}><strong>Δεν αποθηκεύτηκαν:</strong></p>
                <ul style={{ margin: 0, paddingLeft: 18 }}>
                  {saveFailures.map((f) => (
                    <li key={f.what}>
                      {f.what} <span style={{ opacity: 0.75 }}>({new Date(f.at).toLocaleTimeString("el-GR", { hour: "2-digit", minute: "2-digit" })})</span>
                    </li>
                  ))}
                </ul>
                <p style={{ margin: "6px 0 0 0", fontSize: 13 }}>Έλεγξε τη σύνδεση και επανάλαβε την ενέργεια.</p>
              </>
            )}
          </div>
          {saveFailures.length > 0 && (
            <button className="btn-ghost" onClick={() => setSaveFailures([])} title="Απόκρυψη">
              <X size={15} />
            </button>
          )}
        </div>
      )}

      {lateConfirm && (
        <ConfirmDialog
          title="Καθυστερημένη είσοδος παίκτη"
          actions={
            <>
              <button className="btn-secondary" onClick={() => setLateConfirm(null)}>Άκυρο</button>
              <button className="btn-primary" onClick={() => { const f = lateConfirm.forced; setLateConfirm(null); addPlayerCore(f); }}>Ναι, προσθήκη και νέα κλήρωση</button>
            </>
          }
        >
          <p style={{ margin: 0 }}>
            Ο/Η <strong>{lateConfirm.name}</strong>{lateConfirm.isNew ? " (νέος παίκτης στο μητρώο)" : ""} μπαίνει από τον γύρο {round}· {round === 2 ? "ο γύρος 1 καταγράφεται" : `οι γύροι 1–${round - 1} καταγράφονται`} ως απουσία (όχι ήττες). Η κλήρωση του γύρου {round} θα γίνει ξανά.
          </p>
        </ConfirmDialog>
      )}

      {identityPrompt && (
        <ConfirmDialog
          title="Είναι ο ίδιος παίκτης;"
          actions={
            <>
              <button className="btn-secondary" onClick={() => setIdentityPrompt(null)}>Άκυρο</button>
              <button className="btn-secondary" onClick={() => { setIdentityPrompt(null); addPlayerCore({ createNew: true }); }}>Όχι, νέο πρόσωπο</button>
            </>
          }
        >
          <p style={{ margin: "0 0 10px 0" }}>
            Το όνομα «<strong>{identityPrompt.typed}</strong>» μοιάζει με πρόσωπο που υπάρχει ήδη στο μητρώο. Αν είναι ο ίδιος παίκτης, το ιστορικό του μένει ενωμένο.
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {identityPrompt.candidates.map((c) => (
              <button key={c.key} className="btn-primary" onClick={() => { setIdentityPrompt(null); addPlayerCore({ linkKey: c.key }); }}>
                Ναι, είναι ο/η {c.person.name}
              </button>
            ))}
          </div>
        </ConfirmDialog>
      )}

      {confirmingOfficial && (
        <ConfirmDialog
          title={isOfficial ? "Αλλαγή σε δοκιμαστικό τουρνουά" : "Αλλαγή σε επίσημο τουρνουά"}
          actions={
            <>
              <button className="btn-secondary" onClick={() => setConfirmingOfficial(false)}>Άκυρο</button>
              <button className="btn-primary" onClick={() => confirmOfficialToggle(officialRecompute)}>
                {isOfficial ? "Αλλαγή σε δοκιμαστικό" : "Αλλαγή σε επίσημο"}
              </button>
            </>
          }
        >
          {isOfficial ? (
            <>
              <p style={{ margin: "0 0 8px 0" }}>
                Το τουρνουά <strong>παύει να μετράει</strong> στα Στατιστικά αμέσως. Αν έχει ήδη περαστεί στο ELO ή στη Βαθμολογία, μένει εκεί μέχρι το Recompute.
              </p>
              <p style={{ margin: "0 0 8px 0" }}>
                Αυτή η αλλαγή <strong>επηρεάζει τα δεδομένα της Ομοσπονδίας</strong> (Βαθμολογία, ELO, Στατιστικά). Μην την κάνεις σε τουρνουά που έχει παιχτεί κανονικά.
              </p>
            </>
          ) : (
            <>
              <p style={{ margin: "0 0 8px 0" }}>
                Το τουρνουά <strong>αρχίζει να μετράει</strong> στα Στατιστικά, και σε κάθε Recompute στο ELO και στη Βαθμολογία.
              </p>
              <p style={{ margin: "0 0 8px 0" }}>
                Αυτή η αλλαγή <strong>επηρεάζει τα δεδομένα της Ομοσπονδίας</strong>. Βεβαιώσου ότι είναι πραγματικό τουρνουά και όχι τεστ.
              </p>
            </>
          )}
          <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13 }}>
            <input type="checkbox" checked={officialRecompute} onChange={(e) => setOfficialRecompute(e.target.checked)} />
            Μετά, Recompute του ELO και της Βαθμολογίας
          </label>
        </ConfirmDialog>
      )}
      {/* #endregion Ειδοποιήσεις, πλαίσια σφαλμάτων, διάλογοι επιβεβαίωσης */}

      {/* #region Πάνω μπάρα */}
      {/* TOP BAR — components/TopBar.jsx · κάτω μπάρα κινητού: components/BottomNav.jsx (2026-11-09.02) */}
      {(() => {
        const goArchive = () => setPhase("archive");
        const goCalendar = () => setPhase("calendar");
        const goSeason = () => setPhase("season");
        const goElo = () => { setEloPool(PRIMARY_RANKING_ID); setEloLedgerOpen(null); setPhase("elo"); };
        const goStats = () => setPhase("h2h");
        const goAbout = () => { setPhase("about"); dismissWhatsNew(); };
        const goPlayers = () => setPhase("players");
        const goControl = () => { setControlTab(isSuper ? "overview" : "competitions"); setCompPageOpen(false); setPhase("control"); };
        const navActive =
          phase === "dashboard" ? "home"
          : ["archive", "setup", "tournament", "finished", "imported", "trash"].includes(phase) ? "archive"
          : phase;
        const today = isoToLocalYMD(new Date().toISOString());
        const liveToday = archive.some((t) => t.status === "In progress" && t.isOfficial && isoToLocalYMD(t.date) === today);
        const searchPlayers = Object.entries(registry.players || {}).map(([key, p]) => ({ key, name: p.name })).filter((p) => p.name);
        return (
          <>
            <TopBar
              title="Hellenic Backgammon Platform"
              buildVersion={APP_BUILD_VERSION}
              onHome={goHome}
              onBack={phase !== "dashboard" ? () => (phase === "playerDetail" ? setPhase(playerDetailReturnPhase) : goHome()) : null}
              active={navActive}
              links={[
                { key: "archive", label: L.navTournaments, onClick: goArchive, liveDot: liveToday },
                { key: "calendar", label: L.navCalendar, onClick: goCalendar },
                { key: "season", label: L.navSeasonShort, onClick: goSeason },
                { key: "elo", label: L.navEloShort, onClick: goElo },
                { key: "h2h", label: L.navStats, onClick: goStats },
                { key: "about", label: L.navAbout, onClick: goAbout, dot: hasUnseenUpdate },
              ]}
              admin={isAdminAny ? [
                { key: "players", label: L.navPlayers, onClick: goPlayers },
                { key: "control", label: L.navControl, onClick: goControl, primary: true, badge: isSuper ? pendingAdminRequests : 0 },
              ] : []}
              players={searchPlayers}
              onOpenPlayer={(key) => { if (registry.players?.[key]) openPlayerDetail(key); }}
              langLabel={lang === "el" ? "EN" : "ΕΛ"}
              onToggleLang={toggleLang}
              right={
                <>
                  {!inIframe && !authUser && (
                    <button className="btn-ghost" onClick={() => setShowLogin(true)} style={{ border: "1px solid var(--border)", borderRadius: 20 }}>
                      <Lock size={14} /> {L.loginBtn}
                    </button>
                  )}
                  {!inIframe && authUser && <AccountMenu email={authUser.email || authUser.uid} onSignOut={logoutAdmin} />}
                </>
              }
            />
            <BottomNav
              active={navActive}
              items={[
                { key: "home", label: L.navHome, icon: Home, onClick: goHome },
                { key: "archive", label: L.navTournaments, icon: Trophy, onClick: goArchive, liveDot: liveToday },
                { key: "season", label: L.navSeasonShort, icon: TrendingUp, onClick: goSeason },
                { key: "elo", label: "ELO", icon: Award, onClick: goElo },
              ]}
              moreIcon={MoreHorizontal}
              more={[
                { key: "calendar", label: L.navCalendar, icon: CalendarDays, onClick: goCalendar },
                { key: "h2h", label: L.navStats, icon: Users, onClick: goStats },
                { key: "about", label: L.navAbout, icon: Info, onClick: goAbout, dot: hasUnseenUpdate },
                ...(isAdminAny ? [
                  { key: "players", label: L.navPlayers, icon: Users, onClick: goPlayers },
                  { key: "control", label: L.navControl, icon: Lock, onClick: goControl, badge: isSuper ? pendingAdminRequests : 0 },
                ] : []),
                { key: "lang", label: lang === "el" ? "English" : "Ελληνικά", icon: Globe, onClick: toggleLang },
              ]}
            />
          </>
        );
      })()}
      {/* #endregion Πάνω μπάρα */}

      {/* #region Σύνδεση: διάλογος και μηνύματα λογαριασμού */}
      {!inIframe && showLogin && !authUser && <LoginDialog onClose={() => setShowLogin(false)} />}
      {!inIframe && authUser && (
        <AccountNotice
          state={authRights}
          uid={authUser.uid}
          email={authUser.email}
          registry={registry}
          clubs={clubsFrom(sysState)}
          loadMyRequest={loadMyAdminRequestStrict}
          submitRequest={submitAdminRequest}
          onResend={resendVerification}
          onRefresh={refreshVerification}
        />
      )}
      {/* #endregion Σύνδεση: διάλογος και μηνύματα λογαριασμού */}

      {/* #region Οθόνη: Σχετικά (phase "about") */}
      {phase === "about" && (
        <>
          <div className="header">
            <p className="eyebrow">{L.aboutEyebrow}</p>
            <h1>{L.aboutTitle}</h1>
            <div className="tabs" style={{ marginTop: 14 }}>
              <button className={`tab ${aboutTab === "features" ? "active" : ""}`} onClick={() => setAboutTab("features")}>{L.abFeatures}</button>
              <button className={`tab ${aboutTab === "technical" ? "active" : ""}`} onClick={() => setAboutTab("technical")}>{L.abTechnical}</button>
              <button className={`tab ${aboutTab === "changelog" ? "active" : ""}`} onClick={() => setAboutTab("changelog")}>{L.abChangelog}</button>
            </div>
          </div>
          <div className="content" style={{ maxWidth: 640 }}>
            {aboutTab === "features" && (
              <>
                <p style={{ fontSize: 15, margin: "0 0 4px 0" }}><strong>Hellenic Backgammon Platform</strong>{L.abIntro}</p>
              {lang === "en" && <p className="cal-note">{L.abContentNote}</p>}
                <p style={{ fontSize: 14, color: "var(--muted)", margin: "0 0 6px 0" }}>{L.supportedBy}.</p>
                <p style={{ fontSize: 13, color: "var(--muted)", margin: "0 0 14px 0" }}>build {APP_BUILD_VERSION}</p>
                <ul style={{ margin: 0, paddingLeft: 20, fontSize: 15, lineHeight: 1.7 }}>
                  {FEATURES_SUMMARY.map((it, idx) => (
                    <li key={idx} style={{ marginBottom: 6 }}>{it}</li>
                  ))}
                </ul>
              </>
            )}
            {aboutTab === "technical" && (
              <div style={{ fontSize: 15, lineHeight: 1.8 }}>
                {TECHNICAL_SUMMARY.map((section, idx) => (
                  <div key={idx} style={{ marginBottom: 20 }}>
                    <p style={{ fontWeight: 700, margin: "0 0 4px 0" }}>{section.title}</p>
                    <p style={{ margin: 0, color: "var(--muted)" }}>{section.body}</p>
                  </div>
                ))}
              </div>
            )}
            {aboutTab === "changelog" && (
              <>
                {changelogFor(isAdmin).map((entry) => (
                  <div key={changelogKey(entry)} style={{ marginBottom: 22 }}>
                    <p style={{ fontWeight: 700, fontSize: 15, margin: "0 0 8px 0" }}>{formatChangelogDate(entry.date)}</p>
                    <ul style={{ margin: 0, paddingLeft: 20, fontSize: 15, lineHeight: 1.7 }}>
                      {entry.items.map((it, idx) => (
                        <li key={idx} style={{ marginBottom: 6 }}>{it.text}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </>
            )}
          </div>
        </>
      )}
      {/* #endregion Οθόνη: Σχετικά (phase "about") */}

      {/* #region Οθόνη: Στατιστικά (phase "h2h") */}
      {phase === "h2h" && (
        <>
          <div className="header">
            <p className="eyebrow">{L.statsEyebrow}</p>
            <h1>{L.statsTitle}</h1>
            <div className="tabs" style={{ marginTop: 14 }}>
              <button className={`tab ${statsTab === "h2h" ? "active" : ""}`} onClick={() => setStatsTab("h2h")}>{L.sTabPlayer}</button>
              <button className={`tab ${statsTab === "streaks" ? "active" : ""}`} onClick={() => setStatsTab("streaks")}>{L.sTabStreaks}</button>
              <button className={`tab ${statsTab === "titles" ? "active" : ""}`} onClick={() => setStatsTab("titles")}>{L.sTabTitles}</button>
              <button className={`tab ${statsTab === "season" ? "active" : ""}`} onClick={() => setStatsTab("season")}>{L.sTabSeason}</button>
            </div>
          </div>
          <div className="content" style={{ maxWidth: 780 }}>
            <div className="scope-bar">
              <span>{L.stCompetition}:</span>
              {["all", ...competitionsFrom(sysState).map((c) => c.id)].map((c) => (
                <button
                  key={c}
                  className={`round-pill ${statsCompetition === c ? "active" : ""}`}
                  onClick={() => {
                    if (statsCompetition === c) return;
                    setStatsCompetition(c);
                    setStatsResult(null);
                    if (h2hResult && h2hSelectedPlayer) computeOpponentBreakdown(h2hSelectedPlayer, statsScope, c);
                    else setH2hResult(null);
                  }}
                >
                  {c === "all" ? L.allF : competitionName(competitionsFrom(sysState), c)}
                </button>
              ))}
            </div>
            <div className="scope-bar">
              <span>{L.sPeriod}:</span>
              {["all", ...[...new Set([...seasonYearsAvailable, ...Object.values(importDocs).map(importSeason).filter(Boolean)])].sort((a, b) => b - a)].map((y) => (
                <button
                  key={y}
                  className={`round-pill ${statsScope === y ? "active" : ""}`}
                  onClick={() => {
                    if (statsScope === y) return;
                    setStatsScope(y);
                    setStatsResult(null);
                    setSeasonStatsResult(null);
                    if (h2hResult && h2hSelectedPlayer) computeOpponentBreakdown(h2hSelectedPlayer, y, statsCompetition);
                    else setH2hResult(null);
                  }}
                >
                  {y === "all" ? L.allN : `${L.stSeason} ${sn(y)}`}
                </button>
              ))}
            </div>
            {statsTab === "h2h" && (
              <>
                <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", marginBottom: 20 }}>
                  <select
                    value={h2hSelectedPlayer}
                    onChange={(e) => { setH2hSelectedPlayer(e.target.value); setH2hResult(null); setH2hExpandedOpponent(null); }}
                    style={{ fontSize: 15, border: "1px solid var(--border)", borderRadius: 7, padding: "8px 10px", background: "var(--surface)", flex: "1 1 240px" }}
                  >
                    <option value="">{L.sPickPlayer}</option>
                    {Object.values(registry.players || {}).map((p) => p.name).sort((a, b) => a.localeCompare(b, "el")).map((name) => (
                      <option key={name} value={name}>{name}</option>
                    ))}
                  </select>
                  <button
                    className="btn-primary"
                    disabled={!h2hSelectedPlayer || h2hLoading}
                    onClick={() => computeOpponentBreakdown(h2hSelectedPlayer)}
                  >
                    {h2hLoading ? L.calculating : L.sAnalyse}
                  </button>
                </div>

                {h2hResult && (() => {
                  const totalGames = h2hResult.rows.reduce((s, r) => s + r.total, 0);
                  const totalWins = h2hResult.rows.reduce((s, r) => s + r.wins, 0);
                  const overallPct = totalGames > 0 ? Math.round((totalWins / totalGames) * 1000) / 10 : 0;
                  const filteredRows = h2hResult.rows.filter((r) => matchesSearch(r.name, h2hSearch, { latin: true }));
                  const sortedRows = [...filteredRows].sort((a, b) => {
                    const cmp = h2hSortKey === "name" ? a.name.localeCompare(b.name, "el") : a[h2hSortKey] - b[h2hSortKey];
                    return h2hSortDir === "asc" ? cmp : -cmp;
                  });
                  function toggleSort(key) {
                    if (h2hSortKey === key) setH2hSortDir(h2hSortDir === "asc" ? "desc" : "asc");
                    else { setH2hSortKey(key); setH2hSortDir("desc"); }
                  }
                  const sortArrow = (key) => (h2hSortKey === key ? (h2hSortDir === "asc" ? " ▲" : " ▼") : "");

                  return (
                    <>
                      <div style={{ display: "flex", justifyContent: "space-around", alignItems: "center", textAlign: "center", marginBottom: 20, padding: "14px 0", borderTop: "1px solid var(--border)", borderBottom: "1px solid var(--border)" }}>
                        <div>
                          <p style={{ fontWeight: 800, fontSize: 24, margin: 0 }}>{totalGames}</p>
                          <p style={{ fontSize: 13, color: "var(--muted)", margin: 0 }}>{L.sTotalMatches}</p>
                        </div>
                        <div>
                          <p style={{ fontWeight: 800, fontSize: 24, margin: 0, color: "var(--win)" }}>{totalWins}-{totalGames - totalWins}</p>
                          <p style={{ fontSize: 13, color: "var(--muted)", margin: 0 }}>{L.sWinLoss}</p>
                        </div>
                        <div>
                          <p style={{ fontWeight: 800, fontSize: 24, margin: 0 }}>{overallPct}%</p>
                          <p style={{ fontSize: 13, color: "var(--muted)", margin: 0 }}>{L.sPct}</p>
                        </div>
                        <div>
                          <p style={{ fontWeight: 800, fontSize: 24, margin: 0 }}>{h2hResult.rows.length}</p>
                          <p style={{ fontSize: 13, color: "var(--muted)", margin: 0 }}>{L.sOpponents}</p>
                        </div>
                      </div>

                      <input
                        type="text"
                        placeholder={L.sFindOpp}
                        value={h2hSearch}
                        onChange={(e) => setH2hSearch(e.target.value)}
                        style={{ width: "100%", maxWidth: 300, fontSize: 14, border: "1px solid var(--border)", borderRadius: 7, padding: "6px 10px", marginBottom: 12 }}
                      />

                      {sortedRows.length === 0 ? (
                        <p style={{ color: "var(--muted)" }}>{L.sNoOpp}</p>
                      ) : (
                        <table style={{ width: "100%", fontSize: 14, borderCollapse: "collapse" }}>
                          <thead>
                            <tr style={{ textAlign: "left", color: "var(--muted)", fontSize: 12 }}>
                              <th style={{ padding: "4px 6px", cursor: "pointer" }} onClick={() => toggleSort("name")}>{L.sOpponent}{sortArrow("name")}</th>
                              <th style={{ padding: "4px 6px", cursor: "pointer", textAlign: "center" }} onClick={() => toggleSort("total")}>{L.thMatches}{sortArrow("total")}</th>
                              <th style={{ padding: "4px 6px", cursor: "pointer", textAlign: "center" }} onClick={() => toggleSort("wins")}>{L.sWL}{sortArrow("wins")}</th>
                              <th style={{ padding: "4px 6px", cursor: "pointer", textAlign: "center" }} onClick={() => toggleSort("pct")}>%{sortArrow("pct")}</th>
                            </tr>
                          </thead>
                          <tbody>
                            {sortedRows.map((r) => (
                              <React.Fragment key={r.name}>
                                <tr
                                  style={{ borderTop: "1px solid var(--border)", cursor: "pointer" }}
                                  onClick={() => setH2hExpandedOpponent(h2hExpandedOpponent === r.name ? null : r.name)}
                                >
                                  <td style={{ padding: "6px", fontWeight: 700 }}>{pn(r.name)}</td>
                                  <td style={{ padding: "6px", textAlign: "center" }}>{r.total}</td>
                                  <td style={{ padding: "6px", textAlign: "center" }}>{r.wins}-{r.losses}</td>
                                  <td style={{ padding: "6px", textAlign: "center", fontWeight: 700, color: r.pct >= 50 ? "var(--win)" : "var(--loss)" }}>{r.pct}%</td>
                                </tr>
                                {h2hExpandedOpponent === r.name && (
                                  <tr>
                                    <td colSpan={4} style={{ padding: "6px 6px 14px 20px", background: "var(--surface)" }}>
                                      <table style={{ width: "100%", fontSize: 13 }}>
                                        <tbody>
                                          {r.meetings.map((m, j) => (
                                            <tr key={j}>
                                              <td style={{ padding: "3px 6px", color: "var(--muted)" }}>{new Date(m.date).toLocaleDateString("el-GR")}</td>
                                              <td style={{ padding: "3px 6px", color: "var(--muted)" }}>{m.tournamentName}</td>
                                              <td style={{ padding: "3px 6px", fontWeight: 700 }}>
                                                {m.method === "double_retirement"
                                                  ? L.sDoubleRet
                                                  : L.sWonBy(pn(m.winner), m.method === "retirement")}
                                              </td>
                                            </tr>
                                          ))}
                                        </tbody>
                                      </table>
                                    </td>
                                  </tr>
                                )}
                              </React.Fragment>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </>
                  );
                })()}
              </>
            )}

            {(statsTab === "streaks" || statsTab === "titles") && !statsResult && (
              <button className="btn-secondary" disabled={statsLoading} onClick={() => computeStatistics()}>
                <TrendingUp size={15} /> {statsLoading ? L.calculating : L.sCompute}
              </button>
            )}

            {statsTab === "streaks" && statsResult && (
              <div style={{ display: "grid", gap: 24 }}>
                <div>
                  <p style={{ fontWeight: 700, fontSize: 15, margin: "0 0 8px 0" }}>🔥 {L.sWinStreaks}</p>
                  {statsResult.topWinStreaks.length === 0 ? <p style={{ color: "var(--muted)" }}>—</p> : (
                    <ol style={{ margin: 0, paddingLeft: 20 }}>
                      {statsResult.topWinStreaks.map((s, i) => (
                        <li key={i} style={{ marginBottom: 4 }}>
                          <strong>{pn(s.name)}</strong> — {L.sWinsInRow(s.length)}
                          <span style={{ color: "var(--muted)", fontSize: 13 }}> ({new Date(s.startDate).toLocaleDateString("el-GR")} – {new Date(s.endDate).toLocaleDateString("el-GR")})</span>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
                <div>
                  <p style={{ fontWeight: 700, fontSize: 15, margin: "0 0 8px 0" }}>🎯 {L.sPlayStreaks}</p>
                  {statsResult.topParticipationStreaks.length === 0 ? <p style={{ color: "var(--muted)" }}>—</p> : (
                    <ol style={{ margin: 0, paddingLeft: 20 }}>
                      {statsResult.topParticipationStreaks.map((s, i) => (
                        <li key={i} style={{ marginBottom: 4 }}>
                          <strong>{pn(s.name)}</strong> — {L.sDaysInRow(s.length)}
                          <span style={{ color: "var(--muted)", fontSize: 13 }}> ({new Date(s.startDate).toLocaleDateString("el-GR")} – {new Date(s.endDate).toLocaleDateString("el-GR")})</span>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
                <div style={{ display: "flex", gap: 40, flexWrap: "wrap" }}>
                  <div style={{ flex: "1 1 260px" }}>
                    <p style={{ fontWeight: 700, fontSize: 15, margin: "0 0 8px 0" }}>📈 {L.sLeadSeason}</p>
                    <ol style={{ margin: 0, paddingLeft: 20 }}>
                      {statsResult.standingsLeaders.map((s, i) => (
                        <li key={i} style={{ marginBottom: 4 }}><strong>{pn(s.name)}</strong> — {L.sDaysFirst(s.days)}</li>
                      ))}
                    </ol>
                  </div>
                  <div style={{ flex: "1 1 260px" }}>
                    <p style={{ fontWeight: 700, fontSize: 15, margin: "0 0 8px 0" }}>⭐ {L.sLeadElo}</p>
                    <ol style={{ margin: 0, paddingLeft: 20 }}>
                      {statsResult.eloLeaders.map((s, i) => (
                        <li key={i} style={{ marginBottom: 4 }}><strong>{pn(s.name)}</strong> — {L.sDaysFirst(s.days)}</li>
                      ))}
                    </ol>
                  </div>
                </div>
                <button className="btn-ghost" style={{ justifySelf: "start" }} disabled={statsLoading} onClick={() => computeStatistics()}>
                  <RotateCcw size={13} /> {L.sRecompute}
                </button>
              </div>
            )}

            {statsTab === "titles" && statsResult && (
              <div>
                <p style={{ fontWeight: 700, fontSize: 15, margin: "0 0 8px 0" }}>🏆 {L.sTitles}</p>
                <ol style={{ margin: 0, paddingLeft: 20 }}>
                  {statsResult.titles.map((tt, i) => (
                    <li key={i} style={{ marginBottom: 4 }}>
                      <strong>{pn(tt.name)}</strong> — {L.sTitlesN(tt.count)}
                      <span style={{ color: "var(--muted)", fontSize: 13 }}> ({tt.tournaments.map((x) => x.name).join(", ")})</span>
                    </li>
                  ))}
                </ol>
                <button className="btn-ghost" style={{ marginTop: 16 }} disabled={statsLoading} onClick={() => computeStatistics()}>
                  <RotateCcw size={13} /> {L.sRecompute}
                </button>
              </div>
            )}

            {statsTab === "season" && (
              <div>
                <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", marginBottom: 20 }}>
                  <button className="btn-primary" disabled={seasonStatsLoading} onClick={() => computeSeasonOverview(statsScope)}>
                    {seasonStatsLoading ? L.calculating : L.sComputeShort}
                  </button>
                  {seasonStatsResult && <span className="cal-note">{seasonStatsResult.scope === "all" ? scopeLabel("all") : `${L.stSeason} ${sn(seasonStatsResult.scope)}`}</span>}
                </div>

                {seasonStatsResult && (
                  <>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 16, marginBottom: 28 }}>
                      {[
                        { icon: "🏆", label: L.lgTournament, value: seasonStatsResult.tournamentCount },
                        { icon: "👥", label: L.tPlayers, value: seasonStatsResult.playerCount },
                        { icon: "🆕", label: L.sNewPlayers, value: seasonStatsResult.newPlayers ?? "—" },
                        { icon: "📊", label: L.sAvgEntrants, value: seasonStatsResult.avgParticipants },
                        { icon: "🎲", label: L.sTotalApprox, value: seasonStatsResult.totalMatches },
                        { icon: "😲", label: L.sUpsetRate, value: `${seasonStatsResult.upsetRate}%` },
                      ].map((box) => (
                        <div key={box.label} style={{ border: "1px solid var(--border)", borderTop: "3px solid var(--accent)", borderRadius: 8, padding: "16px 16px 14px 16px", textAlign: "center", background: "var(--surface)" }}>
                          <div style={{ fontSize: 22, marginBottom: 4 }}>{box.icon}</div>
                          <p style={{ fontWeight: 800, fontSize: 28, margin: 0, color: "var(--ink)" }}>{box.value}</p>
                          <p style={{ fontSize: 12, color: "var(--muted)", margin: "4px 0 0 0" }}>{box.label}</p>
                        </div>
                      ))}
                    </div>

                    <div style={{ display: "flex", gap: 20, flexWrap: "wrap" }}>
                      <div style={{ flex: "1 1 320px", border: "1px solid var(--border)", borderRadius: 10, padding: "20px 22px", background: "var(--accent-soft)" }}>
                        <p style={{ fontWeight: 700, fontSize: 13, textTransform: "uppercase", letterSpacing: "0.04em", color: "var(--accent)", margin: "0 0 10px 0" }}>😲 {L.sBiggestUpset}</p>
                        {seasonStatsResult.biggestUpset ? (
                          <>
                            <p style={{ fontFamily: "'Literata', Georgia, serif", fontWeight: 700, fontSize: 22, margin: "0 0 6px 0" }}>
                              {pn(seasonStatsResult.biggestUpset.winner)} <span style={{ fontSize: 15, color: "var(--muted)" }}>({seasonStatsResult.biggestUpset.winnerRatingBefore})</span>
                            </p>
                            <p style={{ fontSize: 14, color: "var(--muted)", margin: "0 0 10px 0" }}>
                              {L.sBeat} <strong style={{ color: "var(--ink)" }}>{pn(seasonStatsResult.biggestUpset.loser)}</strong> ({seasonStatsResult.biggestUpset.loserRatingBefore})
                            </p>
                            <p style={{ fontSize: 13, color: "var(--muted)", margin: 0 }}>
                              {L.sGap} <strong>{seasonStatsResult.biggestUpset.margin}</strong> {L.sEloPoints} — {seasonStatsResult.biggestUpset.tournamentName}
                            </p>
                          </>
                        ) : <p style={{ color: "var(--muted)" }}>—</p>}
                      </div>
                      <div style={{ flex: "1 1 320px", border: "1px solid var(--border)", borderRadius: 10, padding: "20px 22px", background: "var(--accent-soft)" }}>
                        <p style={{ fontWeight: 700, fontSize: 13, textTransform: "uppercase", letterSpacing: "0.04em", color: "var(--accent)", margin: "0 0 10px 0" }}>📈 {L.sMostImproved}</p>
                        {seasonStatsResult.mostImproved ? (
                          <>
                            <p style={{ fontFamily: "'Literata', Georgia, serif", fontWeight: 700, fontSize: 22, margin: "0 0 6px 0" }}>{pn(seasonStatsResult.mostImproved.name)}</p>
                            <p style={{ fontSize: 14, color: "var(--muted)", margin: "0 0 10px 0" }}>
                              {seasonStatsResult.mostImproved.startRating} → <strong style={{ color: "var(--win)" }}>{seasonStatsResult.mostImproved.endRating}</strong>
                            </p>
                            <p style={{ fontSize: 13, color: "var(--muted)", margin: 0 }}>
                              <strong style={{ color: "var(--win)" }}>+{seasonStatsResult.mostImproved.delta}</strong> {L.sPointsInSeason}
                            </p>
                          </>
                        ) : <p style={{ color: "var(--muted)" }}>—</p>}
                      </div>
                      <div style={{ flex: "1 1 320px", border: "1px solid var(--border)", borderRadius: 10, padding: "20px 22px", background: "var(--accent-soft)" }}>
                        <p style={{ fontWeight: 700, fontSize: 13, textTransform: "uppercase", letterSpacing: "0.04em", color: "var(--accent)", margin: "0 0 10px 0" }}>🎪 {L.sMostSurprising}</p>
                        {seasonStatsResult.mostSurprisingTournament ? (
                          <>
                            <p style={{ fontFamily: "'Literata', Georgia, serif", fontWeight: 700, fontSize: 22, margin: "0 0 6px 0" }}>{seasonStatsResult.mostSurprisingTournament.name}</p>
                            <p style={{ fontSize: 14, color: "var(--muted)", margin: 0 }}>
                              <strong style={{ color: "var(--ink)" }}>{seasonStatsResult.mostSurprisingTournament.rate}%</strong> {L.sOfMatches(seasonStatsResult.mostSurprisingTournament.upsets, seasonStatsResult.mostSurprisingTournament.matches)}
                            </p>
                          </>
                        ) : <p style={{ color: "var(--muted)" }}>—</p>}
                      </div>
                    </div>

                    <button className="btn-ghost" style={{ marginTop: 20 }} disabled={seasonStatsLoading} onClick={() => computeSeasonOverview(statsScope)}>
                      <RotateCcw size={13} /> {L.sRecompute}
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </>
      )}
      {/* #endregion Οθόνη: Στατιστικά (phase "h2h") */}

      {/* #region Διάλογοι: σύνοψη ανακοίνωσης, ολοκλήρωση γύρου */}
      {recapText !== null && (
        <div className="modal-overlay" onClick={() => setRecapText(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 680, width: "92vw", maxHeight: "85vh", overflowY: "auto", padding: "28px 32px" }}>
            <p style={{ margin: "0 0 4px 0", fontFamily: "'Literata', Georgia, serif", fontSize: 20, fontWeight: 700, color: "var(--accent)" }}>Σύνοψη ανακοίνωσης</p>
            <p style={{ margin: "0 0 16px 0", fontSize: 13, color: "var(--muted)" }}>Έτοιμο κείμενο copy/paste — για bgfed.gr, Facebook, ή όπου αλλού.</p>
            <textarea
              readOnly
              value={recapText}
              rows={20}
              style={{ width: "100%", fontFamily: "'Source Sans 3', sans-serif", fontSize: 15, lineHeight: 1.6, padding: 16, border: "1px solid var(--border)", borderRadius: 9, background: "var(--surface)", resize: "vertical" }}
              onFocus={(e) => e.target.select()}
            />
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 14 }}>
              <button className="btn-secondary" onClick={() => setRecapText(null)}>Κλείσιμο</button>
              {isSuper && ( // the RSS feed is the Federation's site (bgfed.gr)
              <button
                className="btn-secondary"
                disabled={addingToFeed}
                onClick={addRecapToFeed}
                title="Προσθέτει στο RSS feed — το WordPress (μέσω plugin) το τραβάει μόνο του, χωρίς εμάς να στέλνουμε τίποτα προς το bgfed.gr"
              >
                {addingToFeed ? "Προσθήκη…" : "Προσθήκη στο RSS feed"}
              </button>
              )}
              <button
                className="btn-primary"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(recapText);
                    showToast("Αντιγράφηκε!");
                  } catch {
                    showToast("Δεν ήταν δυνατή η αντιγραφή — επίλεξε και κάνε Ctrl+C.");
                  }
                }}
              >
                Αντιγραφή
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmingFinish && (
        <div className="modal-overlay" onClick={() => setConfirmingFinish(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <p style={{ margin: "0 0 12px 0", fontWeight: 600 }}>Ολοκλήρωση τουρνουά</p>
            <p style={{ fontSize: 14, color: "var(--muted)", margin: "0 0 16px 0" }}>
              {(() => {
                // Σ2: per competition (ELO ranking membership, season standings) — not «only the Premier League».
                const elo = competitionInMainRanking(competitionId);
                const st = competitionHasStandings(competitionById(competitionId));
                if (!elo && !st) return "Η διοργάνωση δεν μετράει στην Πανελλήνια ELO ούτε έχει Βαθμολογία σεζόν· το τουρνουά απλώς ολοκληρώνεται, ό,τι κι αν απαντήσεις.";
                if (isKO) return st ? "Ενημέρωση της Βαθμολογίας με τα αποτελέσματα αυτού του τουρνουά; (Η ELO έχει ήδη ενημερωθεί σε κάθε γύρο.)" : "Η ELO έχει ήδη ενημερωθεί σε κάθε γύρο. Ολοκλήρωση;";
                if (liveStandingsEnabled) return st ? "Οριστική ενημέρωση της Βαθμολογίας με το τελικό αποτέλεσμα; (Η Βαθμολογία έχει ήδη ενημερωθεί με κάθε αποτέλεσμα και η ELO σε κάθε γύρο, λόγω live ενημέρωσης.)" : "Η ELO έχει ήδη ενημερωθεί σε κάθε γύρο (live ενημέρωση). Ολοκλήρωση;";
                return `Ενημέρωση ${[elo && "της Πανελλήνιας ELO", st && "της Βαθμολογίας"].filter(Boolean).join(" και ")} με τα αποτελέσματα αυτού του τουρνουά;`;
              })()}
            </p>
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
              <button
                className="btn-secondary"
                onClick={() => {
                  setConfirmingFinish(false);
                  if (isKO) finishKnockout(false);
                  else finalizeRoundAndAdvance(false);
                }}
              >
                Όχι, μόνο ολοκλήρωση
              </button>
              <button
                className="btn-primary"
                onClick={() => {
                  setConfirmingFinish(false);
                  if (isKO) finishKnockout(true);
                  else finalizeRoundAndAdvance(true);
                }}
              >
                Ναι, ενημέρωση
              </button>
            </div>
          </div>
        </div>
      )}
      {/* #endregion Διάλογοι: σύνοψη ανακοίνωσης, ολοκλήρωση γύρου */}

      {/* #region Οθόνη: Βαθμολογία (phase "season") */}
      {/* SEASON STANDINGS */}
      {phase === "calendar" && (
        <>
          <div className="header">
            <p className="eyebrow">{L.calUpcoming}</p>
            <h1>Ημερολόγιο</h1>
            <div className="points-strip">
              {Array.from({ length: 24 }).map((_, i) => (
                <div key={i} className={`point ${i % 2 === 0 ? "down" : "up"} ${i % 4 < 2 ? "a" : "b"}`} />
              ))}
            </div>
          </div>
          <div className="content">
            <CalendarPage sys={sysState} archive={archive} imports={calendarImports} onOpenTournament={(t) => openCalendarTournament(t, { kind: "calendar" })} />
          </div>
        </>
      )}

      {phase === "season" && (() => {
        // 2026-10-15: filter at the top of the content, qualification zones
        // per season (rules.qualZones), seasons without standings.
        const stComps = standingsCompetitions(sysState);
        const stSeasons = standingsSeasonOptions(sysState, seasonBrowseComp, seasonYearsAvailable, archive, seasonBrowseYear, importDocsList);
        const chooseComp = (compId) => {
          const y = currentSeasonId(sysState, compId, seasonYearsAvailable);
          setSeasonBrowseComp(compId);
          setSeasonBrowseYear(y);
          setExpandedPlayer(null);
          saveSeasonView(compId, y);
        };
        const chooseSeason = (y) => {
          setSeasonBrowseYear(y);
          setExpandedPlayer(null);
          saveSeasonView(seasonBrowseComp, y);
        };
        const rules = rulesForSeason(sysState, seasonBrowseYear);
        // 2026-12-11.02: the season's ruleset (criteria order, play-off/draw, zone texts).
        const stOpts = standingsOptions(sysState, seasonBrowseYear, rules);
        const r27 = stOpts.ruleset === "2027";
        const loading = seasonDataYear !== seasonBrowseYear || seasonH2H.year !== seasonBrowseYear;
        const seasonStandings = loading ? [] : computeSeasonStandings(seasonData, rules.bestOf, seasonH2H.year === seasonBrowseYear ? seasonH2H.fn : null, rules.completionBonus, stOpts);
        const hasRows = seasonStandings.length > 0;
        const zones = hasRows && rules.qualZones;
        const qual = { roundA: 32, cutoffA: rules.cutoffR32, roundB: 48, cutoffB: rules.cutoffR48 };
        const qualText = r27
          ? [L.stTier1R27, L.stTier2R27(qual.cutoffA), L.stTier3R27(qual.cutoffA, qual.cutoffB)]
          : [L.stTier1(qual.roundA), L.stTier2(qual.roundA, qual.cutoffA), L.stTier3(qual.roundB, qual.cutoffA, qual.cutoffB)];
        // Play-off / draw (2027): super-admin enters results; read-only when
        // the season is locked; never while head-to-head failed to load.
        const tieAdmin = r27 && isSuper && !seasonH2H.failed;
        const staleTies = tieAdmin && !loading ? staleTieOrders(seasonStandings, stOpts.tieOrder) : [];
        function rowClassForRank(rank) {
          if (rank === 1) return "qual-tier1";
          if (rank <= qual.cutoffA) return "qual-tier2";
          if (rank <= qual.cutoffB) return "qual-tier3";
          return "";
        }
        // A season with no official in-app tournament has no standings
        // (imported tournaments count toward ELO only). The current season
        // with nothing yet shows the «no data yet» message instead.
        const hasImports = Object.values(importDocs).some((d) => importSeason(d) === seasonBrowseYear && importCompetitionId(d) === seasonBrowseComp);
        const isCurrent = seasonBrowseYear === currentSeasonId(sysState, seasonBrowseComp, seasonYearsAvailable);
        const noStandings = !loading && !hasRows && !seasonHasStandings(archive, seasonBrowseYear, importDocsList) && (hasImports || !isCurrent);
        // 2026-10-19: «● Live» while a tournament of this season writes live.
        const liveAt = loading ? null : liveSeasonUpdatedAt(seasonData, archive);
        return (
        <>
          <div className="header">
            <p className="eyebrow">{L.seasonEyebrow}</p>
            <h1>{L.seasonTitle}</h1>
            <div className="points-strip">
              {Array.from({ length: 24 }).map((_, i) => (
                <div key={i} className={`point ${i % 2 === 0 ? "down" : "up"} ${i % 4 < 2 ? "a" : "b"}`} />
              ))}
            </div>
          </div>
          <div className="content">
            <SeasonFilter
              L={L}
              comps={stComps}
              compId={seasonBrowseComp}
              seasons={stSeasons}
              seasonId={seasonBrowseYear}
              onCompetition={chooseComp}
              onSeason={chooseSeason}
              onCopied={showToast}
            />

            {hasRows && (
              <CriteriaNotice
                lead={L.stNotice(sn(seasonBrowseYear), rules.bestOf)}
                summary={r27 ? L.stSummaryR27(rules.bestOf, rules.qualZones) : L.stSummary(rules.bestOf)}
                moreLabel={L.critMore}
                lessLabel={L.critLess}
                definitions={r27 ? L.stDefsR27(rules.bestOf, rules.qualZones) : L.stDefs(rules.bestOf)}
                closing={L.stHowTo}
              >
                {rules.completionBonus > 0 && <p>{L.stBonusNotice(rules.completionBonus)}</p>}
                {seasonH2H.failed && <p>{L.stH2hFailed}</p>}
              </CriteriaNotice>
            )}
            {liveAt && (
              <p className="st-live">
                <span className="st-live-dot" aria-hidden="true" />
                {L.stLive(liveAt.toLocaleTimeString(lang === "en" ? "en-GB" : "el-GR", { hour: "2-digit", minute: "2-digit" }))}
              </p>
            )}

            {renderSeasonSchedule(seasonBrowseYear)}

            {staleNotice}

            {zones && (
              <div className="qual-legend">
                <div className="qual-row qual-tier1">
                  <span>{qualText[0]}</span>
                </div>
                <div className="qual-row qual-tier2">
                  <span>{qualText[1]}</span>
                </div>
                <div className="qual-row qual-tier3">
                  <span>{qualText[2]}</span>
                </div>
              </div>
            )}

            {staleTies.length > 0 && (
              <div className="card" style={{ borderLeft: "4px solid #9a5b00", padding: "10px 14px", fontSize: 13 }}>
                <strong>Η ισοβαθμία άλλαξε — η καταχώριση μπαράζ/κλήρωσης δεν ισχύει πια.</strong>
                {staleTies.map((t, k) => (
                  <p key={k} style={{ margin: "4px 0 0 0" }}>
                    {t.method === "draw" ? "Κλήρωση" : "Μπαράζ"}{t.at ? ` (${formatDate(t.at)})` : ""}: {(t.keys || []).map((key) => displayNameFor(key, key)).join(", ")}
                    {!seasonLocked(sysState, seasonBrowseYear) && (
                      <button className="btn-ghost" style={{ marginLeft: 8 }} disabled={tieOrderBusy} onClick={() => saveSeasonTieOrder(seasonBrowseYear, { keys: t.keys || [], from: "", to: "" }, null)}>Διαγραφή</button>
                    )}
                  </p>
                ))}
              </div>
            )}
            {tieOrderEdit && tieOrderEdit.seasonId === seasonBrowseYear && (
              <TieOrderDialog
                group={tieOrderEdit.group}
                busy={tieOrderBusy}
                onCancel={() => setTieOrderEdit(null)}
                onSave={(keys) => saveSeasonTieOrder(seasonBrowseYear, tieOrderEdit.group, keys)}
              />
            )}

            {loading ? (
              <div className="empty-state"><p>…</p></div>
            ) : noStandings ? (
              <div className="empty-state">
                <Info size={20} style={{ marginBottom: 6 }} />
                <p>{L.stNoStandings(sn(seasonBrowseYear), hasImports && competitionInMainRanking(seasonBrowseComp))}</p>
              </div>
            ) : !hasRows ? (
              <div className="empty-state">
                <TrendingUp size={20} style={{ marginBottom: 6 }} />
                <p>{L.stEmpty(sn(seasonBrowseYear))}</p>
              </div>
            ) : (
                <div className="card table-scroll" style={{ padding: 0, overflowX: "auto" }}>
                  <table className="std-table st-table">
                    <thead>
                      <tr>
                        <th className="rank std-sticky-rank">{L.thRank}</th>
                        <th className="std-sticky-name">{L.thPlayer}</th>
                        <th>{L.thEvents}</th>
                        <th>{L.thPoints}<br /><span className="th-sub">{L.thBest(rules.bestOf)}</span></th>
                        <th>{L.thTotal}<br /><span className="th-sub">{L.thAllEvents}</span></th>
                        <th>{L.thWins}<br /><span className="th-sub">{L.thRegularOnly}</span></th>
                        <th>{L.thMatches}</th>
                        <th>%</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {seasonStandings.map((p, i) => {
                        const rank = i + 1;
                        const tg = tieAdmin && p.tie && p.tie.group && p.tie.group.keys[0] === p.key ? p.tie.group : null;
                        return (
                        <React.Fragment key={p.name}>
                          {tg && (
                            <TieGroupBar
                              group={tg}
                              colSpan={9}
                              locked={seasonLocked(sysState, seasonBrowseYear)}
                              busy={tieOrderBusy}
                              onEnter={(g) => setTieOrderEdit({ seasonId: seasonBrowseYear, group: g })}
                              onUndo={(g) => saveSeasonTieOrder(seasonBrowseYear, g, null)}
                            />
                          )}
                          <tr
                            className={zones ? rowClassForRank(rank) : ""}
                            style={{ cursor: "pointer" }}
                            onClick={() => setExpandedPlayer(expandedPlayer === p.name ? null : p.name)}
                          >
                            <td className="rank std-sticky-rank" style={{ whiteSpace: "nowrap" }}>
                              {rank}
                              {p.tie && <span className="tie-mark" title={tieExplanation(p, L, lang, rules.bestOf).join(" ")} aria-label={L.tieBadge}>=</span>}
                            </td>
                            <td className="standings-name std-sticky-name" style={{ cursor: "pointer" }} onClick={() => openPlayerDetail(normalizeName(p.name))}>{pn(p.name)}</td>
                            <td>{p.eventsPlayed}</td>
                            <td><strong>{p.total}</strong></td>
                            <td>{p.sumAll}</td>
                            <td>{p.totalWins}</td>
                            <td>{p.totalMatches}</td>
                            <td style={{ fontWeight: 700 }}>{p.pct !== null ? `${p.pct}%` : "—"}</td>
                            <td style={{ textAlign: "right", color: "var(--muted)" }}>
                              {expandedPlayer === p.name ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                            </td>
                          </tr>
                          {expandedPlayer === p.name && (
                            <tr>
                              <td colSpan={9} style={{ background: "var(--bg)", padding: "10px 14px" }}>
                                <div className="st-expand-inner">
                                {p.tie && (
                                  <div className="tie-explain">
                                    {tieExplanation(p, L, lang, rules.bestOf).map((line, k) => <p key={k}>{line}</p>)}
                                  </div>
                                )}
                                {p.entries.map((e) => (
                                  <div
                                    key={e.tournamentId}
                                    className="st-entry"
                                    style={{
                                      display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13, padding: "6px 0",
                                      borderBottom: "1px solid var(--border)",
                                      color: p.countedIds.has(e.tournamentId) ? "var(--ink)" : "var(--muted)",
                                      fontWeight: p.countedIds.has(e.tournamentId) ? 600 : 400,
                                    }}
                                  >
                                    <span>
                                      {p.countedIds.has(e.tournamentId) ? <Check size={12} style={{ marginRight: 6 }} color="var(--win)" /> : null}
                                      {importDocs[e.tournamentId] ? (
                                        <button className="history-link" style={{ fontWeight: "inherit" }} onClick={() => openImportPublic(e.tournamentId, { kind: "season" })} title="Εισαγόμενο τουρνουά — άνοιγμα">{e.tournamentName}</button>
                                      ) : archive.some((t) => t.id === e.tournamentId && t.status === "Completed") ? (
                                        <button className="history-link" style={{ fontWeight: "inherit" }} onClick={() => openArchived(e.tournamentId)} title={L.openTournament}>{e.tournamentName}</button>
                                      ) : e.tournamentName}{" "}<span style={{ color: "var(--muted)", fontWeight: 400 }}>({formatDate(e.date)})</span>
                                    </span>
                                    <span className="entry-breakdown">
                                      {e.wins !== undefined && (
                                        <>
                                          <span>W {e.wins}</span>
                                          <span>Bye {e.bye}</span>
                                          <span>A.A. {e.aa}</span>
                                          <span>M {e.matches}</span>
                                        </>
                                      )}
                                      {e.bonus > 0 && <span className="st-bonus" title={L.stBonusTitle}>{L.stBonusEntry(e.bonus)}</span>}
                                      <strong>{e.points} pts</strong>
                                    </span>
                                  </div>
                                ))}
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );})}
                    </tbody>
                  </table>
                </div>
            )}
          </div>
        </>
        );
      })()}
      {/* #endregion Οθόνη: Βαθμολογία (phase "season") */}

      {/* #region Οθόνη: Κατάταξη ELO (phase "elo") */}
      {/* ELO RATINGS */}
      {phase === "elo" && (
        <>
          <div className="header">
            <p className="eyebrow">{L.eloEyebrow} · {rankingMembersLabel(eloRankingsFrom(sysState).find((r) => r.id === eloPool) || mainRanking)}</p>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", flexWrap: "wrap", gap: 8 }}>
              <h1>{(eloRankingsFrom(sysState).find((r) => r.id === eloPool) || mainRanking).name}</h1>
              {eloRankingsFrom(sysState).filter((r) => r.id === PRIMARY_RANKING_ID || r.public || isSuper).length > 1 && (
                <select
                  value={eloPool}
                  onChange={async (e) => {
                    const id = e.target.value;
                    setEloPool(id);
                    setEloLedgerOpen(null);
                    if (id !== PRIMARY_RANKING_ID && !rankingDocs[id]) {
                      const d = await loadRankingElo(id);
                      setRankingDocs((s) => ({ ...s, [id]: d }));
                    }
                  }}
                  style={{ fontFamily: "'Literata', Georgia, serif", fontSize: 16, color: "var(--accent)", border: "1px solid var(--border)", borderRadius: 7, padding: "4px 10px", background: "var(--surface)" }}
                >
                  {eloRankingsFrom(sysState).filter((r) => r.id === PRIMARY_RANKING_ID || r.public || isSuper).map((r) => (
                    <option key={r.id} value={r.id}>{r.name}</option>
                  ))}
                </select>
              )}
            </div>
            <div className="points-strip">
              {Array.from({ length: 24 }).map((_, i) => (
                <div key={i} className={`point ${i % 2 === 0 ? "down" : "up"} ${i % 4 < 2 ? "a" : "b"}`} />
              ))}
            </div>
          </div>
          <div className="content">
            <div className="notice" style={{ alignItems: "flex-start" }}>
              <Info size={16} style={{ flexShrink: 0, marginTop: 1 }} />
              {/* 2026-11-06: πτυσσόμενο — κλειστό στο κινητό, ανοιχτό στον υπολογιστή */}
              <details className="elo-howto" open={!(typeof window !== "undefined" && window.matchMedia && window.matchMedia("(max-width: 600px)").matches)}>
                <summary style={{ margin: "0 0 6px 0" }}>
                  <strong>{L.eloHowTitle}</strong> — {L.eloHowLead}
                </summary>
                <p style={{ margin: "0 0 6px 0" }}>
                  {L.eloHowP1a} <code>P = 1 / (1 + 10^(−(Rᴀ−Rʙ)·√N / 2000))</code>{L.eloHowP1b}
                </p>
                <p style={{ margin: "0 0 6px 0" }}>
                  {L.eloHowP2a} <code>S = 4 × √N</code>{L.eloHowP2b}
                </p>
                <p style={{ margin: "0 0 6px 0" }}>
                  {L.eloHowWeight}
                </p>
                <p style={{ margin: 0 }}>
                  {L.eloHowP3} <strong>{L.eloHowCaveat}</strong> {L.eloHowP3b}
                </p>
              </details>
            </div>

            <p className="cal-note" style={{ marginBottom: 12 }}>
              {L.eloMembers(rankingMembersLabel(eloRankingsFrom(sysState).find((r) => r.id === eloPool) || mainRanking))}
            </p>

            {eloPool === PRIMARY_RANKING_ID && staleNotice}

            {(() => {
              const source = eloPool === PRIMARY_RANKING_ID ? eloData.players : rankingDocs[eloPool]?.players;
              // Σ1: current registry names (the stored copy may be older after a rename).
                const standings = Object.entries(source || {}).map(([k, p]) => ({ ...p, key: k, name: displayNameFor(k, p.name) })).sort((a, b) => b.rating - a.rating || a.name.localeCompare(b.name, "en"));
              if (standings.length === 0) {
                return (
                  <div className="empty-state">
                    <Award size={20} style={{ marginBottom: 6 }} />
                    <p>{L.eloEmpty}</p>
                  </div>
                );
              }
              return (
                <div className="card table-scroll" style={{ padding: 0, overflowX: "auto" }}>
                  <table className="std-table elo-table">
                    <thead>
                      <tr>
                        <th className="rank std-sticky-rank">{L.thRank}</th>
                        <th className="std-sticky-name">{L.thPlayer}</th>
                        <th>{L.eloThRating}</th>
                        <th>{L.thMatches}</th>
                        <th>{L.eloThWinPct}<br /><span className="th-sub">{L.eloThAllTime}</span></th>
                        <th>{L.eloThExperience}<br /><span className="th-sub">{L.eloThPointsPlayed}</span></th>
                        <th style={{ width: 44 }} title={L.eloLedgerTitle}></th>
                      </tr>
                    </thead>
                    <tbody>
                      {standings.map((p, i) => {
                        const pk = normalizeName(p.name);
                        const open = eloLedgerOpen === pk;
                        return (
                        <React.Fragment key={p.name}>
                        <tr>
                          <td className="rank std-sticky-rank">{i + 1}</td>
                          <td className="std-sticky-name" style={{ cursor: "pointer", fontWeight: 700 }} onClick={() => openPlayerDetail(normalizeName(p.name))}>
                            {pn(formatNameForDisplay(p.name, nameDisplayMode))}
                            {(() => {
                              const person = registry.players?.[p.key] || registry.players?.[pk];
                              const club = person && !person.guest ? clubDisplay(sysState, person.clubId, person.club) : "";
                              if (!club) return null;
                              return <div className="elo-club">{person.clubId && <span className="elo-club-dot" aria-hidden="true" style={{ background: clubColor(sysState, person.clubId) }} />}{club}</div>;
                            })()}
                          </td>
                          <td><strong>{Math.round(p.rating)}</strong></td>
                          <td>{p.matches ?? p.games}</td>
                          <td style={{ fontWeight: 700 }}>{p.matches > 0 ? `${Math.round(((p.wins ?? 0) / p.matches) * 1000) / 10}%` : "—"}</td>
                          <td>{p.experience ?? p.games * 7}</td>
                          <td>
                            {eloPool === PRIMARY_RANKING_ID && (
<button
                              className={`btn-ghost ledger-btn ${open ? "active" : ""}`}
                              title={L.eloLedgerTitle}
                              onClick={() => {
                                if (open) {
                                  setEloLedgerOpen(null);
                                  return;
                                }
                                setEloLedgerOpen(pk);
                                if (eloTimeline === null && !eloTimelineLoading) computeEloTimeline();
                              }}
                            >
                              <TrendingUp size={15} />
                            </button>
                            )}
                          </td>
                        </tr>
                        {open && (
                          <tr className="ledger-row">
                            <td colSpan={7}>
                              <div className="st-expand-inner">
                              <strong>{L.eloLedgerTitle} — {pn(formatNameForDisplay(p.name, nameDisplayMode))}</strong>
                              {renderEloLedger(pk)}
                              </div>
                            </td>
                          </tr>
                        )}
                        </React.Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              );
            })()}
          </div>
        </>
      )}
      {/* #endregion Οθόνη: Κατάταξη ELO (phase "elo") */}

      {/* #region Οθόνη: Παίκτες / μητρώο (phase "players") */}
      {/* PLAYER REGISTRY */}
      {phase === "players" && !isAdmin && (
        <div className="content">
          <div className="empty-state">Το μητρώο παικτών είναι διαθέσιμο μόνο στη διαχείριση.</div>
        </div>
      )}
      {phase === "players" && isAdmin && (
        <>
          <div className="header">
            <p className="eyebrow">{L.playersEyebrow}</p>
            <h1>{L.playersTitle}</h1>
            <div className="points-strip">
              {Array.from({ length: 24 }).map((_, i) => (
                <div key={i} className={`point ${i % 2 === 0 ? "down" : "up"} ${i % 4 < 2 ? "a" : "b"}`} />
              ))}
            </div>
          </div>
          <div className="content">
            <div className="notice">
              <Info size={16} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>Μόνο για διαχειριστή: τα στοιχεία επικοινωνίας και η συνδρομή δεν εμφανίζονται ποτέ στους επισκέπτες.</span>
            </div>

            <div className="footer-actions" style={{ marginTop: 0, marginBottom: 20 }}>
              <button className="btn-secondary" onClick={addRegistryPlayer}>
                <Plus size={16} /> Προσθήκη παίκτη
              </button>
            </div>

            <div className="filters">
              <div className="field">
                <label>{L.arSearch}</label>
                <input type="text" value={registrySearch} onChange={(e) => setRegistrySearch(e.target.value)} placeholder="e.g. Zoidis" />
              </div>
              <div style={{ width: 170 }}>
                <label>Εμφάνιση ονομάτων</label>
                <select
                  value={nameDisplayMode}
                  onChange={(e) => setNameDisplayMode(e.target.value)}
                  style={{ width: "100%", fontFamily: "'Source Sans 3', sans-serif", fontSize: 15, padding: "9px 12px", border: "1px solid var(--border)", borderRadius: 7, background: "#fff", color: "var(--ink)" }}
                >
                  <option value="normal">Όπως καταχωρίστηκαν</option>
                  <option value="upper">ΚΕΦΑΛΑΙΑ</option>
                                  </select>
              </div>
              {clubsActive(sysState) && (
                <div style={{ width: 200 }}>
                  <label>Σύλλογος</label>
                  <select
                    value={registryClubFilter}
                    onChange={(e) => setRegistryClubFilter(e.target.value)}
                    style={{ width: "100%", fontFamily: "'Source Sans 3', sans-serif", fontSize: 15, padding: "9px 12px", border: "1px solid var(--border)", borderRadius: 7, background: "#fff" }}
                  >
                    <option value="">Όλοι</option>
                    {[...clubsFrom(sysState)].filter((c) => !c.organiserOnly).sort((a, b) => a.name.localeCompare(b.name, "el")).map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                    <option value="none">Χωρίς σύλλογο</option>
                  </select>
                </div>
              )}
              <label style={{ display: "flex", gap: 6, alignItems: "center", alignSelf: "flex-end", paddingBottom: 10, fontSize: 14 }}>
                <input type="checkbox" checked={showGuests} onChange={(e) => setShowGuests(e.target.checked)} /> Εμφάνιση φιλοξενούμενων
              </label>
            </div>

            {(() => {
              const unfiltered = Object.entries(registry.players || {})
                .filter(([, p]) => showGuests || !p.guest);
              const allPlayers = unfiltered
                .filter(([, p]) => !registryClubFilter || (registryClubFilter === "none" ? !p.clubId : p.clubId === registryClubFilter))
                .filter(([, p]) => {
                      if (!registrySearch) return true;
                      const num = registrySearch.trim().replace(/^#/, "");
                      if (/^\d+$/.test(num)) return p.regNo === Number(num);
                      return matchesSearch(p.name, registrySearch, { latin: true });
                    })
                .sort((a, b) => a[1].name.localeCompare(b[1].name, "en"));
              const currentYear = new Date().getFullYear();
              const countLine = (
                <PlayersCount
                  L={L}
                  shown={allPlayers.length}
                  total={unfiltered.length}
                  clubLabel={registryClubFilter === "none" ? L.pcNoClub : registryClubFilter ? clubDisplay(sysState, registryClubFilter) || registryClubFilter : ""}
                  search={registrySearch.trim()}
                />
              );

              if (allPlayers.length === 0) {
                return (
                  <>
                    {countLine}
                    <div className="empty-state">
                      <Users size={20} style={{ marginBottom: 6 }} />
                      <p>{L.pcNone}</p>
                    </div>
                  </>
                );
              }

              return (
                <>
                {countLine}
                <div className="card" style={{ padding: 0 }}>
                  <table>
                    <thead>
                      <tr>
                        <th style={{ width: 70 }}>Α.Μ.</th>
                        <th>Παίκτης</th>
                        <th>Σύλλογος</th>
                        <th>{currentYear} status</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {allPlayers.map(([key, p]) => {
                        // 5C: a club administrator sees every player (to find someone before
                        // adding them again) but the private details, and editing on the
                        // player's card, only for the players of their clubs.
                        const mine = isSuper || adminClubIds.includes(String(p.clubId || ""));
                        const thisYear = mine ? (p.membership || []).find((m) => m.year === currentYear) : null;
                        return (
                          <tr key={key} style={{ cursor: "pointer" }} onClick={() => openPlayerDetail(key)}>
                            <td style={{ color: "var(--muted)", fontVariantNumeric: "tabular-nums" }}>{formatRegNo(p.regNo) || "—"}</td>
                            <td>
                              {formatNameForDisplay(p.name, nameDisplayMode)}
                              {p.guest && <span className="cal-note"> · φιλοξενούμενος</span>}
                              {mine && p.needsInfo && <span className="needs-info-badge"> ⚠ Λείπουν στοιχεία</span>}
                            </td>
                            <td>{clubDisplay(sysState, p.clubId, p.club) || "—"}</td>
                            <td>
                              {thisYear
                                ? `${thisYear.member ? "Member" : "Not a member"} · ${thisYear.dues ? "Dues paid" : "Dues unpaid"}`
                                : "—"}
                            </td>
                            <td style={{ textAlign: "right", color: "var(--muted)" }}>
                              <ChevronDown size={15} style={{ transform: "rotate(-90deg)" }} />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                </>
              );
            })()}
          </div>
        </>
      )}
      {/* #endregion Οθόνη: Παίκτες / μητρώο (phase "players") */}

      {/* #region Οθόνη: Καρτέλα παίκτη (phase "playerDetail") */}
      {/* PLAYER DETAIL */}
      {phase === "playerDetail" && (() => {
        const key = expandedRegistryPlayer;
        const p = key ? registry.players[key] : null;
        if (!p || !contactDraft) {
          return (
            <div className="content">
              <div className="empty-state">{L.pNotFound}</div>
            </div>
          );
        }
        const currentYear = new Date().getFullYear();
        const eloEntry = eloData.players?.[key];
        const ranked = Object.values(eloData.players || {}).sort((a, b) => b.rating - a.rating);
        const rank = eloEntry ? ranked.findIndex((r) => normalizeName(r.name) === key) + 1 : null;
        const stats = playerMatchStatsCache[key];
        const pct = (w, l) => (w + l > 0 ? Math.round((w / (w + l)) * 100) : null);
        const strongPct = stats ? pct(stats.vsStrongerW, stats.vsStrongerL) : null;
        const weakPct = stats ? pct(stats.vsWeakerW, stats.vsWeakerL) : null;
        // 2026-11-09.03: profile header — initials, name, registry no. / club, ELO and rank.
        const initials = String(p.name || "").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
        const clubName = p.clubId ? clubDisplay(sysState, p.clubId, "") : "";
        const games = eloEntry ? eloEntry.games || 0 : 0;
        const winPct = eloEntry && games ? Math.round(((eloEntry.wins || 0) / games) * 100) : null;
        const recent = eloTimeline && eloTimeline.__ledger
          ? [...(eloTimeline.__ledger[key] || [])].sort((x, y) => new Date(y.date) - new Date(x.date)).slice(0, 6)
          : null;
        return (
          <>
            <div className="header">
              <div className="profile-head">
                <div className="profile-avatar" aria-hidden="true">{initials}</div>
                <div className="profile-id">
                  <p className="eyebrow">
                    {[p.regNo ? `${L.pRegNo} ${formatRegNo(p.regNo)}` : null, clubName || null].filter(Boolean).join(" · ") || L.thPlayer}
                    {isAdmin && registry.identityVersion === 2 ? <span style={{ opacity: 0.6 }}> · ID {key}</span> : null}
                  </p>
                  <h1>{pn(formatNameForDisplay(p.name, nameDisplayMode))}</h1>
                </div>
                {eloEntry && (
                  <div className="profile-figures">
                    <div className="profile-figure"><span>ELO</span><strong className="accent">{Math.round(eloEntry.rating)}</strong><small>{mainRanking.name}</small></div>
                    <div className="profile-figure"><span>{L.thRank}</span><strong>#{rank}</strong><small>{L.pNational}</small></div>
                  </div>
                )}
              </div>
            </div>
            <div className="content">
              <div className="detail-tabs">
                {isAdmin && (
                  <button className={`detail-tab ${playerDetailTab === "contact" ? "active" : ""}`} onClick={() => setPlayerDetailTab("contact")}>
                    Επικοινωνία και συνδρομή
                  </button>
                )}
                <button className={`detail-tab ${playerDetailTab === "stats" || !isAdmin ? "active" : ""}`} onClick={() => setPlayerDetailTab("stats")}>
                  Στατιστικά αγώνων
                </button>
              </div>

              {playerDetailTab === "contact" && isAdmin && (
                <div className="card pd-contact-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 32 }}>
                  <div>
                    <label>Όνομα</label>
                    <input
                      type="text"
                      value={contactDraft.name}
                      onChange={(e) => setContactDraft({ ...contactDraft, name: e.target.value })}
                      style={{ marginBottom: 10 }}
                    />
                    <label>Σύλλογος</label>
                    {clubsActive(sysState) ? (
                      <select
                        value={contactDraft.clubId || ""}
                        onChange={(e) => setContactDraft({ ...contactDraft, clubId: e.target.value || null, club: clubDisplay(sysState, e.target.value, "") })}
                        style={{ width: "100%", marginBottom: 10, fontFamily: "'Source Sans 3', sans-serif", fontSize: 15, padding: "9px 12px", border: "1px solid var(--border)", borderRadius: 7, background: "#fff" }}
                      >
                        <option value="">—</option>
                        {[...clubsFrom(sysState)].filter((c) => !c.organiserOnly).sort((a, b) => a.name.localeCompare(b.name, "el")).map((c) => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        value={contactDraft.club}
                        onChange={(e) => setContactDraft({ ...contactDraft, club: e.target.value })}
                        style={{ marginBottom: 10 }}
                      />
                    )}
                    <label>Email</label>
                    <input
                      type="text"
                      value={contactDraft.email}
                      onChange={(e) => setContactDraft({ ...contactDraft, email: e.target.value })}
                      style={{ marginBottom: 10 }}
                    />
                    <label>Τηλέφωνο</label>
                    <input
                      type="text"
                      value={contactDraft.phone}
                      onChange={(e) => setContactDraft({ ...contactDraft, phone: e.target.value })}
                      style={{ marginBottom: 10 }}
                    />
                    <label className="live-toggle" style={{ marginBottom: 8 }} title="Παίκτης εκτός ελληνικού μητρώου (π.χ. ξένος σε ανοιχτό τουρνουά): χωρίς Αριθμό Μητρώου, κρυφός από τη λίστα εξ ορισμού">
                      <input type="checkbox" checked={!!contactDraft.guest} onChange={(e) => setContactDraft({ ...contactDraft, guest: e.target.checked })} />
                      Φιλοξενούμενος (εκτός ελληνικού μητρώου)
                    </label>
                    <label className="live-toggle" style={{ marginBottom: 8 }}>
                      <input
                        type="checkbox"
                        checked={!!contactDraft.hasDiscount}
                        onChange={(e) => setContactDraft({ ...contactDraft, hasDiscount: e.target.checked })}
                      />
                      Έκπτωση
                    </label>
                    {contactDraft.hasDiscount && (
                      <div className="row" style={{ alignItems: "center", marginBottom: 10 }}>
                        <label style={{ margin: 0 }}>Μειωμένο buy-in (€)</label>
                        <input
                          type="number"
                          style={{ width: 70 }}
                          value={contactDraft.discountAmount}
                          onChange={(e) => setContactDraft({ ...contactDraft, discountAmount: Number(e.target.value) || 0 })}
                        />
                      </div>
                    )}
                    <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                      <button className="btn-primary" onClick={() => saveContactDraft(key)}>
                        <Save size={15} /> Αποθήκευση
                      </button>
                      {!isSuper ? null : playerHasHistory(key) ? (
                        <span style={{ fontSize: 13, color: "var(--muted)" }}>Έχει ιστορικό αγώνων: δεν διαγράφεται από το μητρώο.</span>
                      ) : confirmingDeletePlayer !== key ? (
                        <button className="btn-ghost" onClick={() => setConfirmingDeletePlayer(key)}>
                          <X size={14} /> Διαγραφή παίκτη
                        </button>
                      ) : (
                        <span style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "var(--muted)" }}>
                          Αφαίρεση από το μητρώο; Τα τουρνουά, η Βαθμολογία και το ιστορικό ELO δεν επηρεάζονται.
                          <button className="btn-secondary" onClick={() => setConfirmingDeletePlayer(null)}>Άκυρο</button>
                          <button
                            className="btn-primary"
                            style={{ background: "var(--accent)" }}
                            onClick={() => {
                              deleteRegistryPlayer(key);
                              setPhase("players");
                            }}
                          >
                            Ναι, διαγραφή
                          </button>
                        </span>
                      )}
                    </div>
                    {isSuper && registry.identityVersion === 2 && (
                      <div style={{ marginTop: 10 }}>
                        {mergeFor !== key ? (
                          <button className="btn-ghost" onClick={() => { setMergeFor(key); setMergeTarget(""); }}>
                            Ένωση με άλλο πρόσωπο…
                          </button>
                        ) : (
                          <div className="delete-confirm" style={{ flexDirection: "column", alignItems: "stretch", gap: 8 }}>
                            <span>
                              Επίλεξε το πρόσωπο που είναι <strong>ο ίδιος παίκτης</strong>. Το ιστορικό και οι γραφές του περνούν στο «{p.name}» και η άλλη εγγραφή αφαιρείται.
                            </span>
                            <select value={mergeTarget} onChange={(e) => setMergeTarget(e.target.value)}>
                              <option value="">— διάλεξε —</option>
                              {Object.entries(registry.players)
                                .filter(([k]) => k !== key)
                                .sort((a, b) => a[1].name.localeCompare(b[1].name, "el"))
                                .map(([k, q]) => (
                                  <option key={k} value={k}>{q.name}</option>
                                ))}
                            </select>
                            <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13 }}>
                              <input type="checkbox" checked={mergeRecompute} onChange={(e) => setMergeRecompute(e.target.checked)} />
                              Μετά, Recompute του ELO και της Βαθμολογίας
                            </label>
                            <div style={{ display: "flex", gap: 8 }}>
                              <button className="btn-secondary" onClick={() => setMergeFor(null)}>Άκυρο</button>
                              <button className="btn-primary" disabled={!mergeTarget} onClick={() => mergePersons(key, mergeTarget, mergeRecompute)}>Ένωση</button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div>
                    <label>Ιστορικό συνδρομών</label>
                    {p.membership.length === 0 && (
                      <p style={{ fontSize: 13, color: "var(--muted)" }}>Δεν υπάρχουν ακόμη έτη συνδρομής.</p>
                    )}
                    {p.membership.map((m) => (
                      <div key={m.year} className="membership-row">
                        <strong>{m.year}</strong>
                        <select value={m.member ? "yes" : "no"} onChange={(e) => updateMembershipRow(key, m.year, "member", e.target.value === "yes")}>
                          <option value="yes">Μέλος</option>
                          <option value="no">Όχι μέλος</option>
                        </select>
                        <select value={m.dues ? "yes" : "no"} onChange={(e) => updateMembershipRow(key, m.year, "dues", e.target.value === "yes")}>
                          <option value="yes">Πληρωμένη συνδρομή</option>
                          <option value="no">Απλήρωτη συνδρομή</option>
                        </select>
                        <button className="btn-ghost" onClick={() => removeMembershipRow(key, m.year)}>
                          <X size={13} />
                        </button>
                      </div>
                    ))}
                    <div className="row" style={{ marginTop: 8 }}>
                      <div style={{ width: 100 }}>
                        <input
                          type="number"
                          value={newMembershipYear}
                          onChange={(e) => setNewMembershipYear(Number(e.target.value) || currentYear)}
                        />
                      </div>
                      <button className="btn-ghost" onClick={() => addMembershipRow(key, newMembershipYear)}>
                        <Plus size={13} /> Προσθήκη έτους
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {(playerDetailTab === "stats" || !isAdmin) && (
                <>
                {eloEntry && (
                  <div className="profile-tiles">
                    <div className="profile-tile">
                      <div className="profile-tile-label">{L.thMatches}</div>
                      <div className="profile-tile-value">{games}</div>
                      <div className="profile-tile-sub">{mainRanking.name}</div>
                    </div>
                    <div className="profile-tile">
                      <div className="profile-tile-label">{L.thWins}</div>
                      <div className="profile-tile-value">{winPct !== null ? `${winPct}%` : "—"}</div>
                      <div className="profile-tile-sub">{eloEntry.wins || 0} νίκες – {Math.max(0, games - (eloEntry.wins || 0))} ήττες</div>
                    </div>
                    <div className="profile-tile">
                      <div className="profile-tile-label">{L.eloThExperience}</div>
                      <div className="profile-tile-value">{eloEntry.experience ?? games * 7}</div>
                      <div className="profile-tile-sub">{L.pPointsPlayed}</div>
                    </div>
                    <div className="profile-tile">
                      <div className="profile-tile-label">{L.pVs}</div>
                      {stats ? (
                        <>
                          <div className="profile-tile-sub" style={{ marginTop: 4 }}>{L.pStronger}: {stats.vsStrongerW}–{stats.vsStrongerL}{strongPct !== null ? ` (${strongPct}%)` : ""}</div>
                          <div className="profile-bar"><span style={{ width: `${strongPct || 0}%` }} /></div>
                          <div className="profile-tile-sub">{L.pWeaker}: {stats.vsWeakerW}–{stats.vsWeakerL}{weakPct !== null ? ` (${weakPct}%)` : ""}</div>
                          <div className="profile-bar ink"><span style={{ width: `${weakPct || 0}%` }} /></div>
                        </>
                      ) : (
                        <div className="profile-tile-sub">{L.loading}</div>
                      )}
                    </div>
                  </div>
                )}
                <div className="card">
                  <h2 className="profile-section-title">{L.pTrend}</h2>
                  {(() => {
                    // 5D: one ranking — the main one (stored in meta/elo).
                    const eloRows = eloTimeline ? eloTimeline[key] || [] : null;
                    let winRows = null;
                    if (eloTimeline && eloTimeline.__ledger) {
                      const all = [...(eloTimeline.__ledger[key] || [])]
                        .filter((r) => !r.ret)
                        .sort((x, y) => new Date(x.date) - new Date(y.date));
                      winRows = [];
                      let w = 0;
                      let g = 0;
                      all.forEach((r, i) => {
                        g += 1;
                        if (r.result === "win") w += 1;
                        const next = all[i + 1];
                        if (!next || next.tournamentId !== r.tournamentId) winRows.push({ date: r.date, winRate: (w / g) * 100, wins: w, games: g });
                      });
                    }
                    return (
                      <PlayerTrendCharts eloRows={eloRows} winRows={winRows} eloSwitch={<span className="cal-note">{mainRanking.name}</span>} />
                    );
                  })()}

                </div>

                {recent && recent.length > 0 && (
                  <div className="card">
                    <h2 className="profile-section-title">{L.pRecent}</h2>
                    <div style={{ overflowX: "auto" }}>
                      <table className="recent-table">
                        <thead>
                          <tr><th>{L.lgTournament}</th><th>{L.lgOpponent}</th><th>{L.lgResult}</th><th style={{ textAlign: "right" }}>ELO</th></tr>
                        </thead>
                        <tbody>
                          {recent.map((r, i) => (
                            <tr key={i}>
                              <td>
                                {r.matchlist ? r.tournamentName : (
                                  <button className="history-link" onClick={() => (r.imported ? openImportPublic(r.tournamentId, { kind: "player", key }) : openTournamentFromPlayer(r.tournamentId, key))}>{r.imported ? r.tournamentName : shortTournamentLabel(r.tournamentName)}</button>
                                )}
                                <span className="cal-note" style={{ display: "block" }}>{L.tRoundN(r.round)} · {new Date(r.date).toLocaleDateString(dloc)}</span>
                              </td>
                              <td>{pn(r.opponent)} <span className="cal-note">({Math.round(r.opponentRating)})</span></td>
                              <td><span className={`recent-res ${r.result === "win" ? "w" : "l"}`} title={r.ret ? L.retShort : undefined}>{r.result === "win" ? L.wShort : L.lShort}</span></td>
                              <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                                {r.ret ? <span className="cal-note">{L.retShort}</span> : <strong className={r.delta > 0 ? "pos" : r.delta < 0 ? "neg" : ""}>{`${r.delta > 0 ? "+" : ""}${r.delta.toFixed(1)}`}</strong>}{!r.ret && eloWeightLabel(r.weight) && <span className="cal-note" title={L.eloWeightTip}> {eloWeightLabel(r.weight)}</span>}{" "}
                                <span className="cal-note">→ {Math.round(r.ratingAfter)}</span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <details className="ledger" style={{ marginTop: 12 }}>
                      <summary style={{ cursor: "pointer", fontWeight: 600 }}>
                        {L.pAllMatches((eloTimeline.__ledger[key] || []).filter((r) => !r.ret).length)}
                      </summary>
                      {renderEloLedger(key)}
                    </details>
                  </div>
                )}

                <div className="card">
                  <h2 className="profile-section-title">{L.pHistory}</h2>
                  {!playerHistoryCache[key] && <p style={{ fontSize: 13, color: "var(--muted)" }}>{L.loading}</p>}
                  {playerHistoryCache[key] && playerHistoryCache[key].length === 0 && (
                    <p style={{ fontSize: 13, color: "var(--muted)" }}>{L.pNoHistory}</p>
                  )}
                  {playerHistoryCache[key] && new Set([...playerHistoryCache[key].map((h) => h.competitionId), ...playerMatchlistGroups(importDocs, key).map((g) => g.competitionId)]).size > 1 && (
                    <div className="round-pills" style={{ margin: "6px 0 8px 0" }}>
                      {["", ...new Set([...playerHistoryCache[key].map((h) => h.competitionId), ...playerMatchlistGroups(importDocs, key).map((g) => g.competitionId)])].map((c) => (
                        <button key={c || "all"} className={`round-pill ${historyCompetition === c ? "active" : ""}`} onClick={() => setHistoryCompetition(c)}>
                          {c ? competitionName(competitionsFrom(sysState), c) : L.allF}
                        </button>
                      ))}
                    </div>
                  )}
                  {playerHistoryCache[key] && playerHistoryCache[key].length > 0 && (
                    <div className="history-table">
                      {playerHistoryCache[key].filter((h) => !historyCompetition || h.competitionId === historyCompetition).map((h, i) => (
                        <div key={i} className="history-row">
                          <span>
                            {h.imported ? (
                              <button className="history-link" onClick={() => openImportPublic(h.tournamentId, { kind: "player", key })} title={L.openTournament}>
                                {h.tournamentName}
                              </button>
                            ) : h.tournamentId && archive.some((t) => t.id === h.tournamentId) ? (
                              <button className="history-link" onClick={() => openTournamentFromPlayer(h.tournamentId, key)} title={L.openTournament}>
                                {h.tournamentName}
                              </button>
                            ) : (
                              h.tournamentName
                            )}{" "}
                            <span style={{ color: "var(--muted)" }}>({formatDate(h.date)})</span>
                          </span>
                          <strong>{h.imported ? (h.positionLabel && h.positionLabel.includes("–") ? L.placesN(h.positionLabel) : h.position ? L.placeN(h.position) : "—") : L.ptsN(h.points)}</strong>
                        </div>
                      ))}
                    </div>
                  )}

                  <PlayerMatchlists
                    groups={playerMatchlistGroups(importDocs, key).filter((g) => !historyCompetition || g.competitionId === historyCompetition)}
                    competitionLabel={(c) => competitionName(competitionsFrom(sysState), c)}
                    nameOf={(k, n) => {
                      const q = k ? registry.players[k] : null;
                      if (!q) return n;
                      if (q.guest) return <span>{pn(q.name)}<span className="cal-note"> · {L.guestShort}</span></span>;
                      return <button className="history-link" onClick={() => openPlayerDetail(k)} title={L.playerCard}>{pn(formatNameForDisplay(q.name, nameDisplayMode))}</button>;
                    }}
                  />
                </div>
                </>
              )}
            </div>
          </>
        );
      })()}
      {/* #endregion Οθόνη: Καρτέλα παίκτη (phase "playerDetail") */}

      {/* #region Οθόνη: Πίνακας Ελέγχου (phase "dashboard") */}
      {/* DASHBOARD */}
      {phase === "dashboard" && (() => {
        // 2026-11-09.05: new home page (components/HomePage.jsx).
        const today = todayLocalYMD();
        const comps = competitionsFrom(sysState);
        const upcoming = upcomingCalendarEntries(sysState, archive, calendarImports, comps, today, 4);
        const latest = homeRecent[0] || null;
        const heroKind = pickHeroState({ live: homeLive, recent: latest && latest.podium && latest.podium.length ? latest : null, today });
        const eloRanked = Object.entries(eloData.players || {}).map(([key, p]) => ({ key, ...p })).sort((a, b) => b.rating - a.rating);
        const eloTop = eloRanked.slice(0, 5).map((p, i) => {
          const person = registry.players?.[p.key];
          return { key: p.key, rank: i + 1, name: pn(person ? person.name : p.name), rating: Math.round(p.rating), club: person && person.clubId ? clubDisplay(sysState, person.clubId, "") : "" };
        });
        const standings = comps.filter((c) => homeStandings[c.id]).map((c) => {
          const h = homeStandings[c.id];
          const prog = seasonProgress(sysState, h.seasonId, archive, calendarImports);
          const zones = h.rules && h.rules.qualZones;
          const cutoff = zones ? (h.rules.cutoffR48 || h.rules.cutoffR32 || 0) : 0;
          const parts = [];
          if (prog.total) parts.push(L.hDaysDone(prog.done, prog.total));
          if (h.rules && h.rules.bestOf && h.rules.bestOf < 99) parts.push(L.hBestOf(h.rules.bestOf));
          if (zones) parts.push(L.hZoneNote);
          return {
            id: c.id, label: c.name, seasonLabel: `${L.stSeason} ${sn(h.seasonId)}`, ruleLine: parts.join(" · "),
            rows: h.rows.map((r) => ({ ...r, name: pn(r.name), zone: zones && r.rank <= cutoff })),
          };
        });
        const winnerFact = latest && latest.winner ? { label: L.hLastWinner, value: pn(latest.winner), key: latest.winnerKey, sub: `${latest.name}` } : null;
        const plRows = homeStandings[DEFAULT_COMPETITION_ID]?.rows || [];
        const stFact = plRows[0] ? { label: L.hFirstStandings, value: pn(plRows[0].name), key: plRows[0].key, sub: L.hPoints(plRows[0].total) } : null;
        const eloFact = eloTop[0] ? { label: L.hFirstElo, value: eloTop[0].name, key: eloTop[0].key, sub: `${eloTop[0].rating}` } : null;
        const fmt = (ymd) => (ymd ? new Date(`${ymd}T12:00:00`).toLocaleDateString(dloc, { day: "2-digit", month: "2-digit", year: "numeric" }) : "");
        const hero =
          heroKind === "live" ? { kind: "live", ...homeLive }
          : heroKind === "recent" ? { kind: "recent", id: latest.id, name: latest.name, dateLabel: new Date(`${latest.date}T12:00:00`).toLocaleDateString(dloc, { weekday: "long", day: "numeric", month: "long" }), players: latest.players, podium: latest.podium.map((p) => ({ ...p, name: pn(p.name) })), next: upcoming[0] ? `${upcoming[0].title.replace(/^Backgammon /, "")} · ${fmt(upcoming[0].date).slice(0, 5)}` : null }
          : { kind: "next", entry: upcoming[0] || null, days: upcoming[0] ? daysBetween(today, upcoming[0].date) : null, facts: [winnerFact, stFact, eloFact].filter(Boolean) };
        const openPlayer = (k) => { if (k && registry.players?.[k]) openPlayerDetail(k); };
        return (
          <HomePage
            seasonLabel={`${L.stSeason} ${sn(currentSeasonId(sysState, DEFAULT_COMPETITION_ID))}`}
            hero={hero}
            upcoming={upcoming}
            standings={standings}
            activeComp={homeComp}
            onPickComp={setHomeComp}
            eloTop={eloTop}
            recent={homeRecent.map((t) => ({ ...t, winner: t.winner ? t.winner.split(" · ").map(pn).join(" · ") : t.winner, dateLabel: fmt(t.date) }))}
            onOpenTournament={(id, imported) => (imported ? openImportPublic(id) : openArchived(id))}
            onOpenPlayer={openPlayer}
            nav={{
              calendar: () => setPhase("calendar"),
              archive: () => setPhase("archive"),
              elo: () => { setEloPool(PRIMARY_RANKING_ID); setEloLedgerOpen(null); setPhase("elo"); },
              season: (compId) => { if (compId) setSeasonBrowseComp(compId); if (compId && homeStandings[compId]) setSeasonBrowseYear(homeStandings[compId].seasonId); setPhase("season"); },
            }}
          >
            {isSuper && (() => {
              const lastExport = sysState.lastExportAt ? new Date(sysState.lastExportAt) : null;
              const daysSince = lastExport ? Math.floor((Date.now() - lastExport.getTime()) / 86400000) : null;
              const newerFinished = lastExport
                ? archive.filter((t) => t.status === "Completed" && new Date(t.date) > lastExport)
                : [];
              let exportMsg = "";
              if (!lastExport) exportMsg = "Δεν έχει καταγραφεί ποτέ Export All Data. Κάνε ένα αντίγραφο ασφαλείας.";
              else if (daysSince > 30) exportMsg = `Το τελευταίο Export All Data έγινε πριν ${daysSince} ημέρες.`;
              else if (newerFinished.length > 0) exportMsg = `Υπάρχουν ${newerFinished.length} τουρνουά μετά το τελευταίο Export All Data (${formatDate(sysState.lastExportAt)}).`;
              return (
                <>
                  {exportMsg && (
                    <div className="notice" style={{ borderColor: "var(--accent)", background: "var(--accent-soft)", color: "var(--ink)", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" }}>
                      <span style={{ display: "flex", gap: 8, alignItems: "center" }}>
                        <AlertTriangle size={16} style={{ flexShrink: 0 }} /> {exportMsg}
                      </span>
                      <button className="btn-secondary" onClick={exportAllData} disabled={busyActive}>
                        <Download size={15} /> Export τώρα
                      </button>
                    </div>
                  )}
                  {health && health.needsRecompute && staleReasons.length > 0 && (
                    <div className="notice" style={{ borderColor: "var(--accent)", background: "var(--accent-soft)", color: "var(--ink)", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" }}>
                      <span style={{ display: "flex", gap: 8, alignItems: "center" }}>
                        <AlertTriangle size={16} style={{ flexShrink: 0 }} /> Το ELO / η Βαθμολογία ίσως δεν ταιριάζουν με τα τουρνουά ({staleReasons.length} {staleReasons.length === 1 ? "λόγος" : "λόγοι"}).
                      </span>
                      <button className="btn-secondary" onClick={() => { setControlTab("data"); setPhase("control"); }}>Άνοιγμα Διαχείρισης</button>
                    </div>
                  )}
                </>
              );
            })()}
            {isAdmin && (
              <div className="home-admin">
                <span className="home-admin-label">Διαχείριση</span>
                <button className="btn-secondary" onClick={goToNewTournament}><Plus size={15} /> Νέο τουρνουά</button>
                <button className="btn-ghost" onClick={() => setPhase("players")}><Users size={15} /> {L.navPlayers}</button>
                <button className="btn-ghost" onClick={() => { setControlTab(isSuper ? "overview" : "competitions"); setCompPageOpen(false); setPhase("control"); }}><Lock size={15} /> {L.navControl}</button>
              </div>
            )}
          </HomePage>
        );
      })()}
      {/* #endregion Οθόνη: Πίνακας Ελέγχου (phase "dashboard") */}

      {/* #region Οθόνη: Διαχείριση (phase "control") */}
      {/* ADMIN PAGE (Build 3B1): every admin tool for running the app, in one place */}
      {phase === "control" && isAdmin && (
        <>
          <div className="header">
            <p className="eyebrow">{L.controlEyebrow}</p>
            <h1>{L.controlTitle}</h1>
            <div className="points-strip">
              {Array.from({ length: 24 }).map((_, i) => (
                <div key={i} className={`point ${i % 2 === 0 ? "down" : "up"} ${i % 4 < 2 ? "a" : "b"}`} />
              ))}
            </div>
          </div>
          <div className="content">
            {notice && (
              <div className="notice">
                <Info size={16} style={{ flexShrink: 0, marginTop: 1 }} />
                <span>{notice}</span>
              </div>
            )}

            <div className="tabs control-tabs">
              {isSuper && <button className={`tab ${controlTab === "overview" ? "active" : ""}`} onClick={() => setControlTab("overview")}>Επισκόπηση</button>}
              <button className={`tab ${controlTab === "competitions" ? "active" : ""}`} onClick={() => { setControlTab("competitions"); setCompPageOpen(false); }}>Διοργανώσεις & σύλλογοι</button>
              {isSuper && <button className={`tab ${controlTab === "rankings" ? "active" : ""}`} onClick={() => { setControlTab("rankings"); setRankingDraft(null); }}>Κατατάξεις ELO</button>}
              {isSuper && <button className={`tab ${controlTab === "data" ? "active" : ""}`} onClick={() => setControlTab("data")}>Δεδομένα</button>}
              {isSuper && <button className={`tab ${controlTab === "backup" ? "active" : ""}`} onClick={() => setControlTab("backup")}>Backup</button>}
              {isSuper && <button className={`tab ${controlTab === "settings" ? "active" : ""}`} onClick={() => setControlTab("settings")}>Ρυθμίσεις</button>}
              {isSuper && <button className={`tab ${controlTab === "admins" ? "active" : ""}`} onClick={() => setControlTab("admins")}>Διαχειριστές{pendingAdminRequests > 0 && <span className="nav-badge" title="Αιτήματα σε αναμονή">{pendingAdminRequests}</span>}</button>}
              {isSuper && <button className={`tab ${controlTab === "imports" ? "active" : ""}`} onClick={() => { setControlTab("imports"); if (importsList === null) loadImportsList(); }}>Εισαγωγές</button>}
            </div>

            {controlTab === "rankings" && isSuper && renderRankingsCard()}

            {controlTab === "overview" && (
              <>
            {/* 1. Status */}
            {(() => {
              const current = currentSeasonId(sysState, DEFAULT_COMPETITION_ID);
              const lastExport = sysState.lastExportAt ? new Date(sysState.lastExportAt) : null;
              const daysSince = lastExport ? Math.floor((Date.now() - lastExport.getTime()) / 86400000) : null;
              const healthOk = health && !(health.needsRecompute && staleReasons.length > 0);
              return (
                <div className="card control-section">
                  <h2 className="control-h">Κατάσταση εφαρμογής</h2>
                  <dl className="details-list">
                    {controlSeasons
                      .filter((y) => y < current && !seasonLocked(sysState, y))
                      .map((y) => (
                        <React.Fragment key={y}>
                          <dt>Σεζόν {sn(y)}</dt>
                          <dd style={{ color: "#9a5b00" }}>
                            Έχει τελειώσει αλλά δεν έχει κλείσει —{" "}
                            <button className="history-link" onClick={() => openCompetitionPage(seasonCompetitionId(sysState, y), y)}>κλείσιμο σεζόν</button>
                          </dd>
                        </React.Fragment>
                      ))}
                    <dt>Τρέχουσα σεζόν</dt>
                    <dd>{sn(current)}{seasonLocked(sysState, current) ? " 🔒" : ""}</dd>
                    {(() => {
                      const prog = calendarProgress(buildCalendarView(sysState, current, archive, calendarImports));
                      return (
                        <>
                          <dt>Πρόοδος σεζόν</dt>
                          <dd>
                            {prog.total > 0 ? `Αγωνιστική ${prog.done} από ${prog.total}` : "Χωρίς ημερολόγιο ακόμα"}
                            {prog.next ? ` · ${prog.next.status === "live" ? "σε εξέλιξη" : "επόμενη"}: ${formatYMD(prog.next.effectiveDate)}` : ""}
                          </dd>
                        </>
                      );
                    })()}
                    <dt>Τελευταίο Export All Data</dt>
                    <dd style={{ color: !lastExport || daysSince > 30 ? "#9a5b00" : undefined }}>
                      {lastExport ? `${formatDate(sysState.lastExportAt)} (πριν ${daysSince} ${daysSince === 1 ? "ημέρα" : "ημέρες"})` : "Ποτέ"}
                    </dd>
                    <dt>Τελευταίο Recompute</dt>
                    <dd>{builtFrom ? `${formatDate(builtFrom.at)} — ${builtFrom.tournaments} τουρνουά, ${builtFrom.matches} αγώνες` : "—"}</dd>
                    <dt>Συνέπεια δεδομένων</dt>
                    <dd style={{ color: health ? (healthOk ? "var(--win)" : "#9a5b00") : undefined }}>
                      {!health ? "Έλεγχος…" : healthOk ? "✓ ELO και Βαθμολογία ταιριάζουν με τα τουρνουά" : `⚠ ${staleReasons.length} ${staleReasons.length === 1 ? "εύρημα" : "ευρήματα"} — δες το tab «Δεδομένα»`}
                    </dd>
                    <dt>Build</dt>
                    <dd>{APP_BUILD_VERSION}</dd>
                  </dl>
                </div>
              );
            })()}

              <div className="dashboard-grid" style={{ marginTop: 4 }}>
                <button className="dashboard-card" onClick={() => openCompetitionPage(DEFAULT_COMPETITION_ID)}>
                  <span className="dashboard-card-title">Σεζόν & ημερολόγιο</span>
                  <span className="dashboard-card-desc">Premier League: σεζόν, κανόνες Βαθμολογίας, αγωνιστικές</span>
                </button>
                <button className="dashboard-card" onClick={() => { setControlTab("competitions"); setCompPageOpen(false); }}>
                  <span className="dashboard-card-title">Διοργανώσεις & σύλλογοι</span>
                  <span className="dashboard-card-desc">Διοργανώσεις, λίστα συλλόγων, ο σύλλογός σου</span>
                </button>
                <button className="dashboard-card" onClick={() => setControlTab("players")}>
                  <span className="dashboard-card-title">Παίκτες</span>
                  <span className="dashboard-card-desc">Μόνιμα ID, Αριθμός Μητρώου</span>
                </button>
                <button className="dashboard-card" onClick={() => setControlTab("data")}>
                  <span className="dashboard-card-title">Δεδομένα</span>
                  <span className="dashboard-card-desc">Έλεγχος συνέπειας, Excel, Κάδος</span>
                </button>
                <button className="dashboard-card" onClick={() => setControlTab("backup")}>
                  <span className="dashboard-card-title">Backup</span>
                  <span className="dashboard-card-desc">Export All Data, επαναφορά</span>
                </button>
                <button className="dashboard-card" onClick={() => setControlTab("settings")}>
                  <span className="dashboard-card-title">Ρυθμίσεις</span>
                  <span className="dashboard-card-desc">RSS feed, λογαριασμός</span>
                </button>
              </div>
              </>
            )}

            {controlTab === "competitions" && compPageOpen && (() => {
              // 5B.2γ: the competition page — its details, its seasons and, for
              // the chosen season, rules, calendar and closing.
              const comp = competitionsFrom(sysState).find((c) => c.id === controlCompId);
              if (!comp) return null;
              const compSeasons = seasonsOfCompetition(sysState, comp.id, controlSeasons).slice().reverse();
              const resetDrafts = () => { setCalDraft(null); setRulesDraft(null); setLockAction(null); };
              const inComp = (t) => (t.competitionId || DEFAULT_COMPETITION_ID) === comp.id;
              const eloLabel = rankingsOfCompetition(comp.id);
              return (
            <div className="card control-section">
              <button className="btn-ghost" style={{ padding: "2px 0", marginBottom: 6 }} onClick={() => { setCompPageOpen(false); setNewSeasonYear(null); resetDrafts(); }}>← Όλες οι διοργανώσεις</button>
              <h2 className="control-h">{comp.name}</h2>
              <dl className="details-list" style={{ marginTop: 8 }}>
                <dt>Σύλλογος</dt><dd>{clubDisplay(sysState, comp.ownerClubId, "—")}{isSuper && comp.ownerClubId ? <span className="cal-note"> · id για διαχειριστή συλλόγου: <code>{comp.ownerClubId}</code></span> : null}</dd>
                <dt>ELO</dt><dd>{eloLabel}</dd>
                <dt>Βαθμολογία σεζόν</dt>
                <dd>
                  <label style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
                    <input type="checkbox" checked={competitionHasStandings(comp)} onChange={() => toggleCompetitionStandings(comp)} /> {competitionHasStandings(comp) ? "Ναι" : "Όχι"}
                  </label>
                </dd>
                <dt>Τουρνουά</dt><dd>{archive.filter(inComp).length}</dd>
                <dt>Οικονομική διαχείριση</dt>
                <dd>
                  <label style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
                    <input type="checkbox" checked={competitionHasFinance(comp)} onChange={() => { setFinDraft(null); saveCompetitionFinance(comp, { hasFinance: !competitionHasFinance(comp) }); }} /> {competitionHasFinance(comp) ? "Ναι — συμμετοχή, έπαθλα, side bets, Calcutta" : "Όχι"}
                  </label>
                </dd>
              </dl>

              {competitionHasFinance(comp) && (() => {
                const cur = financeSnapshotOf(comp);
                const draft = finDraft && finDraft.compId === comp.id ? finDraft.values : null;
                return (
                  <div style={{ marginTop: 14 }}>
                    <h3 style={{ margin: "0 0 6px 0" }}>Οικονομικά</h3>
                    <p className="control-sub">Ισχύουν για κάθε τουρνουά που ξεκινά από εδώ και πέρα· τουρνουά που ήδη τρέχουν ή έχουν τελειώσει κρατούν τα δικά τους ποσά. Η έκπτωση (ποιος και πόσο) ορίζεται στον παίκτη, στο Μητρώο· ο δικαιούχος πληρώνει το ποσό της έκπτωσής του, όλο στα έπαθλα.</p>
                    {draft ? (
                      <>
                        <div className="row" style={{ flexWrap: "wrap", alignItems: "flex-end" }}>
                          {FINANCE_FIELDS.map(([k, label]) => (
                            <div key={k} style={{ width: 170 }}>
                              <label>{label} (€)</label>
                              <input type="number" min="0" value={draft[k]} onChange={(e) => setFinDraft({ compId: comp.id, values: { ...draft, [k]: e.target.value } })} />
                            </div>
                          ))}
                        </div>
                        {Number(draft.potShare) + Number(draft.orgShare) + Number(draft.venueShare) !== Number(draft.buyIn) && (
                          <p className="field-warning">⚠ Τα μερίδια (έπαθλα + φορέας + χώρος) δεν αθροίζουν στη συμμετοχή.</p>
                        )}
                        <div className="row">
                          <button className="btn-secondary" onClick={() => setFinDraft(null)}>Άκυρο</button>
                          <button className="btn-primary" disabled={FINANCE_FIELDS.some(([k]) => draft[k] === "" || isNaN(Number(draft[k])) || Number(draft[k]) < 0)} onClick={async () => {
                            const finance = {};
                            FINANCE_FIELDS.forEach(([k]) => { finance[k] = Number(draft[k]); });
                            if (await saveCompetitionFinance(comp, { finance })) { setFinDraft(null); showToast("Τα οικονομικά της διοργάνωσης αποθηκεύτηκαν· ισχύουν από το επόμενο τουρνουά."); }
                          }}>Αποθήκευση</button>
                        </div>
                      </>
                    ) : (
                      <>
                        <dl className="details-list">
                          {FINANCE_FIELDS.map(([k, label]) => (<React.Fragment key={k}><dt>{label}</dt><dd>{cur[k]}€</dd></React.Fragment>))}
                        </dl>
                        <button className="btn-secondary" style={{ marginTop: 8 }} onClick={() => setFinDraft({ compId: comp.id, values: Object.fromEntries(FINANCE_FIELDS.map(([k]) => [k, String(cur[k])])) })}>
                          <Pencil size={14} /> Αλλαγή ποσών
                        </button>
                      </>
                    )}
                  </div>
                );
              })()}

              <h3 style={{ margin: "18px 0 6px 0" }}>Σεζόν</h3>
              {compSeasons.length > 0 ? (
                <table className="cal-table">
                  <thead><tr><th>Σεζόν</th><th>Κατάσταση</th><th>Τουρνουά</th><th></th>{competitionHasStandings(comp) && <th></th>}</tr></thead>
                  <tbody>
                    {compSeasons.map((s) => (
                      <tr key={s.id} style={controlSeasonYear === s.id ? { background: "var(--accent-soft, #f3efe6)" } : undefined}>
                        <td><strong>{s.name}</strong> <span className="cal-note">id: <code>{s.id}</code></span></td>
                        <td>{seasonLocked(sysState, s.id) ? "Κλειστή 🔒" : "Ανοιχτή"}</td>
                        {(() => {
                          const imported = importsCountFor(importsList, comp.id, s.id);
                          return <td>{archive.filter((t) => inComp(t) && Number(t.seasonYear) === s.id).length + imported}{imported > 0 && <div style={{ fontSize: 12, color: "var(--muted)" }}>από τα οποία {imported} εισαγωγές</div>}</td>;
                        })()}
                        <td>
                          {controlSeasonYear === s.id ? <span className="cal-note">επιλεγμένη</span> : (
                            <button className="btn-ghost" style={{ padding: "2px 6px" }} onClick={() => { setControlSeasonYear(s.id); resetDrafts(); }}>Άνοιγμα</button>
                          )}
                        </td>
                        {competitionHasStandings(comp) && (
                          <td>
                            <button className="btn-ghost" style={{ padding: "2px 6px" }} title="Ξαναχτίζει τη Βαθμολογία αυτής της σεζόν από τα επίσημα τουρνουά της· η ELO δεν αλλάζει" disabled={busyActive} onClick={() => {
                              if (window.confirm(`Recompute της Βαθμολογίας της σεζόν ${s.name}: ξαναχτίζεται από τα επίσημα τουρνουά της (και τις εισαγωγές που μετράνε στη Βαθμολογία). Η ELO δεν αλλάζει. Συνέχεια;`)) recomputeEloAndSeasonFromScratch(undefined, { scope: { season: s.id } });
                            }}><RefreshCw size={13} /> Recompute Βαθμολογίας</button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p className="control-sub">Η διοργάνωση δεν έχει ακόμα σεζόν.</p>
              )}
              {newSeasonYear === null ? (
                <button className="btn-secondary" style={{ marginTop: 10 }} onClick={() => setNewSeasonYear("")}>
                  <Plus size={14} /> Νέα σεζόν
                </button>
              ) : (
                <div className="row" style={{ alignItems: "flex-end", marginTop: 10 }}>
                  <div style={{ width: 180 }}>
                    <label>Όνομα σεζόν</label>
                    <input type="text" value={newSeasonYear} placeholder="π.χ. 2027 ή 2026–27" onChange={(e) => setNewSeasonYear(e.target.value)} />
                  </div>
                  <span style={{ fontSize: 13, color: "var(--muted)", paddingBottom: 10 }}>{compSeasons.length > 0 ? "Οι κανόνες αντιγράφονται από την πιο πρόσφατη σεζόν αυτής της διοργάνωσης." : "Πρώτη σεζόν: οι κανόνες μπαίνουν με τις αρχικές τιμές, προς έλεγχο, χωρίς ζώνες πρόκρισης."}</span>
                  <button className="btn-secondary" onClick={() => setNewSeasonYear(null)}>Άκυρο</button>
                  <button className="btn-primary" onClick={createSeason} disabled={!String(newSeasonYear).trim()}>Δημιουργία</button>
                </div>
              )}
              {compSeasons.some((s) => s.id === controlSeasonYear) && (
                <div className="control-season" style={{ marginTop: 16 }}>
                  {renderSeasonRulesCard(controlSeasonYear)}
                  {renderCalendarCard(controlSeasonYear)}
                  {renderSeasonCloseCard(controlSeasonYear)}
                </div>
              )}
            </div>
              );
            })()}

            {controlTab === "competitions" && !compPageOpen && (
              <>
            <div className="card control-section">
              <h2 className="control-h">Διοργανώσεις & σύλλογοι</h2>
              {renderCompetitionsCard()}
              {isSuper && (
              <div className="control-sub-card">
                <strong>Σύλλογοι</strong>
                  <>
                    <p className="control-sub" style={{ marginTop: 6 }}>
                      Η λίστα συλλόγων που χρησιμοποιούν παίκτες και τουρνουά. Ο σύλλογός σου είναι η προεπιλογή σε κάθε νέο τουρνουά.
                    </p>
                    <table className="cal-table">
                      <thead>
                        <tr><th>Σύλλογος</th><th title="Χρώμα στο Ημερολόγιο">Χρώμα</th><th>Παίκτες</th><th>Ο σύλλογός μου</th><th title="Φορέας διοργανώσεων — δεν εμφανίζεται στους παίκτες">Φορέας</th><th></th></tr>
                      </thead>
                      <tbody>
                        {[...clubsFrom(sysState)]
                          .sort((a, b) => a.name.localeCompare(b.name, "el"))
                          .map((c) => (
                            <tr key={c.id}>
                              <td>
                                {clubDraft && clubDraft.id === c.id ? (
                                  <input type="text" value={clubDraft.name} onChange={(e) => setClubDraft({ ...clubDraft, name: e.target.value })} />
                                ) : (
                                  c.name
                                )}
                                <div className="cal-note" style={{ display: "flex", gap: 6, alignItems: "center" }}>
                                  id: <code>{c.id}</code>
                                  <button className="btn-ghost" style={{ padding: "0 4px" }} title="Αντιγραφή id (για το clubIds ενός διαχειριστή συλλόγου)" onClick={() => { navigator.clipboard?.writeText(c.id).then(() => showToast("Το id αντιγράφηκε."), () => showToast(c.id)); }}><Copy size={12} /></button>
                                </div>
                              </td>
                              <td style={{ whiteSpace: "nowrap" }}>
                                <input type="color" key={`${c.id}-${c.color || "auto"}`} defaultValue={clubColor(sysState, c.id)} onBlur={(e) => { if (e.target.value !== clubColor(sysState, c.id)) saveClubColor(c, e.target.value); }} title="Χρώμα στο Ημερολόγιο" style={{ width: 34, height: 24, padding: 0, border: "none", background: "none", cursor: "pointer" }} />
                                {c.color && <button className="btn-ghost" style={{ padding: "0 4px", fontSize: 11 }} title="Επαναφορά στο αυτόματο χρώμα" onClick={() => saveClubColor(c, "")}>αυτόματο</button>}
                              </td>
                              <td>{Object.values(registry.players).filter((p) => p.clubId === c.id).length}</td>
                              <td>
                                {!c.organiserOnly && <input type="radio" name="home-club" checked={sysState.homeClubId === c.id} onChange={() => setHomeClubId(c.id)} />}
                              </td>
                              <td>
                                <input type="checkbox" checked={!!c.organiserOnly} onChange={() => toggleClubOrganiserOnly(c)} disabled={sysState.homeClubId === c.id} />
                              </td>
                              <td style={{ whiteSpace: "nowrap" }}>
                                {clubDraft && clubDraft.id === c.id ? (
                                  <>
                                    <button className="btn-ghost" onClick={() => setClubDraft(null)}>Άκυρο</button>
                                    <button className="btn-secondary" onClick={saveClubDraft}>Αποθήκευση</button>
                                  </>
                                ) : (
                                  <button className="btn-ghost" style={{ padding: "2px 6px" }} onClick={() => setClubDraft({ id: c.id, name: c.name })} title="Μετονομασία">
                                    <Pencil size={13} />
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                    {clubDraft && !clubDraft.id ? (
                      <div className="row" style={{ marginTop: 10, alignItems: "flex-end" }}>
                        <div className="field">
                          <label>Νέος σύλλογος</label>
                          <input type="text" value={clubDraft.name} onChange={(e) => setClubDraft({ ...clubDraft, name: e.target.value })} />
                        </div>
                        <button className="btn-secondary" onClick={() => setClubDraft(null)}>Άκυρο</button>
                        <button className="btn-primary" onClick={saveClubDraft} disabled={!clubDraft.name.trim()}>Προσθήκη</button>
                      </div>
                    ) : (
                      <button className="btn-secondary" style={{ marginTop: 10 }} onClick={() => setClubDraft({ name: "" })}>
                        <Plus size={14} /> Νέος σύλλογος
                      </button>
                    )}
                  </>
              </div>
              )}
            </div>
              </>
            )}

            {controlTab === "data" && (
              <>
            {/* 4. Data */}
            <div className="card control-section">
              <h2 className="control-h">Δεδομένα</h2>
              {recomputePanel}
              <div className="footer-actions" style={{ marginTop: 12 }}>
                <button className="btn-secondary" onClick={() => setPhase("trash")}>
                  <Trash2 size={15} /> Κάδος ({trash.length})
                </button>
              </div>
            </div>
              </>
            )}

            {controlTab === "backup" && (
              <>
            {/* 5. Backup */}
            <div className="card control-section">
              <h2 className="control-h">Backup</h2>
              <p className="control-sub">
                Πλήρες αντίγραφο όλων των δεδομένων σε αρχείο. Τελευταίο: {sysState.lastExportAt ? formatDate(sysState.lastExportAt) : "ποτέ"}.
              </p>
              <button className="btn-secondary" onClick={exportAllData} disabled={busyActive}>
                <Download size={15} /> Export All Data (πλήρες αντίγραφο ασφαλείας)
              </button>
            </div>

            {/* 8. Danger zone */}
            <div className="card control-section control-danger">
              <h2 className="control-h">Επικίνδυνες ενέργειες</h2>
              <p className="control-sub">
                Η επαναφορά από backup <strong>αντικαθιστά όλα τα τρέχοντα δεδομένα</strong> (μητρώο, ELO, κατάλογο, σεζόν, τουρνουά) με εκείνα του αρχείου. Κάνε πρώτα Export All Data.
              </p>
              {!confirmingRestore ? (
                <button className="btn-secondary" onClick={() => setConfirmingRestore(true)}>
                  <Upload size={15} /> Επαναφορά από backup…
                </button>
              ) : (
                <span style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <strong style={{ fontSize: 14 }}>Σίγουρα; Τα τρέχοντα δεδομένα θα αντικατασταθούν.</strong>
                  <button className="btn-ghost" onClick={() => setConfirmingRestore(false)}>Άκυρο</button>
                  <button
                    className="btn-primary"
                    style={{ background: "#c0392b" }}
                    onClick={() => {
                      setConfirmingRestore(false);
                      fullBackupInputRef.current?.click();
                    }}
                  >
                    Επιλογή αρχείου backup
                  </button>
                </span>
              )}
              <input type="file" accept="application/json" ref={fullBackupInputRef} onChange={importAllData} style={{ display: "none" }} />
            </div>
              </>
            )}

            {controlTab === "imports" && renderImportsTab()}

            {controlTab === "admins" && isSuper && authUser && (
              <AdminUsersPanel
                registry={registry}
                clubs={clubsFrom(sysState)}
                me={{ uid: authUser.uid, email: authUser.email }}
                loadUsers={listAdminUsersStrict}
                loadAccounts={listAccountsStrict}
                loadUserStrict={loadUserDocStrict}
                save={saveAdminUserChecked}
                loadRequests={listAdminRequestsStrict}
                decideRequest={decideAdminRequestChecked}
                onRequestsChanged={onAdminRequestsChanged}
                onOpenPlayer={openPlayerDetail}
                showToast={showToast}
              />
            )}

            {controlTab === "settings" && (
              <>
            {/* 6. Publishing */}
            <div className="card control-section">
              <h2 className="control-h">Δημοσίευση (RSS feed για το bgfed.gr)</h2>
              {!confirmingClearFeed ? (
                <button className="btn-secondary" onClick={() => setConfirmingClearFeed(true)}>
                  <X size={15} /> Άδειασμα RSS feed
                </button>
              ) : (
                <span style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "var(--muted)", flexWrap: "wrap" }}>
                  Σίγουρα; Δεν επηρεάζει άρθρα που έχουν ήδη μπει στο bgfed.gr.
                  <button className="btn-ghost" onClick={() => setConfirmingClearFeed(false)}>Άκυρο</button>
                  <button className="btn-secondary" onClick={() => { clearFeed(); setConfirmingClearFeed(false); }}>Ναι, άδειασμα</button>
                </span>
              )}
            </div>

            {/* 7. Security */}
            {!inIframe && (
              <div className="card control-section">
                <h2 className="control-h">Ασφάλεια</h2>
                <p className="control-sub" style={{ margin: 0 }}>
                  Συνδεδεμένος ως <strong>{authUser ? authUser.email || authUser.uid : "—"}</strong>. Κάθε διαχειριστής μπαίνει με τον δικό του λογαριασμό (Google ή email).
                  Η λίστα διαχειριστών αλλάζει μόνο από το Firebase console (συλλογή <code>users</code>).
                </p>
              </div>
            )}
              </>
            )}

          </div>
        </>
      )}
      {/* #endregion Οθόνη: Διαχείριση (phase "control") */}

      {/* #region Οθόνη: Αρχείο τουρνουά (phase "archive") */}
      {/* TOURNAMENT ARCHIVE */}
      {phase === "archive" && (
        <>
          <div className="header">
            <p className="eyebrow">{L.archiveEyebrow}</p>
            <h1>{L.archiveTitle}</h1>
            <div className="points-strip">
              {Array.from({ length: 24 }).map((_, i) => (
                <div key={i} className={`point ${i % 2 === 0 ? "down" : "up"} ${i % 4 < 2 ? "a" : "b"}`} />
              ))}
            </div>
          </div>
          <div className="content">
            {notice && (
              <div className="notice">
                <Info size={16} style={{ flexShrink: 0, marginTop: 1 }} />
                <span>{notice}</span>
              </div>
            )}

            {isAdmin && (
              <div className="footer-actions" style={{ marginTop: 0, marginBottom: 20 }}>
                <button className="btn-primary" onClick={goToNewTournament}>
                  <Plus size={16} /> Νέο τουρνουά
                </button>
              </div>
            )}

            <div className="filters">
              <div className="field">
                <label>{L.arSearch}</label>
                <input type="text" value={searchName} onChange={(e) => setSearchName(e.target.value)} placeholder={L.arSearchPh} />
              </div>
              <div className="field">
                <label>{L.arFrom}</label>
                <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
              </div>
              <div className="field">
                <label>{L.arTo}</label>
                <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
              </div>
              <div style={{ width: 180 }}>
                <label>{L.stCompetition}</label>
                <select value={archiveCompetition} onChange={(e) => { const comp = e.target.value; setArchiveCompetition(comp); if (archiveSeason && !archiveSeasonsFor(comp).includes(Number(archiveSeason))) setArchiveSeason(""); }} style={{ width: "100%", fontFamily: "'Source Sans 3', sans-serif", fontSize: 15, padding: "9px 12px", border: "1px solid var(--border)", borderRadius: 7, background: "#fff" }}>
                  <option value="">{L.allF}</option>
                  {competitionsFrom(sysState).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div style={{ width: 140 }}>
                <label>{L.stSeason}</label>
                <select value={archiveSeason} onChange={(e) => setArchiveSeason(e.target.value)} style={{ width: "100%", fontFamily: "'Source Sans 3', sans-serif", fontSize: 15, padding: "9px 12px", border: "1px solid var(--border)", borderRadius: 7, background: "#fff" }}>
                  <option value="">{L.allF}</option>
                  {archiveSeasonOptions.map((y) => <option key={y} value={y}>{sn(y)}</option>)}
                </select>
              </div>
            </div>

            {visibleArchive.length === 0 && (
              <div className="empty-state">
                <Search size={20} style={{ marginBottom: 6 }} />
                <p>{archiveHasFilter ? L.arNoneFiltered : L.arNone}</p>
              </div>
            )}

            {visibleArchive.map((t) => (
              <div className="archive-row" key={t.id} onClick={() => (t.imported ? openImportPublic(t.id, { kind: "archive" }) : openArchived(t.id))}>
                <span className="archive-name">
                  {t.name}
                  {!t.isOfficial && <span className="status-chip test" style={{ marginLeft: 8 }}>{L.arTest}</span>}
                  {t.imported && <span className="status-chip imported" style={{ marginLeft: 8 }}>{L.arImported}</span>}
                  {t.format === "knockout" && <span className="status-chip imported" style={{ marginLeft: 8 }}>{L.koFormat}</span>}
                </span>
                <span className="archive-meta">
                  <span className="cal-note">
                    {L.stSeason} {(Number(t.seasonYear) || seasonForDate(t.date)) ? sn(Number(t.seasonYear) || seasonForDate(t.date)) : "—"} · {competitionName(competitionsFrom(sysState), t.competitionId || DEFAULT_COMPETITION_ID)}
                  </span>
                  {new Date(t.date).toLocaleDateString(dloc)}
                  <span className={`status-chip ${t.status === "Completed" ? "done" : "live"}`}>{t.status === "Completed" ? L.tFinished : L.tInProgress}</span>
                </span>
              </div>
            ))}

            {!archiveHasFilter && filteredArchive.length > 10 && !showAllArchive && (
              <button className="btn-ghost" onClick={() => setShowAllArchive(true)}>
                {L.arShowAll(filteredArchive.length)}
              </button>
            )}
          </div>
        </>
      )}
      {/* #endregion Οθόνη: Αρχείο τουρνουά (phase "archive") */}

      {/* #region Οθόνη: Εισαγόμενο τουρνουά (phase "imported") */}
      {/* IMPORTED TOURNAMENT (public, read-only) */}
      {phase === "imported" && importView && (
        <>
          <div className="header">
            <p className="eyebrow">{competitionName(competitionsFrom(sysState), importCompetitionId(importView.doc))} · {importDateLabel(importView.doc)}</p>
            <h1>{importView.doc.name}</h1>
            <div className="points-strip">
              {Array.from({ length: 24 }).map((_, i) => (
                <div key={i} className={`point ${i % 2 === 0 ? "down" : "up"} ${i % 4 < 2 ? "a" : "b"}`} />
              ))}
            </div>
          </div>
          <div className="content">
            <button className="btn-secondary" onClick={backFromImport} style={{ marginBottom: 12 }}>
              <ArrowLeft size={15} /> {importReturn?.kind === "player" ? L.imBackPlayer(registry.players[importReturn.key]?.name || "") : L.imBackTournaments}
            </button>
            <p className="cal-note" style={{ marginBottom: 12 }}>
              {L.imBanner(importView.doc.sourceName || L.imExternal, clubDisplay(sysState, sysState.homeClubId, L.imFederation))}
            </p>
            {renderImportBody(false)}
          </div>
        </>
      )}
      {/* #endregion Οθόνη: Εισαγόμενο τουρνουά (phase "imported") */}

      {/* #region Οθόνη: Κάδος (phase "trash") */}
      {/* TRASH */}
      {phase === "trash" && (
        <>
          <div className="header">
            <p className="eyebrow">Διαχείριση</p>
            <h1>Κάδος τουρνουά</h1>
            <div className="points-strip">
              {Array.from({ length: 24 }).map((_, i) => (
                <div key={i} className={`point ${i % 2 === 0 ? "down" : "up"} ${i % 4 < 2 ? "a" : "b"}`} />
              ))}
            </div>
          </div>
          <div className="content">
            {!isAdmin ? (
              <div className="empty-state">Ο κάδος είναι διαθέσιμος μόνο σε Admin.</div>
            ) : (
              <>
                <div className="footer-actions" style={{ marginTop: 0, marginBottom: 16, flexWrap: "wrap" }}>
                  <button className="btn-secondary" onClick={() => { setControlTab("data"); setPhase("control"); }}>
                    <ArrowLeft size={15} /> Πίσω στη Διαχείριση
                  </button>
                  {isSuper && (
                    <EmptyTrashControl
                      count={trash.filter((t) => !t.isOfficial).length}
                      officialCount={trash.filter((t) => t.isOfficial).length}
                      exportFresh={!!sysState.lastExportAt && Date.now() - new Date(sysState.lastExportAt).getTime() < 24 * 3600 * 1000}
                      lastExportAt={sysState.lastExportAt}
                      onExport={exportAllData}
                      onConfirm={emptyTrash}
                      busy={trashBusy || busyActive}
                    />
                  )}
                </div>
                <div className="notice">
                  <Info size={16} style={{ flexShrink: 0, marginTop: 1 }} />
                  <span>
                    Τα τουρνουά στον κάδο δεν μετράνε σε Βαθμολογία, ELO και Στατιστικά, αλλά μένουν αποθηκευμένα και μπορούν να επανέλθουν. Ένα επίσημο τουρνουά δεν διαγράφεται οριστικά: πρέπει πρώτα να σημειωθεί ως ανεπίσημο.
                  </span>
                </div>
                {trash.length === 0 ? (
                  <div className="empty-state"><p>Ο κάδος είναι άδειος.</p></div>
                ) : (
                  [...trash]
                    .sort((a, b) => String(b.deletedAt || "").localeCompare(String(a.deletedAt || "")))
                    .map((entry) => (
                      <TrashRow
                        key={entry.id}
                        entry={entry}
                        busy={trashBusy}
                        action={trashAction && trashAction.id === entry.id ? trashAction.type : null}
                        onAction={(type) => setTrashAction(type ? { type, id: entry.id } : null)}
                        onRestore={(rec) => restoreFromTrash(entry.id, rec)}
                        onPurge={() => purgeFromTrash(entry.id)}
                        onUnofficial={() => markTrashedUnofficial(entry.id)}
                      />
                    ))
                )}
              </>
            )}
          </div>
        </>
      )}
      {/* #endregion Οθόνη: Κάδος (phase "trash") */}

      {/* #region Οθόνη: Νέο τουρνουά (phase "setup") */}
      {/* SETUP */}
      {phase === "setup" && !isAdmin && (
        <div className="content">
          <div className="empty-state">
            {isAdminAny && !isSuper
              ? "Δεν υπάρχει ακόμη διοργάνωση του συλλόγου σου. Φτιάξε πρώτα μία στη Διαχείριση → Διοργανώσεις & σύλλογοι → «Νέα διοργάνωση», και μετά ξαναπάτησε «Νέο τουρνουά»."
              : "Creating a tournament is only available in Admin mode."}
          </div>
        </div>
      )}
      {phase === "setup" && isAdmin && (() => {
        // 2026-11-09.04: two columns — settings | players (list right under the input, newest first).
        const sideBet = sideBets.find((b) => b.id === "default-sidebet");
        const sideCount = sideBet?.participantIds.length || 0;
        const comp = competitionById(competitionId);
        const compName = competitionName(competitionsFrom(sysState), competitionId);
        const countsElo = isOfficial && countsTowardRatings({ isOfficial: true, competitionId });
        const countsSt = isOfficial && countsTowardStandings({ isOfficial: true, competitionId });
        const countsText = countsElo && countsSt ? `ELO και Βαθμολογία ${compName}` : countsElo ? "μόνο ELO" : countsSt ? `μόνο Βαθμολογία ${compName}` : "τίποτα (δοκιμαστικό ή εκτός κατάταξης)";
        const dateLong = createdAt ? new Date(createdAt).toLocaleDateString("el-GR", { weekday: "long", day: "2-digit", month: "2-digit", year: "numeric" }) : "—";
        const shown = [...players].reverse();
        const selectStyle = { width: "100%", fontFamily: "'Source Sans 3', sans-serif", fontSize: 15, padding: "9px 12px", border: "1px solid var(--border)", borderRadius: 8, background: "var(--surface)" };
        return (
        <>
          <div className="header">
            <p className="eyebrow">Διαχείριση</p>
            <h1>Νέο τουρνουά</h1>
          </div>
          <div className="content" style={{ maxWidth: 1240 }}>
            {notice && (
              <div className="notice">
                <Info size={16} style={{ flexShrink: 0, marginTop: 1 }} />
                <span>{notice}</span>
              </div>
            )}
            <div className="setup-grid">
            <div className="card setup-col">
              <h2 className="profile-section-title">Ρυθμίσεις</h2>
              <div className="setup-field">
                <label>Μορφή</label>
                <select
                  value={format}
                  onChange={(e) => {
                    const next = e.target.value === "knockout" ? "knockout" : "swiss";
                    if (next === format) return;
                    setFormat(next);
                    if (next === "knockout") {
                      // A knockout has no elimination, rounds or live standings.
                      setEliminateAfterLosses(null);
                      setLiveStandingsEnabled(false);
                    } else {
                      setTotalRounds(5);
                      setLiveStandingsEnabled(true);
                    }
                  }}
                  style={selectStyle}
                >
                  <option value="swiss">Ελβετικό</option>
                  <option value="knockout">Νοκ-άουτ (ταμπλό)</option>
                </select>
              </div>
              {(() => {
                const view = buildCalendarView(sysState, seasonYear, archive, calendarImports);
                const options = view.filter((e) => !e.tournament || e.id === calendarEntryId);
                if (view.length === 0) return null;
                return (
                  <div className="setup-field">
                    <label>Αγωνιστική ημερολογίου</label>
                    <select
                      value={calendarEntryId || ""}
                      onChange={(e) => applyCalendarEntry(view.find((x) => x.id === e.target.value) || null, seasonYear)}
                      style={selectStyle}
                    >
                      <option value="">Χωρίς αγωνιστική (έκτακτο/δοκιμαστικό)</option>
                      {options.map((e) => (
                        <option key={e.id} value={e.id}>
                          {(e.day ? `Ημέρα ${e.day}` : competitionName(competitionsFrom(sysState), e.competitionId))} — {formatYMD(e.effectiveDate)}
                        </option>
                      ))}
                    </select>
                  </div>
                );
              })()}
              <p className="setup-dateline">
                {dateLong} · σεζόν {sn(seasonYear)} ·{" "}
                <button type="button" className="history-link" onClick={() => setShowSetupDate((v) => !v)}>{showSetupDate ? "κλείσιμο" : "αλλαγή"}</button>
              </p>
              {showSetupDate && (
                <div className="setup-two">
                  <div className="setup-field">
                    <label>Ημερομηνία</label>
                    <input
                      type="date"
                      required
                      value={isoToLocalYMD(createdAt)}
                      onChange={(e) => {
                        if (!e.target.value) return;
                        const nextIso = withLocalDate(createdAt, e.target.value);
                        setCreatedAt(nextIso);
                      }}
                    />
                  </div>
                  <div className="setup-field">
                    <label>Σεζόν</label>
                    {renderSeasonSelect(competitionId, seasonYear, setSeasonYear)}
                  </div>
                </div>
              )}
              {calendarEntryId && !showSetupName ? (
                <p className="setup-nameline">
                  <strong>{tournamentName || "—"}</strong>{" "}
                  · <button type="button" className="history-link" onClick={() => setShowSetupName(true)}>αλλαγή ονόματος</button>
                </p>
              ) : (
                <div className="setup-field">
                  <label>Όνομα τουρνουά</label>
                  <input type="text" value={tournamentName} onChange={(e) => setTournamentName(e.target.value)} placeholder="π.χ. 14ο Πανελλήνιο Πρωτάθλημα" />
                </div>
              )}
              {!isKO && (<>
              <div className="setup-field">
                <label>Αποκλεισμός</label>
                <select
                  value={eliminateAfterLosses || ""}
                  onChange={(e) => {
                    const n = cleanEliminateAfter(e.target.value);
                    // Switching it on starts at «until one is left»; off goes back to 5 rounds.
                    if (n && !eliminateAfterLosses) setTotalRounds(0);
                    if (!n && eliminateAfterLosses) setTotalRounds(5);
                    setEliminateAfterLosses(n);
                  }}
                >
                  <option value="">Χωρίς αποκλεισμό</option>
                  {Array.from({ length: ELIMINATION_MAX }, (_, i) => i + 1).map((n) => (
                    <option key={n} value={n}>Με {n} {n === 1 ? "ήττα" : "ήττες"}</option>
                  ))}
                </select>
                {eliminateAfterLosses && (
                  <span className="cal-note">Όποιος φτάσει τις {eliminateAfterLosses} {eliminateAfterLosses === 1 ? "ήττα" : "ήττες"} βγαίνει από την κλήρωση. Η Α.Α. και η διπλή Α.Α. μετράνε ως ήττα. Ο παίκτης που απενεργοποιείται θεωρείται ότι αποχώρησε.</span>
                )}
              </div>
              <div className="setup-two">
                <div className="setup-field">
                  <label>Γύροι</label>
                  {eliminateAfterLosses ? (
                    <div style={{ display: "flex", gap: 8 }}>
                      <select value={totalRounds ? "max" : "until"} onChange={(e) => setTotalRounds(e.target.value === "max" ? 5 : 0)}>
                        <option value="until">Μέχρι να μείνει ένας</option>
                        <option value="max">Το πολύ…</option>
                      </select>
                      {totalRounds > 0 && (
                        <input type="number" min={1} max={15} value={totalRounds} style={{ width: 70 }} onChange={(e) => setTotalRounds(Math.max(1, Math.min(15, Number(e.target.value) || 5)))} />
                      )}
                    </div>
                  ) : (
                    <input type="number" min={3} max={9} value={totalRounds} onChange={(e) => setTotalRounds(Math.max(3, Math.min(9, Number(e.target.value) || 5)))} />
                  )}
                </div>
                <div className="setup-field">
                  <label>Μήκος αγώνα</label>
                  <input type="number" min={1} max={25} value={matchLength} onChange={(e) => setMatchLength(Math.max(1, Math.min(25, Number(e.target.value) || 7)))} />
                </div>
              </div>
              </>)}
              {isKO && (() => {
                const info = bracketInfo(players.length);
                const keys = lengthKeysFor(info.size);
                const lens = cleanLengths({ ...koLengths, base: matchLength }, info.size);
                const labels = { base: "Μήκος αγώνα", qf: "Προημιτελικοί", sf: "Ημιτελικοί", final: "Τελικός" };
                const setLen = (k, v) => {
                  const n = Math.max(1, Math.min(25, Number(v) || 7));
                  if (k === "base") setMatchLength(n);
                  else setKoLengths((prev) => ({ ...prev, [k]: n }));
                };
                return (
                  <div className="setup-field">
                    <div className="setup-two" style={{ flexWrap: "wrap" }}>
                      {keys.map((k) => (
                        <div className="setup-field" key={k} style={{ minWidth: 110 }}>
                          <label>{labels[k]}</label>
                          <input type="number" min={1} max={25} value={lens[k]} onChange={(e) => setLen(k, e.target.value)} />
                        </div>
                      ))}
                    </div>
                    <span className="cal-note">
                      {players.length >= KO_MIN_PLAYERS
                        ? `Ταμπλό ${info.size} · ${info.byes} bye · ${info.rounds} γύροι + μικρός τελικός (στο μήκος των ημιτελικών). Τυχαία κλήρωση. Αν ο μικρός τελικός δεν γίνει, δώσε διπλή Α.Α. → κοινή 3η θέση.`
                        : `Το νοκ-άουτ χρειάζεται ${KO_MIN_PLAYERS} έως ${KO_MAX_PLAYERS} παίκτες. Μήκη σε πόντους.`}
                    </span>
                  </div>
                );
              })()}
              <div className="setup-field">
                <label className="setup-label-row">
                  <span>Διοργάνωση</span>
                  <span className="cal-note">Σύλλογος: {comp && comp.ownerClubId ? clubDisplay(sysState, comp.ownerClubId, "—") : "—"}</span>
                </label>
                <select
                  value={competitionId}
                  onChange={(e) => { setCompetitionId(e.target.value); setSeasonYear(currentSeasonId(sysState, e.target.value, controlSeasons)); }}
                  style={selectStyle}
                >
                  {competitionsFrom(sysState).filter((c) => canEditCompetition(c.id) || c.id === competitionId).map((c) => (
                    <option key={c.id} value={c.id}>{competitionLabel(sysState, c)}</option>
                  ))}
                </select>
              </div>
              {(!countsTowardRatings({ isOfficial: true, competitionId }) || !countsTowardStandings({ isOfficial: true, competitionId })) && (
                <p className="field-warning" style={{ marginTop: -4, marginBottom: 12 }}>
                  Αυτή η διοργάνωση {[
                    !countsTowardRatings({ isOfficial: true, competitionId }) && "δεν μετράει στην Πανελλήνια Κατάταξη ELO",
                    !countsTowardStandings({ isOfficial: true, competitionId }) && "δεν έχει Βαθμολογία σεζόν",
                  ].filter(Boolean).join(" και ")}· το τουρνουά καταγράφεται κανονικά.
                </p>
              )}
              <label className="setup-check" title="Μετράει σε ELO και Βαθμολογία (και στο Recompute τους). Άφησέ το κενό για δοκιμαστικό τουρνουά.">
                <input type="checkbox" checked={isOfficial} onChange={(e) => setIsOfficial(e.target.checked)} />
                <span><strong>Επίσημη αγωνιστική</strong> <span className="setup-info" aria-label="Μετράει σε ELO και Βαθμολογία. Άφησέ το κενό για δοκιμαστικό τουρνουά."><Info size={14} /></span></span>
              </label>
              {!isKO && (
              <label className="setup-check" title="Η Βαθμολογία ενημερώνεται με κάθε αποτέλεσμα, η ELO με κάθε γύρο.">
                <input type="checkbox" checked={liveStandingsEnabled} onChange={(e) => setLiveStandingsEnabled(e.target.checked)} />
                <span><strong>Ζωντανή ενημέρωση</strong> <span className="setup-info" aria-label="Η Βαθμολογία ενημερώνεται με κάθε αποτέλεσμα, η ELO με κάθε γύρο."><Info size={14} /></span></span>
              </label>
              )}
            </div>

            <div className="card setup-col">
              <div className="setup-players-head">
                <h2 className="profile-section-title" style={{ margin: 0 }}>Παίκτες</h2>
                <span className="cal-note"><strong className="setup-count">{players.length}</strong> παίκτες{tFin.enabled ? ` · ${sideCount} στο side bet` : ""}</span>
              </div>
              <div className="row setup-add" style={{ position: "relative", alignItems: "center" }}>
                <div className="field" style={{ position: "relative" }}>
                  <input
                    type="text"
                    value={newPlayerName}
                    onChange={(e) => {
                      setNewPlayerName(e.target.value);
                      setNameDropdownOpen(true);
                    }}
                    onFocus={() => setNameDropdownOpen(true)}
                    onBlur={() => setTimeout(() => setNameDropdownOpen(false), 150)}
                    onKeyDown={(e) => e.key === "Enter" && addPlayer()}
                    placeholder="Γράψε όνομα — αναζήτηση στο μητρώο ή νέος παίκτης"
                    autoComplete="off"
                  />
                  {nameDropdownOpen && (() => {
                    const options = Object.values(registry.players || {})
                      .map((p) => p.name)
                      .filter((name) => matchesSearch(name, newPlayerName, { latin: true }))
                      .sort((a, b) => a.localeCompare(b, "en"));
                    if (options.length === 0) return null;
                    return (
                      <div className="name-dropdown">
                        {options.map((name) => (
                          <div
                            key={name}
                            className="name-dropdown-option"
                            onMouseDown={() => {
                              setNewPlayerName(name);
                              setNameDropdownOpen(false);
                            }}
                          >
                            {name}
                          </div>
                        ))}
                      </div>
                    );
                  })()}
                </div>
                {tFin.enabled && (
                <label className="live-toggle" style={{ margin: 0, whiteSpace: "nowrap" }} title="Ο παίκτης μπαίνει και στο side bet">
                  <input type="checkbox" checked={addToSideBet} onChange={(e) => setAddToSideBet(e.target.checked)} />
                  Side bet
                </label>
                )}
                <button className="btn-primary" onClick={addPlayer}>
                  <Plus size={16} /> Προσθήκη
                </button>
              </div>
              <button type="button" className="history-link setup-paste-link" onClick={() => setShowSetupBulk((v) => !v)}>
                {showSetupBulk ? "▾ Κλείσιμο επικόλλησης" : "▸ Επικόλληση λίστας από Excel"}
              </button>
              {showSetupBulk && (
                <div className="setup-bulk">
                  <textarea value={bulkText} onChange={(e) => setBulkText(e.target.value)} placeholder={"Ένα όνομα ανά γραμμή"} rows={4} />
                  <div style={{ marginTop: 8 }}>
                    <button className="btn-secondary" onClick={addPlayersBulk} disabled={!bulkText.trim()}>
                      <Plus size={16} /> Προσθήκη όλων
                    </button>
                  </div>
                </div>
              )}

              <div className="setup-list">
                {shown.map((p, i) => {
                  const inSideBet = sideBet?.participantIds.includes(p.id) || false;
                  const known = !setupNewNames.has(p.name.toLowerCase());
                  return (
                    <div className={`setup-row${i === 0 ? " just-added" : ""}`} key={p.id}>
                      <span className="setup-row-n">{players.length - i}</span>
                      <span className="setup-row-name">{p.name}</span>
                      {known
                        ? <span className="setup-tag known" title="Στο μητρώο" aria-label="Στο μητρώο"><Check size={14} /></span>
                        : <span className="setup-tag new">Νέος παίκτης</span>}
                      {tFin.enabled && (
                        <label className="live-toggle" style={{ margin: 0 }}>
                          <input type="checkbox" checked={inSideBet} onChange={() => toggleDefaultSideBetForPlayer(p.id)} />
                          Side bet
                        </label>
                      )}
                      <button className="btn-ghost" onClick={() => removePlayer(p.id)} aria-label={`Αφαίρεση ${p.name}`}>
                        <X size={15} />
                      </button>
                    </div>
                  );
                })}
                {players.length === 0 && <p className="cal-note" style={{ margin: 12 }}>Δεν έχουν προστεθεί ακόμη παίκτες.</p>}
              </div>

              <div className="setup-start">
                {(() => {
                  const minP = isKO ? KO_MIN_PLAYERS : 3;
                  const tooMany = isKO && players.length > KO_MAX_PLAYERS;
                  return (
                    <span className="cal-note">{players.length < minP ? `Χρειάζονται τουλάχιστον ${minP} παίκτες.` : tooMany ? `Το νοκ-άουτ δέχεται έως ${KO_MAX_PLAYERS} παίκτες.` : "Ο τελευταίος που προστέθηκε εμφανίζεται πρώτος."}</span>
                  );
                })()}
                <button className="btn-primary" disabled={players.length < (isKO ? KO_MIN_PLAYERS : 3) || (isKO && players.length > KO_MAX_PLAYERS)} onClick={() => setConfirmingStart(true)}>
                  Έναρξη τουρνουά <ArrowRight size={16} />
                </button>
              </div>
            </div>
            </div>
          </div>

          {confirmingStart && (
            <div className="modal-overlay" onClick={() => setConfirmingStart(false)}>
              <div className="modal-card start-confirm" role="dialog" aria-modal="true" aria-labelledby="start-confirm-title" onClick={(e) => e.stopPropagation()}>
                <h2 id="start-confirm-title" className="profile-section-title">Έναρξη τουρνουά</h2>
                <p style={{ margin: "0 0 12px", fontSize: 16 }}>
                  Το τουρνουά <strong>«{tournamentName || "Backgammon Tournament"}»</strong> πρόκειται να ξεκινήσει με <strong>{players.length} παίκτες</strong>.
                </p>
                <dl className="start-summary">
                  {isKO ? (() => {
                    const info = bracketInfo(players.length);
                    const lens = cleanLengths({ ...koLengths, base: matchLength }, info.size);
                    const names = { base: "Πριν από τους προημιτελικούς", qf: "Προημιτελικοί", sf: "Ημιτελικοί και μικρός τελικός", final: "Τελικός" };
                    return (<>
                      <dt>Μορφή</dt><dd>Νοκ-άουτ · ταμπλό {info.size} · {info.byes} bye · τυχαία κλήρωση</dd>
                      <dt>Μήκη</dt><dd>{lengthKeysFor(info.size).map((k) => `${names[k]}: ${lens[k]}`).join(" · ")}</dd>
                    </>);
                  })() : (
                  <><dt>Γύροι</dt><dd>{eliminateAfterLosses ? (totalRounds ? `το πολύ ${totalRounds}` : "μέχρι να μείνει ένας") : totalRounds} · αγώνες στους {matchLength} πόντους</dd></>
                  )}
                  {eliminateAfterLosses && (<><dt>Αποκλεισμός</dt><dd>Αποκλεισμός μετά από {eliminateAfterLosses} {eliminateAfterLosses === 1 ? "ήττα" : "ήττες"} · {totalRounds ? `το πολύ ${totalRounds} γύροι` : "μέχρι να μείνει ένας"}</dd></>)}
                  <dt>Ημερομηνία</dt><dd>{dateLong} · σεζόν {sn(seasonYear)}</dd>
                  {tFin.enabled && (<><dt>Side bet</dt><dd>{sideCount} παίκτες</dd></>)}
                  <dt>Μετράει σε</dt><dd>{countsText}</dd>
                  {!isKO && (<><dt>Ζωντανή ενημέρωση</dt><dd>{liveStandingsEnabled ? "Ναι" : "Όχι"}</dd></>)}
                  {!isKO && players.length % 2 === 1 && (<><dt>Bye</dt><dd>Μονός αριθμός — ένας παίκτης θα πάρει bye στον 1ο γύρο</dd></>)}
                </dl>
                <p style={{ margin: "14px 0 0", fontSize: 16, fontWeight: 600 }}>{isKO ? "Θέλετε να προχωρήσουμε στην κλήρωση του ταμπλό;" : "Θέλετε να προχωρήσουμε στην κλήρωση του 1ου γύρου;"}</p>
                <div className="start-actions">
                  <button className="btn-secondary" onClick={() => setConfirmingStart(false)}>Όχι, επιστροφή</button>
                  <button className="btn-primary" autoFocus onClick={() => { setConfirmingStart(false); startTournament(); }}>
                    {isKO ? "Ναι, κλήρωση ταμπλό" : "Ναι, κλήρωση 1ου γύρου"}
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
        );
      })()}
      {/* #endregion Οθόνη: Νέο τουρνουά (phase "setup") */}

      {/* #region Οθόνη: Τουρνουά σε εξέλιξη (phase "tournament") */}
      {/* TOURNAMENT */}
      {phase === "tournament" && (
        <>
          <TournamentHeader
            live
            name={tournamentName || "Backgammon Tournament"}
            meta={[createdAt ? new Date(createdAt).toLocaleDateString(dloc) : null, L.tPlayersN(players.length), formatLine, koData ? null : L.tMatchLen(matchLength)].filter(Boolean).join(" · ")}
            counters={koCounters ? [
              { label: L.tRound, value: koCounters.roundLabel },
              { label: L.tRemaining, value: stillIn, of: players.length },
              { label: L.tRoundMatches, value: koCounters.done, of: koCounters.total, bar: koCounters.total ? koCounters.done / koCounters.total : 0 },
            ] : [
              { label: L.tRound, value: round, of: totalRounds || undefined },
              ...(elimState ? [{ label: L.tRemaining, value: stillIn, of: players.length }] : []),
              (() => {
                const prs = (currentPairings && currentPairings.pairs) || [];
                const done = prs.filter((p) => p.result).length;
                return { label: L.tRoundMatches, value: done, of: prs.length, bar: prs.length ? done / prs.length : 0 };
              })(),
            ]}
          />
          <div className="content" style={{ maxWidth: 1600 }}>
            {notice && (
              <div className="notice">
                <Info size={16} style={{ flexShrink: 0, marginTop: 1 }} />
                <span>{notice}</span>
              </div>
            )}

            {renderBackToPlayer()}

            <div className="tabs">
              {koData && <button className={`tab ${view === "tree" ? "active" : ""}`} onClick={() => setView("tree")}>{L.koTree}</button>}
              <button className={`tab ${view === "pairings" ? "active" : ""}`} onClick={() => setView("pairings")}>{L.tTabMatches}</button>
              <button className={`tab ${view === "standings" ? "active" : ""}`} onClick={() => setView("standings")}>{L.tTabStandings}</button>
              <button className={`tab ${view === "details" ? "active" : ""}`} onClick={() => setView("details")}>{L.tTabDetails}</button>
              {isAdmin && tFin.enabled && (
                <>
                  <button className={`tab ${view === "finance" ? "active" : ""}`} onClick={() => setView("finance")}>{L.tTabPrizes}</button>
                  <button className={`tab ${view === "calcutta" ? "active" : ""}`} onClick={() => setView("calcutta")}>Calcutta</button>
                </>
              )}
            </div>

            {view === "details" && renderTournamentDetailsTab()}

            {view === "tree" && koData && <KnockoutTree knockout={knockout} byId={byId} currentRound={round} finished={phase === "finished"} />}

            {view === "pairings" && koData && (
              <>
                <KnockoutMatches
                  knockout={knockout}
                  byId={byId}
                  ratingOf={(name) => eloData.players?.[normalizeName(name)]?.rating ?? ELO_INITIAL}
                  canEdit={isAdmin}
                  onSet={setKnockoutMatchResult}
                  onClear={clearKnockoutMatchResult}
                />
                {isAdmin && (
                  <div className="footer-actions">
                    {knockoutFinished(knockout) && (
                      <button className="btn-primary" onClick={() => setConfirmingFinish(true)}>
                        Ολοκλήρωση τουρνουά <ArrowRight size={16} />
                      </button>
                    )}
                    {!hasManualResults(knockout) && (!confirmingRedraw ? (
                      <button className="btn-ghost" onClick={() => setConfirmingRedraw(true)}>
                        <RotateCcw size={14} /> Νέα κλήρωση
                      </button>
                    ) : (
                      <span style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 8, fontSize: 13, color: "var(--muted)" }}>
                        Διαγραφή της κλήρωσης και επιστροφή στη λίστα παικτών;
                        <button className="btn-secondary" onClick={() => setConfirmingRedraw(false)}>Άκυρο</button>
                        <button className="btn-primary" onClick={() => { redrawKnockout(); setConfirmingRedraw(false); }}>Ναι, νέα κλήρωση</button>
                      </span>
                    ))}
                  </div>
                )}
              </>
            )}
            {view === "pairings" && !koData && (
              <>
                {isAdmin && (
                <label className="live-toggle">
                  <input
                    type="checkbox"
                    checked={liveStandingsEnabled}
                    onChange={(e) => setLiveStandingsEnabled(e.target.checked)}
                  />
                  Ζωντανή ενημέρωση: η Βαθμολογία με κάθε αποτέλεσμα, η ELO με κάθε γύρο (όχι μόνο στο τέλος)
                </label>
                )}

                <div className="round-pills">
                  {availableRounds.map((r) => (
                    <button
                      key={r}
                      className={`round-pill ${selectedRound === r ? "active" : ""}`}
                      onClick={() => { setSelectedRound(r); setConfirmingRedraw(false); }}
                    >
                      {L.tRoundN(r)}
                    </button>
                  ))}
                </div>

                <div className="layout-toggle" role="group" aria-label={L.tLayoutLabel}>
                  <button className={pairingsLayout === "cards" ? "active" : ""} onClick={() => choosePairingsLayout("cards")}>
                    <LayoutGrid size={14} /> {L.tCards}
                  </button>
                  <button className={pairingsLayout === "list" ? "active" : ""} onClick={() => choosePairingsLayout("list")}>
                    <List size={14} /> {L.tList}
                  </button>
                </div>
                {selectedRound > 1 && <p className="pairings-order-note">{L.tDotsNote}</p>}

                {pairingsLayout === "list" ? (
                  renderPairingsList(true)
                ) : (
                <div className="pairings-grid">
                {roundData && roundData.bye && (
                  <div className="match-compact decided">
                    <div className="match-compact-num">BYE</div>
                    <div className="match-row-name winner">
                      <span>{pn(byId[roundData.bye]?.name)}</span>
                      <Check size={14} />
                    </div>
                    <div className="match-row-name" style={{ color: "var(--muted)", fontStyle: "italic" }}>
                      <span>{L.tNoOpponent}</span>
                    </div>
                    <div className="match-row-tag">{L.tAutoBye}</div>
                  </div>
                )}
                {roundData && roundOrder.map((i) => {
                  const pr = roundData.pairs[i];
                  const p1 = byId[pr.p1];
                  const p2 = byId[pr.p2];
                  if (!p1 || !p2) return null;
                  const result = pr.result;
                  const canEdit = isAdmin;
                  const doSetResult = (winnerId, loserId, method) =>
                    roundData.editable ? setResult(i, winnerId, loserId, method) : setHistoricalResult(selectedRound, i, winnerId, loserId, method);
                  const doClearResult = () => (roundData.editable ? clearResult(i) : clearHistoricalResult(selectedRound, i));
                  const isExpanded = expandedMatch === i;
                  const isDoubleRet = result && result.method === "double_retirement";
                  const p1Score = !result || isDoubleRet ? 0 : result.winnerId === p1.id ? matchLength : 0;
                  const p2Score = !result || isDoubleRet ? 0 : result.winnerId === p2.id ? matchLength : 0;
                  const r1 = eloData.players?.[normalizeName(p1.name)]?.rating ?? ELO_INITIAL;
                  const r2 = eloData.players?.[normalizeName(p2.name)]?.rating ?? ELO_INITIAL;
                  const p1Prob = Math.round(eloWinProbability(r1, r2, matchLength || 7) * 100);
                  const p2Prob = 100 - p1Prob;
                  return (
                    <div
                      className={`match-compact ${result ? "decided" : ""} ${canEdit ? "clickable" : ""}`}
                      key={i}
                      onClick={canEdit ? () => setExpandedMatch(isExpanded ? null : i) : undefined}
                    >
                      <div className="match-compact-num" style={{ display: "flex", justifyContent: "space-between" }}>
                        <span>M{i + 1}-{selectedRound}</span>
                        {!result && <span>Πρόβλεψη ELO {p1Prob}%-{p2Prob}%</span>}
                      </div>
                      <div className={`match-row-name ${result ? (isDoubleRet ? "loser" : result.winnerId === p1.id ? "winner" : "loser") : ""}`}>
                        <span>{pn(p1.name)}<WinDots rec={roundRecs[p1.id]} /></span>
                        <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
                          <span className="match-row-score">{p1Score}</span>
                          {result && !isDoubleRet && result.winnerId === p1.id && <Check size={14} />}
                        </span>
                      </div>
                      <div className={`match-row-name ${result ? (isDoubleRet ? "loser" : result.winnerId === p2.id ? "winner" : "loser") : ""}`}>
                        <span>{pn(p2.name)}<WinDots rec={roundRecs[p2.id]} /></span>
                        <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
                          <span className="match-row-score">{p2Score}</span>
                          {result && !isDoubleRet && result.winnerId === p2.id && <Check size={14} />}
                        </span>
                      </div>
                      {isDoubleRet && <div className="match-row-tag">Και οι δύο Α.Α. — χωρίς νικητή</div>}
                      {result && !isDoubleRet && result.method === "retirement" && (
                        <div className="match-row-tag">{pn(byId[result.loserId]?.name)} {L.tRetiredTag}</div>
                      )}
                      {!result && !canEdit && <div className="match-row-tag">{L.tInProgress}</div>}

                      {canEdit && isExpanded && (
                        <div className="match-expand" onClick={(e) => e.stopPropagation()}>
                          {!result && (
                            <>
                              <div className="match-actions">
                                <button className="btn-secondary" onClick={() => doSetResult(p1.id, p2.id, "normal")}>Νίκη {p1.name}</button>
                                <button className="btn-secondary" onClick={() => doSetResult(p2.id, p1.id, "normal")}>Νίκη {p2.name}</button>
                              </div>
                              <div className="retire-row">
                                <button className="btn-ghost" onClick={() => doSetResult(p2.id, p1.id, "retirement")}><UserX size={13} /> {p1.name} Α.Α.</button>
                                <button className="btn-ghost" onClick={() => doSetResult(p1.id, p2.id, "retirement")}><UserX size={13} /> {p2.name} Α.Α.</button>
                              </div>
                              <div className="retire-row">
                                <button className="btn-ghost" style={{ color: "var(--muted)" }} onClick={() => doSetResult(null, null, "double_retirement")}><UserX size={13} /> Και οι δύο Α.Α. — χωρίς νικητή</button>
                              </div>
                            </>
                          )}
                          {result && <button className="btn-ghost" onClick={doClearResult}>Αναίρεση</button>}
                        </div>
                      )}
                    </div>
                  );
                })}
                </div>
                )}


                {isAdmin && roundData && roundData.editable && (
                  <div className="footer-actions">
                    <button
                      className="btn-primary"
                      disabled={!roundComplete}
                      onClick={() => (endsAfterThisRound ? setConfirmingFinish(true) : finalizeRoundAndAdvance(true))}
                    >
                      {endsAfterThisRound ? "Ολοκλήρωση τουρνουά" : "Κλήρωση επόμενου γύρου"} <ArrowRight size={16} />
                    </button>
                    {!confirmingRedraw ? (
                      <button className="btn-ghost" onClick={() => setConfirmingRedraw(true)}>
                        <RotateCcw size={14} /> Νέα κλήρωση γύρου
                      </button>
                    ) : (
                      <span style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 8, fontSize: 13, color: "var(--muted)" }}>
                        {round === 1 ? "Διαγραφή του 1ου γύρου και επιστροφή στη λίστα παικτών;" : `Ακύρωση αυτού του γύρου και επαναφορά του ${round - 1}ου γύρου;`}
                        {round > 1 && (() => {
                          const leaving = players.filter((p) => (lateEntryRound(p) || 1) >= round);
                          return leaving.length > 0 ? <strong style={{ color: "var(--loss)" }}>{`Θα αφαιρεθ${leaving.length === 1 ? "εί" : "ούν"} από το τουρνουά όσοι μπήκαν από τον γύρο ${round}: ${leaving.map((p) => p.name).join(", ")}.`}</strong> : null;
                        })()}
                        <button className="btn-secondary" onClick={() => setConfirmingRedraw(false)}>Άκυρο</button>
                        <button
                          className="btn-primary"
                          onClick={() => {
                            redrawCurrentRound();
                            setConfirmingRedraw(false);
                          }}
                        >
                          Ναι, νέα κλήρωση
                        </button>
                      </span>
                    )}
                    {round >= 2 && !lateAddOpen && (() => {
                      const can = canAddLatePlayer({ phase, round, currentPairings });
                      return can.ok ? (
                        <button className="btn-ghost" onClick={() => { setNewPlayerName(""); setLateAddOpen(true); }}>
                          <Plus size={14} /> Προσθήκη παίκτη
                        </button>
                      ) : (
                        <span className="cal-note" title="Ο παίκτης που έρχεται αργότερα μπαίνει ανάμεσα σε γύρους: πριν δοθεί οποιοδήποτε αποτέλεσμα στον τρέχοντα γύρο.">
                          Προσθήκη παίκτη: μόνο πριν από το πρώτο αποτέλεσμα του γύρου
                        </span>
                      );
                    })()}
                  </div>
                )}
                {isAdmin && roundData && roundData.editable && lateAddOpen && canAddLatePlayer({ phase, round, currentPairings }).ok && (
                  <LatePlayerAdd
                    value={newPlayerName}
                    onChange={setNewPlayerName}
                    onAdd={addPlayer}
                    onCancel={() => { setLateAddOpen(false); setNewPlayerName(""); }}
                    registryNames={Object.values(registry.players || {}).map((p) => p.name)}
                    round={round}
                  />
                )}
              </>
            )}

            {view === "standings" && koData && <KnockoutStandings rows={standings} rounds={knockout.rounds} onOpenPlayer={(k) => registry.players[k] && openPlayerDetail(k)} />}
            {view === "standings" && !koData && <StandingsTable standings={standings} tiebreaks={tiebreaks} L={L} totalRounds={totalRounds || round} eliminateAfter={eliminateAfterLosses} sideBets={tFin.enabled ? sideBets : []} isAdmin={isAdmin} inProgress onToggleExclusion={toggleExclusion} onOpenPlayer={(k) => registry.players[k] && openPlayerDetail(k)} />}
            {view === "finance" && isAdmin && tFin.enabled && (
              <FinanceTab
              players={players} totalRounds={totalRounds} isAdmin={isAdmin}
              onToggleDiscount={toggleDiscount} onChangeDiscountAmount={updatePlayerDiscountAmount} onToggleCup={toggleWantsCup}
              sideBets={sideBets} onAddSideBet={addSideBet} onRemoveSideBet={removeSideBet}
              onToggleSideBetParticipant={toggleSideBetParticipant} onChangeSideBetAmount={updateSideBetAmount}
              rules={tFin} orgLabel={tOrgLabel}
            />
            )}
            {view === "calcutta" && isAdmin && tFin.enabled && (
              <CalcuttaTab players={players} totalRounds={totalRounds} entries={calcuttaEntries} onAdd={addCalcuttaEntry} onRemove={removeCalcuttaEntry} />
            )}
          </div>
        </>
      )}
      {/* #endregion Οθόνη: Τουρνουά σε εξέλιξη (phase "tournament") */}

      {/* #region Οθόνη: Ολοκληρωμένο τουρνουά (phase "finished") */}
      {/* FINISHED */}
      {phase === "finished" && (
        <>
          <TournamentHeader
            name={tournamentName || "Backgammon Tournament"}
            meta={[createdAt ? new Date(createdAt).toLocaleDateString(dloc) : null, L.tPlayersN(players.length), formatLine, koData ? null : L.tMatchLen(matchLength)].filter(Boolean).join(" · ")}
            counters={[{ label: L.tRounds, value: totalRounds, of: totalRounds }, { label: L.tPlayers, value: players.length, of: players.length }]}
          />
          <div className="content" style={{ maxWidth: 1600 }}>
            {notice && (
              <div className="notice">
                <Info size={16} style={{ flexShrink: 0, marginTop: 1 }} />
                <span>{notice}</span>
              </div>
            )}
            <div className="winner-banner">
              <Trophy size={34} className="trophy" />
              <p className="sub">{L.tWinner}</p>
              <p className="name">{koData ? (standings[0]?.rank === 1 ? standings.filter((p) => p.rank === 1).map((p) => pn(p.name)).join(" · ") : L.koNoWinner) : standings[0]?.shared ? standings.filter((p) => p.rank === 1).map((p) => pn(p.name)).join(" · ") : pn(standings[0]?.name)}</p>
              {!koData && winnerTieLine(standings, L) && <p className="sub">{winnerTieLine(standings, L)}</p>}
            </div>

            {isAdmin && (
              <div className="footer-actions" style={{ marginTop: 0, marginBottom: 20 }}>
                <button className="btn-secondary" disabled={recapLoading} onClick={generateRecap}>
                  <Info size={15} /> {recapLoading ? "Δημιουργία…" : "Δημιούργησε σύνοψη ανακοίνωσης"}
                </button>
                <button
                  className="btn-secondary"
                  onClick={async () => {
                    const link = `https://bgfed-tournament.vercel.app/#tournament=${tournamentId}`;
                    try {
                      await navigator.clipboard.writeText(link);
                      showToast("Το link αντιγράφηκε!");
                    } catch {
                      showToast("Δεν ήταν δυνατή η αντιγραφή — επίλεξε και κάνε Ctrl+C.");
                    }
                  }}
                  title="Μόνιμο link κατευθείαν σε αυτό το τουρνουά — για ΒΜΑΒ, YouTube κλπ."
                >
                  <LinkIcon size={15} /> Αντιγραφή link τουρνουά
                </button>
              </div>
            )}

            {renderBackToPlayer()}

            <div className="tabs">
              {koData && <button className={`tab ${view === "tree" ? "active" : ""}`} onClick={() => setView("tree")}>{L.koTree}</button>}
              <button className={`tab ${view === "pairings" ? "active" : ""}`} onClick={() => setView("pairings")}>{L.tTabMatches}</button>
              <button className={`tab ${view === "standings" ? "active" : ""}`} onClick={() => setView("standings")}>{L.tTabStandings}</button>
              <button className={`tab ${view === "details" ? "active" : ""}`} onClick={() => setView("details")}>{L.tTabDetails}</button>
              {isAdmin && tFin.enabled && (
                <>
                  <button className={`tab ${view === "finance" ? "active" : ""}`} onClick={() => setView("finance")}>{L.tTabPrizes}</button>
                  <button className={`tab ${view === "calcutta" ? "active" : ""}`} onClick={() => setView("calcutta")}>Calcutta</button>
                </>
              )}
            </div>

            {view === "details" && renderTournamentDetailsTab()}

            {view === "tree" && koData && <KnockoutTree knockout={knockout} byId={byId} currentRound={round} finished={phase === "finished"} />}

            {view === "pairings" && koData && (
              <KnockoutMatches
                knockout={knockout}
                byId={byId}
                ratingOf={(name) => eloData.players?.[normalizeName(name)]?.rating ?? ELO_INITIAL}
                canEdit={isAdmin}
                allowClear={false}
                onSet={setKnockoutMatchResult}
                onClear={clearKnockoutMatchResult}
              />
            )}
            {view === "pairings" && !koData && (
              <>
                <div className="round-pills">
                  {availableRounds.map((r) => (
                    <button
                      key={r}
                      className={`round-pill ${selectedRound === r ? "active" : ""}`}
                      onClick={() => setSelectedRound(r)}
                    >
                      {L.tRoundN(r)}
                    </button>
                  ))}
                </div>

                <div className="layout-toggle" role="group" aria-label={L.tLayoutLabel}>
                  <button className={pairingsLayout === "cards" ? "active" : ""} onClick={() => choosePairingsLayout("cards")}>
                    <LayoutGrid size={14} /> {L.tCards}
                  </button>
                  <button className={pairingsLayout === "list" ? "active" : ""} onClick={() => choosePairingsLayout("list")}>
                    <List size={14} /> {L.tList}
                  </button>
                </div>
                {selectedRound > 1 && <p className="pairings-order-note">{L.tDotsNote}</p>}

                {pairingsLayout === "list" ? (
                  renderPairingsList(false)
                ) : (
                <div className="pairings-grid">
                {roundData && roundData.bye && (
                  <div className="match-compact decided">
                    <div className="match-compact-num">BYE</div>
                    <div className="match-row-name winner">
                      <span>{pn(byId[roundData.bye]?.name)}</span>
                      <Check size={14} />
                    </div>
                    <div className="match-row-name" style={{ color: "var(--muted)", fontStyle: "italic" }}>
                      <span>{L.tNoOpponent}</span>
                    </div>
                    <div className="match-row-tag">{L.tAutoBye}</div>
                  </div>
                )}
                {roundData && roundOrder.map((i) => {
                  const pr = roundData.pairs[i];
                  const p1 = byId[pr.p1];
                  const p2 = byId[pr.p2];
                  if (!p1 || !p2) return null;
                  const result = pr.result;
                  const canEdit = isAdmin;
                  const doSetResult = (winnerId, loserId, method) => setHistoricalResult(selectedRound, i, winnerId, loserId, method);
                  const doClearResult = () => clearHistoricalResult(selectedRound, i);
                  const isExpanded = expandedMatch === i;
                  const isDoubleRet = result && result.method === "double_retirement";
                  const p1Score = !result || isDoubleRet ? 0 : result.winnerId === p1.id ? matchLength : 0;
                  const p2Score = !result || isDoubleRet ? 0 : result.winnerId === p2.id ? matchLength : 0;
                  return (
                    <div
                      className={`match-compact ${result ? "decided" : ""} ${canEdit ? "clickable" : ""}`}
                      key={i}
                      onClick={canEdit ? () => setExpandedMatch(isExpanded ? null : i) : undefined}
                    >
                      <div className="match-compact-num">M{i + 1}-{selectedRound}</div>
                      <div className={`match-row-name ${result ? (isDoubleRet ? "loser" : result.winnerId === p1.id ? "winner" : "loser") : ""}`}>
                        <span>{pn(p1.name)}<WinDots rec={roundRecs[p1.id]} /></span>
                        <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
                          <span className="match-row-score">{p1Score}</span>
                          {result && !isDoubleRet && result.winnerId === p1.id && <Check size={14} />}
                        </span>
                      </div>
                      <div className={`match-row-name ${result ? (isDoubleRet ? "loser" : result.winnerId === p2.id ? "winner" : "loser") : ""}`}>
                        <span>{pn(p2.name)}<WinDots rec={roundRecs[p2.id]} /></span>
                        <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
                          <span className="match-row-score">{p2Score}</span>
                          {result && !isDoubleRet && result.winnerId === p2.id && <Check size={14} />}
                        </span>
                      </div>
                      {isDoubleRet && <div className="match-row-tag">Και οι δύο Α.Α. — χωρίς νικητή</div>}
                      {result && !isDoubleRet && result.method === "retirement" && (
                        <div className="match-row-tag">{pn(byId[result.loserId]?.name)} {L.tRetiredTag}</div>
                      )}

                      {canEdit && isExpanded && (
                        <div className="match-expand" onClick={(e) => e.stopPropagation()}>
                          {!result && (
                            <>
                              <div className="match-actions">
                                <button className="btn-secondary" onClick={() => doSetResult(p1.id, p2.id, "normal")}>Νίκη {p1.name}</button>
                                <button className="btn-secondary" onClick={() => doSetResult(p2.id, p1.id, "normal")}>Νίκη {p2.name}</button>
                              </div>
                              <div className="retire-row">
                                <button className="btn-ghost" onClick={() => doSetResult(p2.id, p1.id, "retirement")}><UserX size={13} /> {p1.name} Α.Α.</button>
                                <button className="btn-ghost" onClick={() => doSetResult(p1.id, p2.id, "retirement")}><UserX size={13} /> {p2.name} Α.Α.</button>
                              </div>
                              <div className="retire-row">
                                <button className="btn-ghost" style={{ color: "var(--muted)" }} onClick={() => doSetResult(null, null, "double_retirement")}><UserX size={13} /> Και οι δύο Α.Α. — χωρίς νικητή</button>
                              </div>
                            </>
                          )}
                          {result && <button className="btn-ghost" onClick={doClearResult}>Αναίρεση</button>}
                        </div>
                      )}
                    </div>
                  );
                })}
                </div>
                )}
              </>
            )}

            {view === "standings" && koData && <KnockoutStandings rows={standings} rounds={knockout.rounds} onOpenPlayer={(k) => registry.players[k] && openPlayerDetail(k)} />}
            {view === "standings" && !koData && <StandingsTable standings={standings} tiebreaks={tiebreaks} L={L} totalRounds={totalRounds || round} eliminateAfter={eliminateAfterLosses} sideBets={tFin.enabled ? sideBets : []} isAdmin={isAdmin} onToggleExclusion={toggleExclusion} onOpenPlayer={(k) => registry.players[k] && openPlayerDetail(k)} />}
            {view === "finance" && isAdmin && tFin.enabled && (
              <FinanceTab
              players={players} totalRounds={totalRounds} isAdmin={isAdmin}
              onToggleDiscount={toggleDiscount} onChangeDiscountAmount={updatePlayerDiscountAmount} onToggleCup={toggleWantsCup}
              sideBets={sideBets} onAddSideBet={addSideBet} onRemoveSideBet={removeSideBet}
              onToggleSideBetParticipant={toggleSideBetParticipant} onChangeSideBetAmount={updateSideBetAmount}
              rules={tFin} orgLabel={tOrgLabel}
            />
            )}
            {view === "calcutta" && isAdmin && tFin.enabled && (
              <CalcuttaTab players={players} totalRounds={totalRounds} entries={calcuttaEntries} onAdd={addCalcuttaEntry} onRemove={removeCalcuttaEntry} />
            )}

            {isAdmin && (
              <div className="footer-actions">
                <button className="btn-secondary" onClick={goHome}><RotateCcw size={15} /> {L.navHome}</button>
              </div>
            )}
          </div>
        </>
      )}
      {/* #endregion Οθόνη: Ολοκληρωμένο τουρνουά (phase "finished") */}

    </div>
    </LangContext.Provider>
  );
}
