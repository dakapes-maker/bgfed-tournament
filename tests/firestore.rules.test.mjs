// Δοκιμές των κανόνων Firestore (5A· users/accounts: build 2026-12-07.01) στον Emulator.
// Εκτέλεση (χρειάζεται firebase-tools και Java):
//   firebase emulators:exec --only firestore "npm run test:rules"
// ή με Emulator που ήδη τρέχει: FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 npm run test:rules
import { test, before, after } from "node:test";
import { readFileSync } from "node:fs";
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc, deleteDoc, collection, getDocs } from "firebase/firestore";

const [host, port] = (process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8080").split(":");
let env;

const PUBLIC_DOCS = [
  ["meta", "registry"],
  ["meta", "elo"],
  ["meta", "rssFeed"],
  ["meta", "tournamentsIndex"],
  ["seasons", "2026"],
  ["tournaments", "t1"],
  ["tournaments", "imp-x"],
  ["tournaments", "sys-state"],
  ["tournaments", "sys-trash"],
  ["tournaments", "sys-imports"],
];
const CLOSED_DOCS = [
  ["private", "contacts"],
  ["meta", "adminPassword"],
  ["meta", "somethingElse"],
  ["other", "doc"],
];

before(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-bgfed-rules",
    firestore: { rules: readFileSync(new URL("../firestore.rules", import.meta.url), "utf8"), host, port: Number(port) },
  });
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    for (const [c, id] of [...PUBLIC_DOCS, ...CLOSED_DOCS]) await setDoc(doc(db, c, id), { seed: true });
    await setDoc(doc(db, "users", "u-admin"), { email: "admin@example.com", role: "admin" });
    await setDoc(doc(db, "users", "u-unverified"), { email: "late@example.com", role: "admin" });
    await setDoc(doc(db, "users", "u-other"), { email: "other@example.com", role: "viewer" });
    await setDoc(doc(db, "users", "u-admin2"), { email: "admin2@example.com", role: "admin" });
    await setDoc(doc(db, "users", "u-club"), { email: "club@example.com", role: "clubAdmin", clubIds: ["club_a"] });
    await setDoc(doc(db, "users", "u-disabled"), { email: "off@example.com", role: "disabled", clubIds: ["club_a"] });
    await setDoc(doc(db, "accounts", "u-club"), { email: "club@example.com", emailVerified: true, firstSignInAt: "2026-12-01T00:00:00Z", lastSignInAt: "2026-12-01T00:00:00Z" });
  });
});

after(async () => {
  await env.cleanup();
});

const personas = () => ({
  visitor: env.unauthenticatedContext().firestore(),
  signedInNotAdmin: env.authenticatedContext("u-none", { email: "none@example.com", email_verified: true }).firestore(),
  adminUnverified: env.authenticatedContext("u-unverified", { email: "late@example.com", email_verified: false }).firestore(),
  admin: env.authenticatedContext("u-admin", { email: "admin@example.com", email_verified: true }).firestore(),
});

for (const who of ["visitor", "signedInNotAdmin", "adminUnverified"]) {
  test(`${who}: διαβάζει όλα τα δημόσια, δεν γράφει πουθενά, δεν διαβάζει ιδιωτικά`, async () => {
    const db = personas()[who];
    for (const [c, id] of PUBLIC_DOCS) await assertSucceeds(getDoc(doc(db, c, id)));
    await assertSucceeds(getDocs(collection(db, "seasons")));
    for (const [c, id] of CLOSED_DOCS) await assertFails(getDoc(doc(db, c, id)));
    for (const [c, id] of [...PUBLIC_DOCS, ...CLOSED_DOCS]) {
      await assertFails(setDoc(doc(db, c, id), { x: 1 }));
      await assertFails(deleteDoc(doc(db, c, id)));
    }
    await assertFails(setDoc(doc(db, "users", "u-none"), { role: "admin" }));
    await assertFails(getDoc(doc(db, "users", "u-admin")));
  });
}

test("signedInNotAdmin: διαβάζει μόνο το δικό του users/{uid}", async () => {
  const db = env.authenticatedContext("u-other", { email: "other@example.com", email_verified: true }).firestore();
  await assertSucceeds(getDoc(doc(db, "users", "u-other")));
  await assertFails(getDoc(doc(db, "users", "u-admin")));
  await assertFails(setDoc(doc(db, "users", "u-other"), { role: "admin" }));
  await assertFails(getDocs(collection(db, "users")));
});

