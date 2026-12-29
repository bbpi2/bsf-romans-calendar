// Checks that the build never publishes leader events in plain text. Uses made-up events only.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, test } from "node:test";

const HEADER = "date,title,description,place,type,leaderOnly";
const CSV = `${HEADER}
2030-01-07,Open Event,"Tea, then study",Hall / Library,Class,FALSE
2030-01-05,Secret Event,Secret details,Secret Room,Planning,TRUE
2030-01-14,Blank Means Open,,Hall,Class,FALSE
`;

const PHOTO = "made-up photo bytes";

let dir, csv, out;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "calendar-"));
  csv = join(dir, "events.csv");
  out = join(dir, "data");
  writeFileSync(join(dir, "sean-toly.jpg"), PHOTO);
});
afterEach(() => rmSync(dir, { recursive: true }));

const run = (args, password = "test-password") => spawnSync(process.execPath, [join(import.meta.dirname, "build.mjs"), ...args], {
  env: { ...process.env, LEADER_PASSWORD: password }, encoding: "utf8",
});
const build = (text, password) => {
  writeFileSync(csv, text);
  return run([csv, out], password);
};

test("leader events are never published in plain text", () => {
  const result = build(CSV);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(readdirSync(out).sort(), ["leaders.json", "members.json", "photo.json"]);
  for (const file of readdirSync(out)) assert.doesNotMatch(readFileSync(join(out, file), "utf8"), /Secret|leaderOnly/);
  const photo = readFileSync(join(out, "photo.json"), "utf8");
  for (const plain of [PHOTO, Buffer.from(PHOTO).toString("base64")]) assert.ok(!photo.includes(plain));

  const members = JSON.parse(readFileSync(join(out, "members.json"), "utf8"));
  assert.deepEqual(members.map(e => e.title), ["Open Event", "Blank Means Open"]);
});

test("an empty leaderOnly is open, and TRUE works in any case", () => {
  build(`${HEADER}\n2030-01-07,Open,,Hall,Class,\n2030-01-08,Hidden,,Hall,Class, true \n`);
  const members = JSON.parse(readFileSync(join(out, "members.json"), "utf8"));
  assert.deepEqual(members.map(e => e.title), ["Open"]);
});

test("a missing photo stops the build and writes nothing", () => {
  rmSync(join(dir, "sean-toly.jpg"));
  const result = build(CSV);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Photo not found/);
  assert.equal(existsSync(out), false);
});

test("restore recreates the CSV, but only with the right password", () => {
  build(CSV);
  const restored = join(dir, "restored.csv");

  const wrong = run(["--restore", restored, out], "wrong-password");
  assert.equal(wrong.status, 1);
  assert.match(wrong.stderr, /Wrong password/);
  assert.equal(existsSync(restored), false);

  assert.equal(run(["--restore", restored, out]).status, 0);
  assert.equal(readFileSync(restored, "utf8"), CSV);
  assert.equal(run(["--restore", restored, out]).status, 1, "must not overwrite an existing file");
});

for (const [name, text, password] of [
  ["a misspelled header", CSV.replace("leaderOnly", "leaderonly")],
  ["an unknown leaderOnly value", CSV.replace("TRUE", "yes")],
  ["a badly formatted date", CSV.replace("2030-01-05", "5-Jan-2030")],
  ["a row with a missing column", CSV.replace(",Planning,TRUE", ",TRUE")],
  ["a short password", CSV, "abc"],
]) {
  test(`${name} stops the build and writes nothing`, () => {
    assert.equal(build(text, password).status, 1);
    assert.equal(existsSync(out), false);
  });
}
