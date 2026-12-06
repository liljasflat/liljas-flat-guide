#!/usr/bin/env node
/**
 * Fails if a banned guest claim appears outside the hard limits,
 * or if the system prompt no longer states those limits.
 *
 * knowledge/rules.js may name a limit in order to forbid it
 * (allowInRules). Every other file, including the facts, the HTML,
 * and this readme's neighbour SETUP.md, must not state the claim.
 * This script is excluded from the scan because it has to quote them.
 *
 *   node scripts/check-banned-claims.js
 */

const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..", "..");
const SELF = path.resolve(__filename);
const RULES_FILE = path.resolve(__dirname, "..", "knowledge", "rules.js");

const TEXT_EXT = new Set([".js", ".md", ".html", ".toml", ".txt", ".json", ".css"]);

const BANNED = [
  { name: "capacity above 4", allowInRules: true, re: /capacity above 4/i },
  {
    name: "capacity of 5 or more",
    re: /4\s*[-–—]\s*5(?!-\d)|\bsleeps?\s+(?:up\s+to\s+)?(?:[5-9]|1\d|five|six)\b|\b(?:[5-9]|five|six|seven|eight)\s+guests\b/i,
  },
  { name: "no minimum stay", allowInRules: true, re: /no minimum stay/i },
  { name: "discount codes", allowInRules: true, re: /discount codes?/i },
  {
    name: "a percentage off",
    re: /%\s*off|percent(?:age)?\s+off|\d+\s*%(?!\s*[,;{})\]])|(?<![.\d])\d+\s*percent\b|LONGSTAY|promo(?:tional)? codes?/i,
  },
  { name: "walking-distance", allowInRules: true, re: /walking[-\s]distance/i },
  { name: "short walk", re: /short walk/i },
  {
    name: "time on foot",
    re: /\d+\s*-?\s*min(?:ute)?s?\s+walk|five[-\s]minutes?\s+walk|minutes?\s+on foot/i,
  },
  { name: "called walkable", re: /(?<!not )walkable/i },
  { name: "reopening dates", allowInRules: true, re: /reopening dates?/i },
  { name: "around Easter", allowInRules: true, re: /around easter|\beaster\b/i },
  { name: "reopens", re: /\breopens?\b/i },
  { name: "sunroof", allowInRules: true, re: /sun\s*roof/i },
  { name: "5G", allowInRules: true, re: /\b5G\b/ },
  {
    name: "speed claim",
    re: /high[-\s]?speed|\bmbps\b|\bmb\/s\b|megabit|gigabit|fast wi-?fi|fast internet/i,
  },
  { name: "kiosks", re: /kiosks?/i },
  { name: "open in winter", allowInRules: true, re: /open in winter/i },
  { name: "closed in winter", re: /closed in winter/i },
  { name: "old child ticket price", re: /1[.,]50/ },
  { name: "old adult ticket price", re: /(?:€|&euro;)\s*3\b|\b3\s*euros?\b/i },
  { name: "old opening hour 9:00", re: /(^|[^0-9])9:00\b/ },
  { name: "old closing hour 18:30", re: /18:30/ },
  { name: "old last entry 17:30", re: /17:30/ },
  { name: "parking 30 minute cap", re: /parking\s+30/i },
  { name: "direct booking engine", re: /igms/i },
];

const SAMPLES = [
  ["capacity above 4", "a capacity above 4"],
  ["capacity of 5 or more", "sleeps 4-5 guests"],
  ["capacity of 5 or more", "sleeps 4–5 guests"],
  ["capacity of 5 or more", "the flat sleeps 5"],
  ["capacity of 5 or more", "room for 5 guests"],
  ["capacity of 5 or more", "room for five guests"],
  ["no minimum stay", "there is no minimum stay"],
  ["discount codes", "use this discount code"],
  ["a percentage off", "40% off when booking direct"],
  ["a percentage off", "guests get 10% off"],
  ["a percentage off", "use code LONGSTAY"],
  ["walking-distance", "within walking distance"],
  ["walking-distance", "no walking-distance claims"],
  ["short walk", "a short walk from the flat"],
  ["time on foot", "Arcomagno is a 5 min walk"],
  ["time on foot", "a five-minute walk to the arch"],
  ["called walkable", "the beach is walkable"],
  ["reopening dates", "do not give reopening dates"],
  ["around Easter", "usually around Easter"],
  ["reopens", "it reopens on weekends"],
  ["sunroof", "the sunroof terrace"],
  ["5G", "High-speed 5G internet"],
  ["speed claim", "high-speed internet"],
  ["kiosks", "kiosks at both entrances"],
  ["open in winter", "the pool is open in winter"],
  ["closed in winter", "Arcomagno is closed in winter"],
  ["old child ticket price", "children 1.50 euro"],
  ["old adult ticket price", "adults 3 euro"],
  ["old opening hour 9:00", "Open 9:00-18:30"],
  ["old closing hour 18:30", "open until 18:30"],
  ["old last entry 17:30", "last entry 17:30"],
  ["parking 30 minute cap", "Parking 30 min max"],
  ["direct booking engine", "https://liljasflat.staycation.igms.com"],
];

