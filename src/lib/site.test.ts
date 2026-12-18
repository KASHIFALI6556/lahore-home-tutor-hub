import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveSiteUrl } from "./site.ts";

test("NEXT_PUBLIC_SITE_URL wins when it is set", () => {
  assert.equal(resolveSiteUrl("https://tutorhub.pk", "tutorhub.vercel.app"), "https://tutorhub.pk");
});

test("a trailing slash is removed so email links never contain //", () => {
  assert.equal(resolveSiteUrl("https://tutorhub.pk/", undefined), "https://tutorhub.pk");
  assert.equal(resolveSiteUrl("  https://tutorhub.pk//  ", undefined), "https://tutorhub.pk");
});

test("on Vercel without NEXT_PUBLIC_SITE_URL, the production domain is used, not localhost", () => {
  assert.equal(resolveSiteUrl(undefined, "tutorhub.vercel.app"), "https://tutorhub.vercel.app");
  assert.equal(resolveSiteUrl("   ", "tutorhub.vercel.app"), "https://tutorhub.vercel.app");
});

test("local development falls back to localhost", () => {
  assert.equal(resolveSiteUrl(undefined, undefined), "http://localhost:3000");
});