test("visitor: δεν διαβάζει κανένα users/{uid}", async () => {
  await assertFails(getDoc(doc(personas().visitor, "users", "u-admin")));
});

test("admin (επιβεβαιωμένο email): όλα εκτός από admin στο users και meta/adminPassword", async () => {
  const db = personas().admin;
  for (const [c, id] of PUBLIC_DOCS) {
    await assertSucceeds(getDoc(doc(db, c, id)));
    await assertSucceeds(setDoc(doc(db, c, id), { x: 1 }));
  }
  await assertSucceeds(deleteDoc(doc(db, "tournaments", "t1")));
  await assertSucceeds(getDoc(doc(db, "private", "contacts")));
  await assertSucceeds(setDoc(doc(db, "private", "contacts"), { version: 1, players: {} }));
  await assertSucceeds(getDoc(doc(db, "users", "u-admin")));
  await assertFails(setDoc(doc(db, "users", "u-admin"), { role: "admin" }));
  await assertFails(setDoc(doc(db, "users", "u-new"), { role: "admin" }));
  await assertSucceeds(getDoc(doc(db, "users", "u-other"))); // build 2026-12-07.01: ο υπερ-διαχειριστής διαβάζει όλα
  await assertFails(getDoc(doc(db, "meta", "adminPassword")));
  await assertFails(setDoc(doc(db, "meta", "adminPassword"), { password: "x" }));
  await assertFails(getDoc(doc(db, "meta", "somethingElse")));
  await assertFails(setDoc(doc(db, "other", "doc"), { x: 1 }));
});

/* ---- Build 2026-12-07.01: διαχειριστές μέσα στην εφαρμογή ---- */

const ctx = (uid, email, verified = true) => env.authenticatedContext(uid, { email, email_verified: verified }).firestore();
const superDb = () => ctx("u-admin", "admin@example.com");
const clubDoc = (extra = {}) => ({
  email: "new@example.com", role: "clubAdmin", clubIds: ["club_a"], personId: "pl_new",
  createdAt: "2026-12-07T10:00:00Z", createdBy: "admin@example.com", updatedAt: "2026-12-07T10:00:00Z", updatedBy: "admin@example.com",
  ...extra,
});

test("1. υπερ-διαχειριστής δημιουργεί clubAdmin (με personId) για άλλο uid", async () => {
  await assertSucceeds(setDoc(doc(superDb(), "users", "u-new1"), clubDoc()));
});

test("2. υπερ-διαχειριστής δεν δημιουργεί admin", async () => {
  await assertFails(setDoc(doc(superDb(), "users", "u-new2"), clubDoc({ role: "admin" })));
});

test("3. υπερ-διαχειριστής δεν αλλάζει το δικό του έγγραφο", async () => {
  await assertFails(setDoc(doc(superDb(), "users", "u-admin"), clubDoc()));
  await assertFails(setDoc(doc(superDb(), "users", "u-admin"), clubDoc({ role: "disabled" })));
});

test("4. υπερ-διαχειριστής δεν αλλάζει έγγραφο άλλου admin", async () => {
  await assertFails(setDoc(doc(superDb(), "users", "u-admin2"), clubDoc()));
  await assertFails(setDoc(doc(superDb(), "users", "u-admin2"), clubDoc({ role: "disabled" })));
});

test("5. υπερ-διαχειριστής: clubAdmin → disabled και πίσω", async () => {
  const db = superDb();
  await assertSucceeds(setDoc(doc(db, "users", "u-toggle"), clubDoc()));
  await assertSucceeds(setDoc(doc(db, "users", "u-toggle"), clubDoc({ role: "disabled" })));
  await assertSucceeds(setDoc(doc(db, "users", "u-toggle"), clubDoc({ role: "clubAdmin" })));
  await assertSucceeds(setDoc(doc(db, "users", "u-toggle"), clubDoc({ role: "disabled", clubIds: [] })));
});

test("6. υπερ-διαχειριστής: έξτρα πεδίο ή clubAdmin με κενό/μη λίστα clubIds απορρίπτεται", async () => {
  const db = superDb();
  await assertFails(setDoc(doc(db, "users", "u-new6"), clubDoc({ extra: 1 })));
  await assertFails(setDoc(doc(db, "users", "u-new6"), clubDoc({ clubIds: [] })));
  await assertFails(setDoc(doc(db, "users", "u-new6"), clubDoc({ clubIds: "club_a" })));
  await assertFails(setDoc(doc(db, "users", "u-new6"), clubDoc({ role: "viewer" })));
});

