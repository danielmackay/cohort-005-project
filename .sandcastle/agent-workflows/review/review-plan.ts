import { createHash } from "node:crypto";
import { z } from "zod/v4";
import type { Finding, Review } from "./review-schema";

// What the workflow does with each finding, decided here so the steps that
// hold the GitHub token only run `gh` over files this script wrote:
//
//   decision, nit  → an inline comment, when its line is in the diff. A
//                    finding off the diff stays in the verdict, with its body.
//   follow-up      → an issue labelled `review:follow-up`, found again by its
//                    marker on a re-run instead of filed twice.
//   fixed          → the verdict only.

export const inlineCommentSchema = z.strictObject({
  key: z.string(),
  path: z.string(),
  line: z.number(),
  body: z.string(),
});

export const followUpSchema = z.strictObject({
  key: z.string(),
  marker: z.string(),
  title: z.string(),
  body: z.string(),
});

export const planSchema = z.strictObject({
  inline: z.array(inlineCommentSchema),
  followUps: z.array(followUpSchema),
});

export type InlineComment = z.infer<typeof inlineCommentSchema>;
export type FollowUp = z.infer<typeof followUpSchema>;
export type ReviewPlan = z.infer<typeof planSchema>;

export type PlanContext = {
  hunks: Map<string, Set<number>>;
  prNumber: string;
  runUrl: string;
};

/** A finding's stable id within one review: its index. */
export const findingKey = (index: number): string => `f${index}`;

const kindLabel = { decision: "Decision", nit: "Nit" } as const;
const axisLabel = { standards: "Standards", spec: "Spec" } as const;

export const inlineBody = (finding: Finding): string => {
  const kind = finding.kind === "nit" ? kindLabel.nit : kindLabel.decision;
  return `**${kind}** · ${axisLabel[finding.axis]}: ${finding.title}\n\n${finding.body}`;
};

type Located = Finding & { path: string; line: number };

const isOnDiff = (
  finding: Finding,
  hunks: PlanContext["hunks"]
): finding is Located =>
  finding.path !== undefined &&
  finding.line !== undefined &&
  (hunks.get(finding.path)?.has(finding.line) ?? false);

// The same problem found by a later run gets the same marker, so the
// workflow finds the issue it already filed. The wording of a title changes
// between runs; the file and the rule do not.
export const followUpMarker = (finding: Finding): string => {
  const identity = `${finding.path ?? ""}|${finding.rule ?? finding.title}`;
  const hash = createHash("sha1").update(identity).digest("hex").slice(0, 12);
  return `<!-- review-follow-up:${hash} -->`;
};

const followUpBody = (finding: Finding, context: PlanContext): string => {
  const where =
    finding.path === undefined
      ? ""
      : `\`${finding.path}${finding.line === undefined ? "" : `:${finding.line}`}\`\n\n`;
  return [
    `${where}${finding.body}`,
    "",
    `Found by the [review run](${context.runUrl}) on #${context.prNumber}, which did not introduce it.`,
    "",
    followUpMarker(finding),
    "",
    "🤖",
  ].join("\n");
};

export function planReview(review: Review, context: PlanContext): ReviewPlan {
  const plan: ReviewPlan = { inline: [], followUps: [] };
  review.findings.forEach((finding, index) => {
    const key = findingKey(index);
    if (finding.kind === "follow-up") {
      plan.followUps.push({
        key,
        marker: followUpMarker(finding),
        title: finding.title,
        body: followUpBody(finding, context),
      });
      return;
    }
    if (finding.kind === "fixed") return;
    if (!isOnDiff(finding, context.hunks)) {
      console.error(
        `Not on a diff line, so not an inline comment: ${finding.path ?? "(no file)"}:${finding.line ?? "-"}. It stays in the verdict.`
      );
      return;
    }
    plan.inline.push({
      key,
      path: finding.path,
      line: finding.line,
      body: inlineBody(finding),
    });
  });
  return plan;
}
