// Builds the published data from the private events.csv.
//   node build.mjs [input.csv] [outputDir]            encrypt and write the data files
//   node build.mjs --restore [output.csv] [dataDir]   recover the CSV from leaders.json
import { createCipheriv, createDecipheriv, pbkdf2Sync, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import Papa from "papaparse";

const HEADER = ["date", "title", "description", "place", "type", "leaderOnly"];
const ITERATIONS = 600_000;
const MIN_PASSWORD = 4;

const args = process.argv.slice(2);
const restoring = args[0] === "--restore";
if (restoring) args.shift();
const [csvPath = "events.csv", dataDir = "docs/data"] = args;

// Returns the rows with leaderOnly as a boolean. Throws on anything that could publish a leader event by mistake.
function parse(text) {
  const { data, errors, meta } = Papa.parse(text, { header: true, skipEmptyLines: "greedy" });
  if (meta.fields?.join() !== HEADER.join()) throw new Error(`Header must be exactly: ${HEADER.join()}`);
  if (errors.length) throw new Error(`Row ${errors[0].row + 1}: ${errors[0].message}`);
  return data.map((row, i) => {
    const where = `Row ${i + 1} (${row.title})`;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(row.date)) throw new Error(`${where}: date must be YYYY-MM-DD, got "${row.date}"`);
    const leaderOnly = row.leaderOnly.trim().toUpperCase();
    if (!["TRUE", "FALSE", ""].includes(leaderOnly)) {
      throw new Error(`${where}: leaderOnly must be TRUE or FALSE, got "${row.leaderOnly}"`);
    }
    return { ...row, leaderOnly: leaderOnly === "TRUE" };
  });
}

function ask(question) {
  if (!process.stdin.isTTY) throw new Error("No terminal to prompt in. Set LEADER_PASSWORD instead.");
  process.stdout.write(question);
  // Discard readline's echo so the password is not shown.
  const muted = new Writable({ write: (chunk, encoding, done) => done() });
  const rl = createInterface({ input: process.stdin, output: muted, terminal: true });
  return new Promise((resolve, reject) => {
    rl.on("SIGINT", () => { rl.close(); reject(new Error("Cancelled.")); });
    rl.question("", answer => { rl.close(); process.stdout.write("\n"); resolve(answer); });
  });
}

async function getPassword(confirm) {
  if (process.env.LEADER_PASSWORD) return process.env.LEADER_PASSWORD;
  const password = await ask("Leader password: ");
  if (confirm && (await ask("Type it again: ")) !== password) throw new Error("Passwords do not match.");
  return password;
}

const deriveKey = (password, salt, iterations) => pbkdf2Sync(password, salt, iterations, 32, "sha256");

async function build() {
  const rows = parse(readFileSync(csvPath, "utf8").replace(/^﻿/, ""));

  const password = await getPassword(true);
  if (password.length < MIN_PASSWORD) throw new Error(`Password must be at least ${MIN_PASSWORD} characters.`);

  const members = rows.filter(r => !r.leaderOnly).map(({ leaderOnly, ...event }) => event);

  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", deriveKey(password, salt, ITERATIONS), iv);
  // The browser's WebCrypto expects the auth tag appended to the ciphertext.
  const data = Buffer.concat([cipher.update(JSON.stringify(rows), "utf8"), cipher.final(), cipher.getAuthTag()]);

  mkdirSync(dataDir, { recursive: true });
  writeFileSync(join(dataDir, "members.json"), JSON.stringify(members, null, 1) + "\n");
  writeFileSync(join(dataDir, "leaders.json"), JSON.stringify({
    iterations: ITERATIONS,
    salt: salt.toString("base64"),
    iv: iv.toString("base64"),
    data: data.toString("base64"),
  }) + "\n");
  console.log(`Built ${members.length} member events and ${rows.length} leader events in ${dataDir}/`);
}

async function restore() {
  if (existsSync(csvPath)) throw new Error(`${csvPath} already exists. Move it first.`);
  const file = JSON.parse(readFileSync(join(dataDir, "leaders.json"), "utf8"));
  const [salt, iv, data] = [file.salt, file.iv, file.data].map(v => Buffer.from(v, "base64"));
  const decipher = createDecipheriv("aes-256-gcm", deriveKey(await getPassword(false), salt, file.iterations), iv);
  decipher.setAuthTag(data.subarray(-16));
  let json;
  try {
    json = Buffer.concat([decipher.update(data.subarray(0, -16)), decipher.final()]);
  } catch {
    throw new Error("Wrong password.");
  }
  const rows = JSON.parse(json).map(r => ({ ...r, leaderOnly: r.leaderOnly ? "TRUE" : "FALSE" }));
  writeFileSync(csvPath, Papa.unparse(rows, { columns: HEADER, newline: "\n" }) + "\n", { flag: "wx" });
  console.log(`Restored ${csvPath}`);
}

(restoring ? restore() : build()).catch(err => {
  console.error(err.message);
  process.exitCode = 1;
});