test("7. clubAdmin, disabled, απλός χρήστης, επισκέπτης: καμία εγγραφή στο users· clubAdmin δεν διαβάζει ξένο", async () => {
  const dbs = {
    club: ctx("u-club", "club@example.com"),
    disabled: ctx("u-disabled", "off@example.com"),
    plain: ctx("u-none", "none@example.com"),
    visitor: env.unauthenticatedContext().firestore(),
  };
  for (const db of Object.values(dbs)) {
    await assertFails(setDoc(doc(db, "users", "u-new7"), clubDoc()));
    await assertFails(setDoc(doc(db, "users", "u-other"), clubDoc()));
  }
  await assertFails(setDoc(doc(dbs.club, "users", "u-club"), clubDoc()));
  await assertFails(setDoc(doc(dbs.disabled, "users", "u-disabled"), clubDoc()));
  await assertSucceeds(getDoc(doc(dbs.club, "users", "u-club")));
  await assertFails(getDoc(doc(dbs.club, "users", "u-other")));
  await assertFails(getDocs(collection(dbs.club, "users")));
});

test("8. υπερ-διαχειριστής διαβάζει όλη τη users και όλη την accounts", async () => {
  await assertSucceeds(getDocs(collection(superDb(), "users")));
  await assertSucceeds(getDocs(collection(superDb(), "accounts")));
  await assertSucceeds(getDoc(doc(superDb(), "accounts", "u-club")));
});

test("9. disabled δεν γράφει tournaments ούτε διαβάζει private/contacts", async () => {
  const db = ctx("u-disabled", "off@example.com");
  await assertFails(setDoc(doc(db, "tournaments", "t9"), { x: 1 }));
  await assertFails(getDoc(doc(db, "private", "contacts")));
  await assertSucceeds(getDoc(doc(db, "users", "u-disabled")));
});

test("10. διαγραφή users ή accounts από οποιονδήποτε απορρίπτεται", async () => {
  for (const db of [superDb(), ctx("u-club", "club@example.com"), env.unauthenticatedContext().firestore()]) {
    await assertFails(deleteDoc(doc(db, "users", "u-other")));
    await assertFails(deleteDoc(doc(db, "users", "u-club")));
    await assertFails(deleteDoc(doc(db, "accounts", "u-club")));
  }
});

test("11. accounts: ο ίδιος με το email του token επιτρέπεται· άλλο email, ψεύτικο emailVerified, ξένο uid όχι", async () => {
  const acc = (email, emailVerified, extra = {}) => ({ email, emailVerified, firstSignInAt: "2026-12-07T10:00:00Z", lastSignInAt: "2026-12-07T10:00:00Z", ...extra });
  const me = ctx("u-acc", "acc@example.com");
  await assertSucceeds(setDoc(doc(me, "accounts", "u-acc"), acc("acc@example.com", true)));
  await assertSucceeds(setDoc(doc(me, "accounts", "u-acc"), acc("acc@example.com", true, { lastSignInAt: "2026-12-08T10:00:00Z" })));
  await assertSucceeds(getDoc(doc(me, "accounts", "u-acc")));
  await assertFails(setDoc(doc(me, "accounts", "u-acc"), acc("someone@example.com", true)));
  await assertFails(setDoc(doc(me, "accounts", "u-acc"), acc("acc@example.com", true, { role: "admin" })));
  await assertFails(setDoc(doc(me, "accounts", "u-other"), acc("acc@example.com", true)));
  const unv = ctx("u-unv", "unv@example.com", false);
  await assertSucceeds(setDoc(doc(unv, "accounts", "u-unv"), acc("unv@example.com", false)));
  await assertFails(setDoc(doc(unv, "accounts", "u-unv"), acc("unv@example.com", true)));
  await assertFails(setDoc(doc(env.unauthenticatedContext().firestore(), "accounts", "u-x"), acc("x@example.com", false)));
});

test("12. clubAdmin και απλός χρήστης δεν διαβάζουν accounts άλλου", async () => {
  for (const db of [ctx("u-club", "club@example.com"), ctx("u-none", "none@example.com"), env.unauthenticatedContext().firestore()]) {
    await assertFails(getDoc(doc(db, "accounts", "u-acc-seed")));
    await assertFails(getDoc(doc(db, "accounts", "u-club2")));
    await assertFails(getDocs(collection(db, "accounts")));
  }
  await assertFails(getDoc(doc(ctx("u-none", "none@example.com"), "accounts", "u-club")));
});
