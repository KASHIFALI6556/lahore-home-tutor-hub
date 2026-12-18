import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizePkMobile } from "../auth/validation.ts";
import { PARENT_REQUEST_ACTIONS, REQUEST_STATUSES } from "../requests/rules.ts";
import {
  ADMIN_ACTION_INFO, ADMIN_REQUEST_ACTIONS, ADMIN_REQUEST_STATUSES, AUDIT_ACTION_LABEL, MESSAGE_STATUS_LABEL, NOTE_REQUIRED, PAGE_SIZE,
  auditLabel, barPercent, countsInOrder, hrefWith, isUuid, monthLabel, pageInfo, parsePage, parseSearch, pickParam,
  validateAccountChange, validateAdminSettings, validateRequestAction,
} from "./rules.ts";

const ME = "aaaaaaaa-0000-4000-8000-000000000001";
const OTHER = "bbbbbbbb-0000-4000-8000-000000000002";

test("parsePage accepts only whole numbers from 1", () => {
  assert.equal(parsePage(undefined), 1);
  assert.equal(parsePage("3"), 3);
  assert.equal(parsePage(["4", "9"]), 4);
  for (const bad of ["0", "-2", "2.5", "abc", "1e3", "999999", " "]) assert.equal(parsePage(bad), 1, bad);
});

test("parseSearch trims, collapses spaces, removes control characters and caps length", () => {
  assert.equal(parseSearch("  Ali   Khan "), "Ali Khan");
  assert.equal(parseSearch("a\u0000b\nc"), "a b c");
  assert.equal(parseSearch("x".repeat(300)).length, 100);
  assert.equal(parseSearch(undefined), "");
});

test("pickParam only returns allowed values", () => {
  const allowed = ["a", "b"] as const;
  assert.equal(pickParam("a", allowed, "b"), "a");
  assert.equal(pickParam("zzz", allowed, "b"), "b");
  assert.equal(pickParam("'; drop table", allowed, null), null);
});

test("pageInfo clamps the page and reports the visible range", () => {
  assert.deepEqual(pageInfo(0, 1), { page: 1, pages: 1, total: 0, offset: 0, from: 0, to: 0 });
  assert.deepEqual(pageInfo(60, 2), { page: 2, pages: 3, total: 60, offset: PAGE_SIZE, from: 26, to: 50 });
  assert.equal(pageInfo(60, 99).page, 3);
  assert.equal(pageInfo(60, 99).to, 60);
});

test("hrefWith drops empty values and encodes the rest", () => {
  assert.equal(hrefWith("/admin/users", { q: "", role: null, page: 2 }), "/admin/users?page=2");
  assert.equal(hrefWith("/admin/users", { q: "a&b" }), "/admin/users?q=a%26b");
  assert.equal(hrefWith("/admin/users", {}), "/admin/users");
});

test("isUuid", () => {
  assert.ok(isUuid(ME));
  assert.ok(!isUuid("not-a-uuid"));
  assert.ok(!isUuid(`${ME}x`));
});

test("suspending needs a reason of 10 to 500 characters", () => {
  assert.equal(validateAccountChange({ userId: OTHER, status: "suspended", reason: "short", selfId: ME }).ok, false);
  assert.equal(validateAccountChange({ userId: OTHER, status: "suspended", reason: "x".repeat(501), selfId: ME }).ok, false);
  const ok = validateAccountChange({ userId: OTHER, status: "suspended", reason: "  Fake documents uploaded  ", selfId: ME });
  assert.ok(ok.ok && ok.data.reason === "Fake documents uploaded");
});

test("reactivating needs no reason", () => {
  const r = validateAccountChange({ userId: OTHER, status: "active", reason: "", selfId: ME });
  assert.ok(r.ok && r.data.reason === null);
});

test("an admin cannot change their own status, another admin, or use unknown values", () => {
  assert.equal(validateAccountChange({ userId: ME, status: "suspended", reason: "a valid reason here", selfId: ME }).ok, false);
  assert.equal(validateAccountChange({ userId: OTHER, status: "suspended", reason: "a valid reason here", selfId: ME, targetRole: "admin" }).ok, false);
  assert.equal(validateAccountChange({ userId: OTHER, status: "deleted", reason: "a valid reason here", selfId: ME }).ok, false);
  assert.equal(validateAccountChange({ userId: "1 or 1=1", status: "active", reason: "", selfId: ME }).ok, false);
});

