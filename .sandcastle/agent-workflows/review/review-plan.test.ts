import { describe, expect, it } from "vitest";
import { finding, review } from "./review-fixtures";
import { followUpMarker, planReview, planSchema } from "./review-plan";

const context = {
  hunks: new Map([["app/components/lesson/full-lesson.tsx", new Set([168])]]),
  prNumber: "82",
  runUrl: "https://github.com/o/r/actions/runs/1",
};

describe("planReview", () => {
  it("turns a decision on a diff line into an inline comment", () => {
    const plan = planReview(review({ findings: [finding()] }), context);
    expect(plan.inline).toEqual([
      {
        key: "f0",
        path: "app/components/lesson/full-lesson.tsx",
        line: 168,
        body: "**Decision** · Spec: Keep the notes under the video?\n\nThe notes card still sits under the video.",
      },
    ]);
    expect(plan.followUps).toEqual([]);
  });

  it("labels a nit as a nit", () => {
    const plan = planReview(
      review({ findings: [finding({ kind: "nit", axis: "standards" })] }),
      context
    );
    expect(plan.inline[0]?.body).toMatch(/^\*\*Nit\*\* · Standards: /);
  });

  it("keeps a finding off the diff, or with no line, out of the inline comments", () => {
    const plan = planReview(
      review({
        findings: [
          finding({ line: 999 }),
          finding({ path: "other.ts" }),
          finding({ line: undefined }),
          finding({ path: undefined, line: undefined }),
        ],
      }),
      context
    );
    expect(plan.inline).toEqual([]);
  });

  it("posts nothing for a fixed finding", () => {
    const plan = planReview(
      review({ findings: [finding({ kind: "fixed" })] }),
      context
    );
    expect(plan).toEqual({ inline: [], followUps: [] });
  });

  it("keys each finding by its index in the review", () => {
    const plan = planReview(
      review({
        findings: [
          finding({ kind: "fixed" }),
          finding(),
          finding({ kind: "follow-up" }),
        ],
      }),
      context
    );
    expect(plan.inline.map(({ key }) => key)).toEqual(["f1"]);
    expect(plan.followUps.map(({ key }) => key)).toEqual(["f2"]);
  });

  it("files a follow-up as an issue, wherever its line is", () => {
    const pre = finding({
      kind: "follow-up",
      title: "Quiz writes are not in a transaction",
      path: "app/modules/lesson-page/lib/queries.ts",
      line: 463,
      rule: "Wrap related writes in a transaction",
    });
    const [followUp] = planReview(
      review({ findings: [pre] }),
      context
    ).followUps;
    expect(followUp?.title).toBe("Quiz writes are not in a transaction");
    expect(followUp?.marker).toBe(followUpMarker(pre));
    expect(followUp?.body).toBe(
      [
        "`app/modules/lesson-page/lib/queries.ts:463`",
        "",
        "The notes card still sits under the video.",
        "",
        "Found by the [review run](https://github.com/o/r/actions/runs/1) on #82, which did not introduce it.",
        "",
        followUpMarker(pre),
        "",
        "🤖",
      ].join("\n")
    );
  });

  it("writes a follow-up with no file without a location line", () => {
    const pre = finding({
      kind: "follow-up",
      path: undefined,
      line: undefined,
    });
    const [followUp] = planReview(
      review({ findings: [pre] }),
      context
    ).followUps;
    expect(followUp?.body.startsWith("The notes card")).toBe(true);
  });

  it("names the file alone when a follow-up has no line", () => {
    const pre = finding({ kind: "follow-up", line: undefined });
    const [followUp] = planReview(
      review({ findings: [pre] }),
      context
    ).followUps;
    expect(
      followUp?.body.startsWith("`app/components/lesson/full-lesson.tsx`\n")
    ).toBe(true);
  });
});

describe("followUpMarker", () => {
  it("stays the same when the title is reworded, if the file and rule match", () => {
    const a = finding({ title: "One wording", rule: "Rule" });
    const b = finding({ title: "Another wording", line: 12, rule: "Rule" });
    expect(followUpMarker(a)).toBe(followUpMarker(b));
    expect(followUpMarker(a)).toMatch(
      /^<!-- review-follow-up:[0-9a-f]{12} -->$/
    );
  });

  it("differs by file, by rule, and by title when there is no rule", () => {
    const base = followUpMarker(finding({ rule: "Rule" }));
    expect(followUpMarker(finding({ rule: "Other" }))).not.toBe(base);
    expect(followUpMarker(finding({ rule: "Rule", path: "x.ts" }))).not.toBe(
      base
    );
    expect(followUpMarker(finding({ title: "A" }))).not.toBe(
      followUpMarker(finding({ title: "B" }))
    );
    expect(followUpMarker(finding({ path: undefined }))).not.toBe(
      followUpMarker(finding())
    );
  });
});

describe("planSchema", () => {
  it("reads back the plan review.ts writes, and nothing else", () => {
    const plan = planReview(
      review({ findings: [finding(), finding({ kind: "follow-up" })] }),
      context
    );
    expect(planSchema.parse(JSON.parse(JSON.stringify(plan)))).toEqual(plan);
    expect(() =>
      planSchema.parse({ ...plan, inline: [{ ...plan.inline[0], extra: 1 }] })
    ).toThrow();
    expect(() =>
      planSchema.parse({
        ...plan,
        followUps: [{ ...plan.followUps[0], extra: 1 }],
      })
    ).toThrow();
    expect(() => planSchema.parse({ ...plan, extra: 1 })).toThrow();
  });
});
