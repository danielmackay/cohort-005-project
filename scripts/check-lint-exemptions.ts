/**
 * Fails a commit that widens a lint exemption in .oxlintrc.json.
 *
 * An exemption is a file pattern listed in an override that turns a rule
 * off. Exemption lists are a ratchet: they may shrink, and a file may move
 * from one path to another, but the number of files exempt from a rule must
 * not grow. Growing one is a decision for a person, who can make it with
 * `git commit --no-verify`. Agents are told never to bypass the hook, so an
 * agent has to split the code instead.
 *
 * Usage: npx tsx scripts/check-lint-exemptions.ts
 * Compares the staged .oxlintrc.json with the one at HEAD.
 */
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { z } from "zod";

const CONFIG = ".oxlintrc.json";

const configSchema = z.object({
  overrides: z
    .array(
      z.object({
        files: z.array(z.string()),
        rules: z.record(z.unknown()).optional(),
      })
    )
    .optional(),
});

export type Widening = {
  rule: string;
  before: number;
  after: number;
  added: string[];
};

// .oxlintrc.json is JSONC. Strip comments outside strings so JSON.parse can
// read it, without pulling in a parser dependency for one file.
export function stripJsonComments(text: string): string {
  let out = "";
  let i = 0;
  while (i < text.length) {
    const char = text[i];
    if (char === '"') {
      const end = endOfString(text, i);
      out += text.slice(i, end);
      i = end;
    } else if (text.startsWith("//", i)) {
      const newline = text.indexOf("\n", i);
      i = newline === -1 ? text.length : newline;
    } else if (text.startsWith("/*", i)) {
      const close = text.indexOf("*/", i + 2);
      i = close === -1 ? text.length : close + 2;
    } else {
      out += char;
      i++;
    }
  }
  return out;
}

function endOfString(text: string, start: number): number {
  let i = start + 1;
  while (i < text.length && text[i] !== '"') {
    i += text[i] === "\\" ? 2 : 1;
  }
  return i + 1;
}

const isOff = (value: unknown): boolean => {
  const level = Array.isArray(value) ? value[0] : value;
  return level === "off" || level === 0 || level === "allow";
};

/** Rule name → the file patterns exempt from it. */
export function exemptions(configText: string): Map<string, Set<string>> {
  const config = configSchema.parse(JSON.parse(stripJsonComments(configText)));
  const byRule = new Map<string, Set<string>>();
  for (const override of config.overrides ?? []) {
    for (const [rule, value] of Object.entries(override.rules ?? {})) {
      if (!isOff(value)) continue;
      const patterns = byRule.get(rule) ?? new Set<string>();
      for (const file of override.files) patterns.add(file);
      byRule.set(rule, patterns);
    }
  }
  return byRule;
}

export function findWidenings(
  beforeText: string,
  afterText: string
): Widening[] {
  const before = exemptions(beforeText);
  const widenings: Widening[] = [];
  for (const [rule, patterns] of exemptions(afterText)) {
    const old = before.get(rule) ?? new Set<string>();
    if (patterns.size <= old.size) continue;
    widenings.push({
      rule,
      before: old.size,
      after: patterns.size,
      added: [...patterns].filter((pattern) => !old.has(pattern)),
    });
  }
  return widenings;
}

function gitShow(spec: string): string | undefined {
  try {
    return execFileSync("git", ["show", spec], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
  } catch {
    // `git show` fails when the file does not exist at that revision: a new
    // repository, or a config that is not staged. Neither can widen anything.
    return undefined;
  }
}

function main(): void {
  const before = gitShow(`HEAD:${CONFIG}`);
  const after = gitShow(`:${CONFIG}`);
  if (before === undefined || after === undefined) return;

  const widenings = findWidenings(before, after);
  if (widenings.length === 0) return;

  console.error(`${CONFIG} widens a lint exemption:\n`);
  for (const { rule, before: was, after: now, added } of widenings) {
    console.error(`  ${rule}: ${was} → ${now} files`);
    for (const pattern of added) console.error(`    + ${pattern}`);
  }
  console.error(`
Fix the code so it passes the rule instead: split the long function, file or
parameter list. Moving a file is fine when its old path leaves the list in the
same commit. Widening an exemption is a decision for a person.`);
  process.exit(1);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) main();
