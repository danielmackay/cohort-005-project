import { describe, expect, it } from "vitest";
import {
  linkComments,
  type RenderInput,
  renderVerdict,
} from "./render-verdict";
import { finding, review } from "./review-fixtures";
import { planReview } from "./review-plan";
import type { Review } from "./review-schema";

const URL = "https://github.com/o/r/pull/82#discussion_r1";

const render = (
  r: Review,
  overrides: Partial<Omit<RenderInput, "review">> = {}
) =>
  renderVerdict({
    review: r,
    plan: { inline: [], followUps: [] },
    commentUrls: new Map(),
    issueUrls: new Map(),
    hasImage: () => true,
    ...overrides,
  });

describe("renderVerdict headline", () => {
  it("says nothing needs the human when there are no decisions", () => {
    const { markdown, decisions } = render(review());
    expect(markdown.split("\n")[0]).toBe("## ✅ Nothing needs your decision");
    expect(decisions).toBe(0);
  });

  it("counts the decisions", () => {
    const { markdown, decisions } = render(
      review({ findings: [finding(), finding({ kind: "nit" }), finding()] })
    );
    expect(markdown.split("\n")[0]).toBe("## ⚠️ Needs your decision (2)");
    expect(decisions).toBe(2);
  });

  it("leads with changes requested on either axis, decisions after", () => {
    const failed = { status: "CHANGES_REQUESTED", summary: "No." } as const;
    expect(render(review({ spec: failed })).markdown).toMatch(
      /^## ❌ Changes requested\n/
    );
    expect(
      render(review({ standards: failed, findings: [finding()] })).markdown
    ).toMatch(/^## ❌ Changes requested, 1 decision\n/);
    expect(
      render(review({ standards: failed, findings: [finding(), finding()] }))
        .markdown
    ).toMatch(/^## ❌ Changes requested, 2 decisions\n/);
  });
});

describe("renderVerdict summary", () => {
  it("tabulates each kind of finding per axis, with both verdicts", () => {
    const { markdown } = render(
      review({
        spec: { status: "NO_SPEC", summary: "No ticket." },
        findings: [
          finding({ kind: "fixed", axis: "standards" }),
          finding({ kind: "fixed", axis: "standards" }),
          finding({ kind: "fixed" }),
          finding(),
          finding({ kind: "nit" }),
          finding({ kind: "follow-up", axis: "standards" }),
        ],
      })
    );
    expect(markdown).toContain(
      [
        "| | Standards: **PASS** | Spec: **no spec** |",
        "|---|:-:|:-:|",
        "| Fixed by the review | 2 | 1 |",
        "| Needs your decision | 0 | 1 |",
        "| Nits | 0 | 1 |",
        "| Follow-up issues | 1 | 0 |",
        "",
        "- **Standards:** Meets the standards.",
        "- **Spec:** No ticket.",
      ].join("\n")
    );
  });

  it("shows CHANGES REQUESTED in words", () => {
    const failed = { status: "CHANGES_REQUESTED", summary: "No." } as const;
    expect(render(review({ standards: failed })).markdown).toContain(
      "Standards: **CHANGES REQUESTED**"
    );
  });
});

describe("renderVerdict decisions", () => {
  it("links a decision to its inline comment instead of repeating its body", () => {
    const { markdown } = render(review({ findings: [finding()] }), {
      commentUrls: new Map([["f0", URL]]),
    });
    expect(markdown).toContain(
      `### Decide\n\n1. **Spec** · Keep the notes under the video? → [app/components/lesson/full-lesson.tsx:168](${URL})\n`
    );
    expect(markdown).not.toContain("still sits under the video");
  });

  it("carries the body of a decision that has no inline comment", () => {
    const { markdown } = render(
      review({ findings: [finding(), finding({ path: undefined })] })
    );
    expect(markdown).toContain(
      "1. **Spec** · Keep the notes under the video? · `app/components/lesson/full-lesson.tsx:168`\n   The notes card still sits under the video."
    );
    expect(markdown).toContain(
      "2. **Spec** · Keep the notes under the video?\n   The notes card"
    );
  });

  it("names the file alone when a finding has no line", () => {
    const { markdown } = render(
      review({ findings: [finding({ line: undefined })] })
    );
    expect(markdown).toContain("· `app/components/lesson/full-lesson.tsx`\n");
  });

  it("links to the comment when a finding has no file", () => {
    const { markdown } = render(
      review({ findings: [finding({ path: undefined })] }),
      { commentUrls: new Map([["f0", URL]]) }
    );
    expect(markdown).toContain(`→ [comment](${URL})`);
  });

  it("has no Decide section without decisions", () => {
    expect(render(review()).markdown).not.toContain("### Decide");
  });
});

describe("renderVerdict folded sections", () => {
  it("folds the nits away, numbered and linked", () => {
    const { markdown } = render(
      review({
        findings: [finding(), finding({ kind: "nit", title: "Tiny" })],
      }),
      { commentUrls: new Map([["f1", URL]]) }
    );
    expect(markdown).toContain(
      `<details><summary>Nits (1)</summary>\n\n1. **Spec** · Tiny → [app/components/lesson/full-lesson.tsx:168](${URL})\n\n</details>`
    );
  });

  it("lists each fix with its commit, body and screenshots", () => {
    const fixed = finding({
      kind: "fixed",
      axis: "standards",
      title: "Inject the clock",
      body: "Takes `now`.\n\nThe test checks it.",
      commit: "d6a2dd9",
      evidence: [
        { label: "before", path: "/tmp/evidence/before.png" },
        { label: "a|b", path: "/tmp/evidence/after.png" },
      ],
    });
    const { markdown } = render(review({ findings: [fixed] }));
    expect(markdown).toContain(
      [
        "<details><summary>Fixed by the review (1)</summary>",
        "",
        "1. **Standards** · Inject the clock (d6a2dd9)",
        "   Takes `now`.",
        "",
        "   The test checks it.",
        "",
        "   | before | a\\|b |",
        "   |---|---|",
        "   | ![before](/tmp/evidence/before.png) | ![a\\|b](/tmp/evidence/after.png) |",
        "",
        "</details>",
      ].join("\n")
    );
  });

  it("leaves out a screenshot that is missing on disk", () => {
    const fixed = finding({
      kind: "fixed",
      evidence: [{ label: "gone", path: "/tmp/evidence/gone.png" }],
    });
    const { markdown } = render(review({ findings: [fixed] }), {
      hasImage: () => false,
    });
    expect(markdown).not.toContain("gone");
    expect(markdown).not.toContain("(undefined)");
  });

  it("links each follow-up to its issue, or says it was not filed", () => {
    const { markdown } = render(
      review({
        findings: [
          finding({ kind: "follow-up", title: "N+1 in quizzes" }),
          finding({ kind: "follow-up", title: "No transaction" }),
        ],
      }),
      { issueUrls: new Map([["f0", "https://github.com/o/r/issues/91"]]) }
    );
    expect(markdown).toContain(
      "<details><summary>Follow-up issues (2): problems this PR did not introduce</summary>\n\n- [#91](https://github.com/o/r/issues/91) N+1 in quizzes\n- No transaction (not filed: see the run's log)\n"
    );
  });

  it("folds the missing rules and the evidence", () => {
    const { markdown } = render(
      review({
        missingRules: [
          {
            rule: "Key client drafts.",
            wouldHaveCaught: "The carried-over draft.",
          },
        ],
        evidence: [{ label: "final", path: "/tmp/evidence/final.png" }],
      })
    );
    expect(markdown).toContain(
      "<details><summary>Rules this review wanted and could not find (1)</summary>\n\n- **Key client drafts.** The carried-over draft.\n"
    );
    expect(markdown).toContain(
      "<details><summary>Evidence</summary>\n\n| final |\n|---|\n| ![final](/tmp/evidence/final.png) |\n"
    );
  });

  it("leaves out every empty section", () => {
    expect(render(review()).markdown).not.toContain("<details>");
  });
});

describe("renderVerdict checks", () => {
  it("puts every check on one line", () => {
    const { markdown } = render(
      review({
        checks: [
          { name: "typecheck", result: "pass" },
          { name: "test", result: "fail", detail: "2 failed" },
          { name: "test:mutation", result: "not run" },
        ],
      })
    );
    expect(
      markdown.endsWith(
        "\n**Checks:** ✅ typecheck · ❌ test (2 failed) · ⏭️ test:mutation\n"
      )
    ).toBe(true);
  });

  it("has no checks line without checks", () => {
    expect(render(review()).markdown).not.toContain("**Checks:**");
  });
});

describe("linkComments", () => {
  it("matches each planned comment to the posted one by file and body", () => {
    const plan = planReview(
      review({
        findings: [finding(), finding({ kind: "nit", title: "Tiny" })],
      }),
      {
        hunks: new Map([
          ["app/components/lesson/full-lesson.tsx", new Set([168])],
        ]),
        prNumber: "82",
        runUrl: "u",
      }
    );
    const posted = plan.inline.map(({ path, body }, i) => ({
      path,
      body: `${body}\n`,
      url: `${URL}${i}`,
    }));
    expect(linkComments(plan.inline, posted.reverse())).toEqual(
      new Map([
        ["f0", `${URL}0`],
        ["f1", `${URL}1`],
      ])
    );
  });

  it("leaves a comment unlinked when nothing matches", () => {
    const planned = [{ key: "f0", path: "a.ts", line: 1, body: "x" }];
    expect(
      linkComments(planned, [{ path: "b.ts", body: "x", url: URL }]).size
    ).toBe(0);
    expect(
      linkComments(planned, [{ path: "a.ts", body: "y", url: URL }]).size
    ).toBe(0);
  });
});

describe("renderVerdict whole output", () => {
  it("renders an empty review as the headline and summary alone", () => {
    expect(render(review()).markdown).toBe(
      [
        "## ✅ Nothing needs your decision",
        "",
        "| | Standards: **PASS** | Spec: **PASS** |",
        "|---|:-:|:-:|",
        "| Fixed by the review | 0 | 0 |",
        "| Needs your decision | 0 | 0 |",
        "| Nits | 0 | 0 |",
        "| Follow-up issues | 0 | 0 |",
        "",
        "- **Standards:** Meets the standards.",
        "- **Spec:** Does what the ticket asked.",
        "",
      ].join("\n")
    );
  });

  it("separates every section with one blank line", () => {
    const { markdown } = render(
      review({
        findings: [
          finding({ kind: "fixed", title: "Fix", body: "Done." }),
          finding({ title: "Q?", path: undefined, body: "Why." }),
        ],
        checks: [{ name: "test", result: "pass" }],
      })
    );
    expect(markdown.split("- **Spec:** Does what the ticket asked.\n")[1]).toBe(
      [
        "",
        "### Decide",
        "",
        "1. **Spec** · Q?",
        "   Why.",
        "",
        "<details><summary>Fixed by the review (1)</summary>",
        "",
        "1. **Spec** · Fix",
        "   Done.",
        "",
        "</details>",
        "",
        "**Checks:** ✅ test",
        "",
      ].join("\n")
    );
  });
});

describe("linkComments whitespace", () => {
  it("ignores whitespace around either body", () => {
    const planned = [{ key: "f0", path: "a.ts", line: 1, body: "x\n" }];
    expect(
      linkComments(planned, [{ path: "a.ts", body: " x", url: URL }]).get("f0")
    ).toBe(URL);
  });
});
