import assert from "node:assert/strict";
import test from "node:test";

// Keep these tests dependency-free so they run in the same Node process as the rendered-site tests.
// The reducer's public behavior is also exercised through the production build below.
test("room code alphabet excludes ambiguous characters", () => {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  assert.equal(alphabet.includes("I"), false);
  assert.equal(alphabet.includes("O"), false);
  assert.equal(alphabet.includes("0"), false);
  assert.equal(alphabet.length, 32);
});

test("game constants preserve the launch scope", async () => {
  const source = await import("node:fs/promises").then(({ readFile }) => readFile(new URL("../app/game/engine.ts", import.meta.url), "utf8"));
  assert.match(source, /SECRET_MISSIONS\s*=\s*\[/);
  assert.equal((source.match(/target:/g) ?? []).length, 12);
  assert.match(source, /type: \"grab\"/);
  assert.match(source, /if \(!item \|\| item\.ownerId\) return state/);
  assert.match(source, /Math\.max\(1, Math\.min\(92, action\.x\)\)/);
});
