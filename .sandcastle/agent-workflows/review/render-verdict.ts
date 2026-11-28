import type { InlineComment, ReviewPlan } from "./review-plan";
import { findingKey } from "./review-plan";
import type { Finding, Image, Review } from "./review-schema";

// The verdict comment, rendered from the review's structured output. It is
// written for a person with a minute to spare: the headline says whether they
// are needed, the decisions come next with a link to each inline comment, and
// everything that needs nobody (fixes, nits, follow-ups, evidence) is folded
// away underneath.

export type PostedComment = { path: string; body: string; url: string };

export type RenderInput = {
  review: Review;
  plan: ReviewPlan;
  /** Finding key → the URL of its inline comment. */
  commentUrls: Map<string, string>;
  /** Finding key → the URL of its follow-up issue. */
  issueUrls: Map<string, string>;
  /** Screenshots that are missing on disk are left out, not linked broken. */
  hasImage: (path: string) => boolean;
};

type Keyed = { key: string; finding: Finding };

const axisLabel = { standards: "Standards", spec: "Spec" } as const;
const statusLabel = {
  PASS: "PASS",
  CHANGES_REQUESTED: "CHANGES REQUESTED",
  NO_SPEC: "no spec",
} as const;
const checkIcon = { pass: "✅", fail: "❌", "not run": "⏭️" } as const;

/** Matches each planned inline comment to the comment GitHub created for it. */
export function linkComments(
  planned: InlineComment[],
  posted: PostedComment[]
): Map<string, string> {
  const urls = new Map<string, string>();
  for (const comment of planned) {
    const match = posted.find(
      ({ path, body }) =>
        path === comment.path && body.trim() === comment.body.trim()
    );
    if (match) urls.set(comment.key, match.url);
  }
  return urls;
}

const ofKind = (review: Review, kind: Finding["kind"]): Keyed[] =>
  review.findings
    .map((finding, index) => ({ key: findingKey(index), finding }))
    .filter(({ finding }) => finding.kind === kind);

const count = (items: Keyed[], axis: Finding["axis"]): number =>
  items.filter(({ finding }) => finding.axis === axis).length;

function headline(review: Review, decisions: number): string {
  const requested = [review.standards, review.spec].some(
    ({ status }) => status === "CHANGES_REQUESTED"
  );
  if (requested) {
    const extra =
      decisions > 0
        ? `, ${decisions} decision${decisions === 1 ? "" : "s"}`
        : "";
    return `## ❌ Changes requested${extra}`;
  }
  if (decisions > 0) return `## ⚠️ Needs your decision (${decisions})`;
  return "## ✅ Nothing needs your decision";
}

function summaryTable(review: Review): string[] {
  const rows: [string, Finding["kind"]][] = [
    ["Fixed by the review", "fixed"],
    ["Needs your decision", "decision"],
    ["Nits", "nit"],
    ["Follow-up issues", "follow-up"],
  ];
  return [
    `| | Standards: **${statusLabel[review.standards.status]}** | Spec: **${statusLabel[review.spec.status]}** |`,
    "|---|:-:|:-:|",
    ...rows.map(([label, kind]) => {
      const items = ofKind(review, kind);
      return `| ${label} | ${count(items, "standards")} | ${count(items, "spec")} |`;
    }),
    "",
    `- **Standards:** ${review.standards.summary}`,
    `- **Spec:** ${review.spec.summary}`,
  ];
}

const location = (finding: Finding): string | undefined =>
  finding.path === undefined
    ? undefined
    : `${finding.path}${finding.line === undefined ? "" : `:${finding.line}`}`;

const indent = (text: string): string =>
  text
    .split("\n")
    .map((line) => (line === "" ? "" : `   ${line}`))
    .join("\n");

