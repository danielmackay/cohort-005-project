import { describe, expect, it } from "vitest";
import {
  exemptions,
  findWidenings,
  stripJsonComments,
} from "./check-lint-exemptions";

const config = (overrides: unknown[]): string =>
  JSON.stringify({ rules: { "max-params": "error" }, overrides });

const off = (files: string[], rule = "max-lines-per-function") => ({
  files,
  rules: { [rule]: "off" },
});

describe("stripJsonComments", () => {
  it("drops line and block comments", () => {
    const text = '{\n  // a comment\n  "a": 1, /* block */ "b": 2\n}';
    expect(JSON.parse(stripJsonComments(text))).toEqual({ a: 1, b: 2 });
  });

  it("keeps comment markers inside strings", () => {
    const text =
      '{ "glob": "app/**/*.ts", "url": "https://x.dev", "q": "\\"//\\"" }';
    expect(JSON.parse(stripJsonComments(text))).toEqual({
      glob: "app/**/*.ts",
      url: "https://x.dev",
      q: '"//"',
    });
  });

  it("drops a line comment that ends the text with no newline", () => {
    expect(stripJsonComments('{"a": 1} // end')).toBe('{"a": 1} ');
  });

  it("does not close a block comment on the slash that opened it", () => {
    expect(stripJsonComments('{/*/ still a comment */"a": 1}')).toBe(
      '{"a": 1}'
    );
  });

  it("drops an unterminated block comment to the end", () => {
    expect(stripJsonComments('{"a": 1} /* open')).toBe('{"a": 1} ');
  });

  it("keeps an unterminated string to the end", () => {
    expect(stripJsonComments('{"a": "open // x')).toBe('{"a": "open // x');
  });
});

describe("exemptions", () => {
  it("collects the files each rule is turned off for, across overrides", () => {
    const text = config([
      off(["a.ts"]),
      off(["b.ts"]),
      { files: ["c.ts"], rules: { "max-lines-per-function": "error" } },
      { files: ["d.ts"], rules: { "max-params": ["off"] } },
      { files: ["e.ts"], rules: { "max-depth": 0 } },
      { files: ["f.ts"], rules: { "no-console": "allow" } },
    ]);
    const result = exemptions(text);
    expect([...(result.get("no-console") ?? [])]).toEqual(["f.ts"]);
    expect([...(result.get("max-lines-per-function") ?? [])]).toEqual([
      "a.ts",
      "b.ts",
    ]);
    expect([...(result.get("max-params") ?? [])]).toEqual(["d.ts"]);
    expect([...(result.get("max-depth") ?? [])]).toEqual(["e.ts"]);
  });

  it("reads a config with no overrides", () => {
    expect(exemptions("{}").size).toBe(0);
  });
});

describe("findWidenings", () => {
  it("reports a rule whose exemption list grew, with the added files", () => {
    const before = config([off(["route.tsx"])]);
    const after = config([off(["route.tsx", "a.tsx", "b.tsx"])]);
    expect(findWidenings(before, after)).toEqual([
      {
        rule: "max-lines-per-function",
        before: 1,
        after: 3,
        added: ["a.tsx", "b.tsx"],
      },
    ]);
  });

  it("reports a rule turned off for the first time", () => {
    const after = config([off(["a.ts"], "max-depth")]);
    expect(findWidenings(config([]), after)).toEqual([
      { rule: "max-depth", before: 0, after: 1, added: ["a.ts"] },
    ]);
  });

  it("allows a move, where the old path leaves as the new one arrives", () => {
    const before = config([off(["old.tsx"])]);
    const after = config([off(["new.tsx"])]);
    expect(findWidenings(before, after)).toEqual([]);
  });

  it("allows a shrinking list", () => {
    const before = config([off(["a.ts", "b.ts"])]);
    expect(findWidenings(before, config([off(["a.ts"])]))).toEqual([]);
  });
});
