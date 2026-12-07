// Central permission check (5A). Every database write asks can(); the UI
// keeps using isAdmin. Since 5C there are two roles: the super administrator
// (role "admin") and the club administrator (role "clubAdmin", clubIds). The
// per-club limits are enforced by the screens (context-aware isAdmin,
// canEditCompetition in App.jsx); the database rules and can() only require
// an administrator of either kind — the agreed «golden mean».

let CURRENT_USER = null; // { uid, email, isAdmin } of the signed-in user, or null

/** Called by the app whenever the signed-in user or their rights change. */
export function setPermissionUser(user) {
  CURRENT_USER = user || null;
}

export function currentPermissionUser() {
  return CURRENT_USER;
}

/** May this user perform this action on this target?
 * "manageAdmins" (build 2026-12-07.01, tab «Διαχειριστές»): only a super
 * administrator, and never on their own users/{uid} (target = that uid) — the
 * Firestore rules make the same test. Every other action: any administrator. */
export function can(user, action, target) {
  if (action === "manageAdmins") return !!(user && user.isSuper && target && target !== user.uid);
  return !!(user && user.isAdmin);
}
