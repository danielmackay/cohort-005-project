import { z } from "zod/v4";

// Everything the review hands back. review.ts plans the inline comments and
// follow-up issues from it, and render-verdict.ts turns it into the verdict
// comment. The agent writes no Markdown layout itself, so every verdict has
// the same shape and leads with what the human has to do.

const axisVerdict = z.strictObject({
  status: z
    .enum(["PASS", "CHANGES_REQUESTED", "NO_SPEC"])
    .describe(
      "CHANGES_REQUESTED when a finding you left must be fixed before merge. NO_SPEC only for the spec axis, when the ticket is missing."
    ),
  summary: z
    .string()
    .min(1)
    .describe("One sentence: the reason for this verdict."),
});

const image = z.strictObject({
  label: z.string().min(1).describe("A short caption, e.g. before, after."),
  path: z
    .string()
    .regex(/^\/tmp\/evidence\/[\w.-]+\.png$/)
    .describe("A PNG you saved under /tmp/evidence/."),
});

export const findingKinds = ["fixed", "decision", "follow-up", "nit"] as const;

const finding = z.strictObject({
  axis: z.enum(["standards", "spec"]),
  kind: z
    .enum(findingKinds)
    .describe(
      [
        "fixed: you fixed it in a commit on the branch.",
        "decision: left for the human, who has to choose (a product call, a trade-off, a rule that may not apply).",
        "follow-up: a real problem this PR did not introduce (pre-existing, or code moved unchanged). It becomes an issue, not a PR comment.",
        "nit: left, minor, safe to ignore.",
      ].join(" ")
    ),
  title: z
    .string()
    .min(1)
    .max(140)
    .describe(
      "One line. For a decision, the question the human answers, e.g. 'Keep the notes under the video, or move them next to the discussion?'"
    ),
  body: z
    .string()
    .min(1)
    .describe(
      "Markdown: the standard heading or the quoted spec line it concerns, what you found, and what you did or what to do instead."
    ),
  path: z
    .string()
    .min(1)
    .optional()
    .describe("The file, relative to the repository root."),
  line: z
    .number()
    .int()
    .positive()
    .optional()
    .describe(
      "A line in the file as it is now, inside a hunk of the diff against the base. Decisions and nits on such a line become inline comments."
    ),
  rule: z
    .string()
    .min(1)
    .optional()
    .describe("The CODING_STANDARDS.md heading or baseline smell it breaks."),
  commit: z
    .string()
    .regex(/^[0-9a-f]{7,40}$/)
    .optional()
    .describe(
      "For a fixed finding: the short hash of the commit that fixed it."
    ),
  evidence: z
    .array(image)
    .optional()
    .describe("Screenshots for this finding, e.g. before and after a fix."),
});

export const reviewSchema = z
  .strictObject({
    standards: axisVerdict,
    spec: axisVerdict,
    findings: z
      .array(finding)
      .describe("Every finding, fixed or left, worst first. Empty is fine."),
    missingRules: z
      .array(
        z.strictObject({
          rule: z.string().min(1).describe("The rule, stated as a rule."),
          wouldHaveCaught: z
            .string()
            .min(1)
            .describe("What in this change it would have caught."),
        })
      )
      .describe(
        "Anything you wanted to fail the change for that no standard covers. The retro reads this list."
      ),
    evidence: z
      .array(image)
      .describe(
        "Screenshots of the final state that belong to no one finding."
      ),
    checks: z
      .array(
        z.strictObject({
          name: z.string().min(1).describe("e.g. typecheck, test"),
          result: z.enum(["pass", "fail", "not run"]),
          detail: z
            .string()
            .optional()
            .describe("e.g. '709 passed' or the failure."),
        })
      )
      .describe("The verification checks you ran after your last fix."),
  })
  .describe("The review's verdict and findings.");

export type Review = z.infer<typeof reviewSchema>;
export type Finding = Review["findings"][number];
export type Image = z.infer<typeof image>;
