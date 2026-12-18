import { test } from "node:test";
import assert from "node:assert/strict";
import {
  isValidEmail, normalizePkMobile, safeNextPath, validateLogin, validateNewPassword,
  validatePassword, validateRegistration,
} from "./validation.ts";

const areas = ["johar-town", "gulberg", "dha"];
const good = {
  role: "parent", fullName: "Ayesha  Khan", email: " Ayesha@Example.com ", phone: "0300-1234567",
  area: "gulberg", password: "abcd1234", confirmPassword: "abcd1234", terms: "on",
};

test("valid registration is normalised", () => {
  const r = validateRegistration(good, areas);
  assert.equal(r.ok, true);
  if (r.ok) {
    assert.equal(r.data.email, "ayesha@example.com");
    assert.equal(r.data.fullName, "Ayesha Khan");
    assert.equal(r.data.phone, "+923001234567");
    assert.equal(r.data.role, "parent");
  }
});

test("admin (or any unknown role) can never be chosen at registration", () => {
  for (const role of ["admin", "ADMIN", "", "superuser"]) {
    const r = validateRegistration({ ...good, role }, areas);
    assert.equal(r.ok, false);
    if (!r.ok) assert.ok(r.errors.role);
  }
});

test("teacher role is accepted", () => {
  const r = validateRegistration({ ...good, role: "teacher" }, areas);
  assert.equal(r.ok && r.data.role, "teacher");
});

test("registration rejects bad fields", () => {
  const r = validateRegistration(
    { ...good, fullName: "1", email: "nope", phone: "12345", area: "mars", password: "short", terms: "" },
    areas,
  );
  assert.equal(r.ok, false);
  if (!r.ok) for (const k of ["fullName", "email", "phone", "area", "password", "terms"]) assert.ok(r.errors[k], k);
});

test("password mismatch is reported", () => {
  const r = validateRegistration({ ...good, confirmPassword: "different1" }, areas);
  assert.equal(r.ok, false);
  if (!r.ok) assert.ok(r.errors.confirmPassword);
});

test("area is optional", () => {
  assert.equal(validateRegistration({ ...good, area: "" }, areas).ok, true);
});

test("Pakistani mobile numbers", () => {
  for (const v of ["03001234567", "0300 1234567", "+92 300 1234567", "923001234567", "(0300) 123-4567"]) {
    assert.equal(normalizePkMobile(v), "+923001234567", v);
  }
  for (const v of ["", "0421234567", "0200 1234567", "03001234", "+1 202 555 0100", "abc", "0300123456789"]) {
    assert.equal(normalizePkMobile(v), null, v);
  }
});

test("email check", () => {
  assert.equal(isValidEmail("a@b.co"), true);
  for (const v of ["", "a@b", "a b@c.com", "@c.com", `${"x".repeat(250)}@a.com`]) assert.equal(isValidEmail(v), false, v);
});

test("password rules", () => {
  assert.equal(validatePassword("abcd1234"), null);
  assert.ok(validatePassword("abc123"));
  assert.ok(validatePassword("abcdefgh"));
  assert.ok(validatePassword("12345678"));
  assert.ok(validatePassword("a1".repeat(40)));
});

test("safeNextPath only allows local paths", () => {
  assert.equal(safeNextPath("/dashboard/parent"), "/dashboard/parent");
  assert.equal(safeNextPath("/find-a-tutor?area=dha"), "/find-a-tutor?area=dha");
  for (const v of ["//evil.com", "https://evil.com", "/\\evil.com", "javascript:alert(1)", "", null, undefined, 5, "/a\nb"]) {
    assert.equal(safeNextPath(v), "/dashboard", String(v));
  }
  assert.equal(safeNextPath("//evil.com", "/"), "/");
});

test("login and new-password validation", () => {
  assert.equal(validateLogin({ email: "a@b.co", password: "x" }).ok, true);
  assert.equal(validateLogin({ email: "bad", password: "" }).ok, false);
  assert.equal(validateNewPassword({ password: "abcd1234", confirmPassword: "abcd1234" }).ok, true);
  assert.equal(validateNewPassword({ password: "abcd1234", confirmPassword: "abcd12345" }).ok, false);
});