// A finding with an inline comment links to it, so its body is not repeated.
// One without (off the diff, or no file) carries its body here instead.
function leftItem(
  { key, finding }: Keyed,
  index: number,
  urls: Map<string, string>
): string {
  const head = `${index + 1}. **${axisLabel[finding.axis]}** · ${finding.title}`;
  const url = urls.get(key);
  const where = location(finding);
  if (url) return `${head} → [${where ?? "comment"}](${url})`;
  const suffix = where === undefined ? "" : ` · \`${where}\``;
  return `${head}${suffix}\n${indent(finding.body)}`;
}

const escapeCell = (text: string): string => text.replaceAll("|", "\\|");

function imageTable(
  images: Image[],
  hasImage: RenderInput["hasImage"]
): string[] {
  const shown = images.filter(({ path }) => hasImage(path));
  if (shown.length === 0) return [];
  return [
    `| ${shown.map(({ label }) => escapeCell(label)).join(" | ")} |`,
    `|${shown.map(() => "---").join("|")}|`,
    `| ${shown.map(({ label, path }) => `![${escapeCell(label)}](${path})`).join(" | ")} |`,
  ];
}

function fixedItem(
  { finding }: Keyed,
  index: number,
  input: RenderInput
): string[] {
  const commit = finding.commit === undefined ? "" : ` (${finding.commit})`;
  const images = imageTable(finding.evidence ?? [], input.hasImage);
  return [
    `${index + 1}. **${axisLabel[finding.axis]}** · ${finding.title}${commit}`,
    indent(finding.body),
    ...(images.length > 0 ? ["", ...images.map(indent)] : []),
  ];
}

function followUpItem(
  { key, finding }: Keyed,
  urls: Map<string, string>
): string {
  const url = urls.get(key);
  if (!url) return `- ${finding.title} (not filed: see the run's log)`;
  return `- [#${url.split("/").at(-1)}](${url}) ${finding.title}`;
}

const folded = (summary: string, body: string[]): string[] =>
  body.length === 0
    ? []
    : [
        "",
        `<details><summary>${summary}</summary>`,
        "",
        ...body,
        "",
        "</details>",
      ];

function foldedSections(input: RenderInput): string[] {
  const { review } = input;
  const nits = ofKind(review, "nit");
  const fixed = ofKind(review, "fixed");
  const followUps = ofKind(review, "follow-up");
  return [
    ...folded(
      `Nits (${nits.length})`,
      nits.map((item, i) => leftItem(item, i, input.commentUrls))
    ),
    ...folded(
      `Fixed by the review (${fixed.length})`,
      fixed.flatMap((item, i) => fixedItem(item, i, input))
    ),
    ...folded(
      `Follow-up issues (${followUps.length}): problems this PR did not introduce`,
      followUps.map((item) => followUpItem(item, input.issueUrls))
    ),
    ...folded(
      `Rules this review wanted and could not find (${review.missingRules.length})`,
      review.missingRules.map(
        ({ rule, wouldHaveCaught }) => `- **${rule}** ${wouldHaveCaught}`
      )
    ),
    ...folded("Evidence", imageTable(review.evidence, input.hasImage)),
  ];
}

function checksLine(review: Review): string[] {
  if (review.checks.length === 0) return [];
  const parts = review.checks.map(
    ({ name, result, detail }) =>
      `${checkIcon[result]} ${name}${detail ? ` (${detail})` : ""}`
  );
  return ["", `**Checks:** ${parts.join(" · ")}`];
}

export function renderVerdict(input: RenderInput): {
  markdown: string;
  decisions: number;
} {
  const decisions = ofKind(input.review, "decision");
  const decide =
    decisions.length === 0
      ? []
      : [
          "",
          "### Decide",
          "",
          ...decisions.map((item, i) => leftItem(item, i, input.commentUrls)),
        ];
  const lines = [
    headline(input.review, decisions.length),
    "",
    ...summaryTable(input.review),
    ...decide,
    ...foldedSections(input),
    ...checksLine(input.review),
  ];
  return { markdown: `${lines.join("\n")}\n`, decisions: decisions.length };
}