test("admin request actions use exactly the Phase 4 statuses", () => {
  assert.deepEqual([...ADMIN_REQUEST_STATUSES], [...REQUEST_STATUSES]);
  for (const s of ADMIN_REQUEST_STATUSES) assert.ok(s in PARENT_REQUEST_ACTIONS);
});

test("finished requests allow no admin action; confirm only from tutor_selected", () => {
  assert.deepEqual(ADMIN_REQUEST_ACTIONS.completed, []);
  assert.deepEqual(ADMIN_REQUEST_ACTIONS.cancelled, []);
  const withConfirm = ADMIN_REQUEST_STATUSES.filter((s) => ADMIN_REQUEST_ACTIONS[s].includes("confirm"));
  assert.deepEqual(withConfirm, ["tutor_selected"]);
  const withComplete = ADMIN_REQUEST_STATUSES.filter((s) => ADMIN_REQUEST_ACTIONS[s].includes("complete"));
  assert.deepEqual(withComplete, ["confirmed"]);
  for (const a of Object.keys(NOTE_REQUIRED)) assert.ok(a in ADMIN_ACTION_INFO);
});

test("request actions: note rules and status rules", () => {
  const id = OTHER;
  assert.equal(validateRequestAction({ requestId: id, action: "cancel", note: "too short" }).ok, false);
  assert.ok(validateRequestAction({ requestId: id, action: "cancel", note: "Parent asked us to cancel" }).ok);
  assert.ok(validateRequestAction({ requestId: id, action: "complete", note: "" }).ok);
  assert.equal(validateRequestAction({ requestId: id, action: "complete", note: "", status: "submitted" }).ok, false);
  assert.equal(validateRequestAction({ requestId: id, action: "confirm", note: "Spoke to the tutor today", status: "responses_received" }).ok, false);
  assert.ok(validateRequestAction({ requestId: id, action: "confirm", note: "Spoke to the tutor today", status: "tutor_selected" }).ok);
  assert.equal(validateRequestAction({ requestId: id, action: "assign_teacher", note: "Spoke to the tutor today" }).ok, false);
  assert.equal(validateRequestAction({ requestId: "x", action: "cancel", note: "Parent asked us to cancel" }).ok, false);
  assert.equal(validateRequestAction({ requestId: id, action: "complete", note: "x".repeat(501) }).ok, false);
});

test("admin settings validation", () => {
  const ok = validateAdminSettings({ fullName: " Kashif   Ali ", phone: "0300 1234567" }, normalizePkMobile);
  assert.ok(ok.ok && ok.data.fullName === "Kashif Ali" && ok.data.phone !== null);
  const noPhone = validateAdminSettings({ fullName: "Kashif Ali", phone: "" }, normalizePkMobile);
  assert.ok(noPhone.ok && noPhone.data.phone === null);
  assert.equal(validateAdminSettings({ fullName: "K", phone: "" }, normalizePkMobile).ok, false);
  assert.equal(validateAdminSettings({ fullName: "<script>", phone: "" }, normalizePkMobile).ok, false);
  assert.equal(validateAdminSettings({ fullName: "Kashif Ali", phone: "12" }, normalizePkMobile).ok, false);
});

test("message labels match the spec names", () => {
  assert.deepEqual(MESSAGE_STATUS_LABEL, { new: "New", read: "In progress", closed: "Resolved" });
});

test("audit labels cover every action the database writes", () => {
  for (const a of ["teacher_approved", "teacher_rejected", "teacher_changes_requested", "teacher_review_started", "account_suspended",
    "account_reactivated", "request_confirm", "request_reset_selection", "request_complete", "request_cancel", "message_status_changed"]) {
    assert.ok(a in AUDIT_ACTION_LABEL, a);
  }
  assert.equal(auditLabel("something_new"), "something new");
});

test("report helpers", () => {
  assert.equal(monthLabel("2026-12"), "Dec 2026");
  assert.equal(monthLabel("2026-13"), "2026-13");
  assert.equal(barPercent(0, 10), 0);
  assert.equal(barPercent(1, 1000), 2);
  assert.equal(barPercent(10, 10), 100);
  assert.deepEqual(countsInOrder({ b: 2 }, ["a", "b"] as const), [{ id: "a", count: 0 }, { id: "b", count: 2 }]);
  assert.deepEqual(countsInOrder(null, ["a"] as const), [{ id: "a", count: 0 }]);
});