const MUST_NOT_MATCH = [
  ["capacity of 5 or more", "claude-haiku-4-5-20251001"],
  ["capacity of 5 or more", "registered maximum is 4 guests"],
  ["called walkable", "It is not walkable from the flat"],
  ["old opening hour 9:00", "Daily 19:00 to midnight"],
  ["time on foot", "about five minutes by car"],
  ["a percentage off", "html,body{height:100%}"],
  ["a percentage off", "width:100%;height:100%;border:none;"],
  ["a percentage off", "@keyframes dot{0%,60%,100%{opacity:.2}}"],
];

const REQUIRED_IN_PROMPT = [
  "capacity above 4",
  "discount codes",
  "no minimum stay",
  "walking-distance",
  "reopening dates",
  "around Easter",
  "sunroof",
  "5G",
  "open in winter",
  "unsourced figures",
  "4 posti letto",
  "500 GB/month",
  "no pet fee",
  "online only",
  "no entry without a ticket",
  "not walkable",
  "five minutes by car",
  "3-night minimum",
  "vary by season",
  "rooftop terrace",
  "north on the A2",
  "IT078125C2BSNKD8TB",
  "Dogs are welcome",
  "https://liljasflat.com/go/",
  "https://liljasflat.com/guida/",
  "https://liljasflat.com/the-local-source/",
  "https://www.arcomagnocalabria.it",
];

function walk(dir, out) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === ".git" || entry.name === "node_modules") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (TEXT_EXT.has(path.extname(entry.name))) out.push(full);
  }
  return out;
}

function lineOf(text, index) {
  return text.slice(0, index).split("\n").length;
}

let failed = 0;

function ruleByName(name) {
  const rule = BANNED.find((item) => item.name === name);
  if (!rule) throw new Error(`Missing banned rule: ${name}`);
  return rule;
}

for (const [name, sample] of SAMPLES) {
  const rule = ruleByName(name);
  rule.re.lastIndex = 0;
  if (!rule.re.test(sample)) {
    console.error(`Self-check failed: pattern "${name}" did not match ${JSON.stringify(sample)}`);
    failed += 1;
  }
}

for (const [name, sample] of MUST_NOT_MATCH) {
  const rule = ruleByName(name);
  rule.re.lastIndex = 0;
  if (rule.re.test(sample)) {
    console.error(`Self-check failed: pattern "${name}" matched ${JSON.stringify(sample)}`);
    failed += 1;
  }
}

const files = walk(ROOT, []).filter((file) => path.resolve(file) !== SELF);

for (const file of files) {
  const text = fs.readFileSync(file, "utf8");
  const isRules = path.resolve(file) === RULES_FILE;
  for (const rule of BANNED) {
    if (isRules && rule.allowInRules) continue;
    rule.re.lastIndex = 0;
    const match = rule.re.exec(text);
    if (match) {
      const rel = path.relative(ROOT, file);
      console.error(`${rel}:${lineOf(text, match.index)}: banned claim "${rule.name}": ${match[0]}`);
      failed += 1;
    }
  }
}

const { buildSystemPrompt } = require(path.join(__dirname, "..", "netlify", "functions", "chat.js"));
const prompt = buildSystemPrompt();

for (const phrase of REQUIRED_IN_PROMPT) {
  if (!prompt.includes(phrase)) {
    console.error(`System prompt is missing the required phrase: ${phrase}`);
    failed += 1;
  }
}

if (failed) {
  console.error(`\n${failed} check${failed === 1 ? "" : "s"} failed.`);
  process.exit(1);
}

console.log(`Checked ${files.length} files. No banned claims outside the hard limits. The system prompt states those limits.`);
