import { test } from "node:test";
import assert from "node:assert/strict";
import { contactErrorMessage, validateContactMessage } from "./rules.ts";

const good = { name: " Ayesha  Khan ", email: " Ayesha@Example.com ", topic: "Parent", message: "I want to know how matching works.", website: "" };

test("valid message is cleaned", () => {
  const r = validateContactMessage(good);
  assert.equal(r.ok, true);
  if (r.ok) { assert.equal(r.data.name, "Ayesha Khan"); assert.equal(r.data.email, "ayesha@example.com"); }
});

test("invalid fields are reported", () => {
  for (const patch of [{ name: "A" }, { email: "nope" }, { topic: "Hacker" }, { message: "short" }, { message: "x".repeat(2001) }]) {
    const r = validateContactMessage({ ...good, ...patch });
    assert.equal(r.ok, false, JSON.stringify(patch));
    if (!r.ok) assert.ok(Object.keys(r.errors).length > 0);
  }
});

test("honeypot marks the message as spam", () => {
  const r = validateContactMessage({ ...good, website: "http://spam.example" });
  assert.equal(r.ok, false);
  if (!r.ok) assert.equal(r.spam, true);
});

test("database rate-limit codes map to friendly text", () => {
  assert.ok(contactErrorMessage("rate_limited").includes("wait"));
  assert.ok(contactErrorMessage("duplicate").includes("already"));
  assert.ok(contactErrorMessage("busy").includes("later") || contactErrorMessage("busy").includes("little while"));
  assert.ok(contactErrorMessage("something else").includes("could not"));
});
