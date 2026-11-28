import * as fs from "node:fs";
import * as path from "node:path";
import { z } from "zod/v4";
import { outputDir } from "../shared/common";
import { linkComments, renderVerdict } from "./render-verdict";
import { planSchema } from "./review-plan";
import { reviewSchema } from "./review-schema";

// Renders the verdict comment from the files review.ts and the posting steps
// wrote. It runs in a step with no GitHub token: it only reads and writes
// files. With no review.json (the agent broke) it writes nothing, and the
// posting step falls back to its "no verdict" message.
//
// Reads, from OUTPUT_DIR:
//   review.json, review-plan.json      written by review.ts
//   review-comment-links.json          the inline comments GitHub created
//   follow-up-issues.json              the issue each follow-up went to
// Writes VERDICT_FILE, and `verdict` and `decisions` to GITHUB_OUTPUT.

const postedSchema = z.array(
  z.object({ path: z.string(), body: z.string(), url: z.string() })
);
const issuesSchema = z.array(z.object({ key: z.string(), url: z.string() }));

const file = (name: string): string => path.join(outputDir(), name);

function readJson<T>(name: string, schema: z.ZodType<T>): T | undefined {
  if (!fs.existsSync(file(name))) return undefined;
  return schema.parse(JSON.parse(fs.readFileSync(file(name), "utf8")));
}

function setOutput(values: Record<string, string>): void {
  const target = process.env.GITHUB_OUTPUT;
  const lines = Object.entries(values).map(([k, v]) => `${k}=${v}\n`);
  if (target) fs.appendFileSync(target, lines.join(""));
  else console.error(lines.join(""));
}

const review = readJson("review.json", reviewSchema);
const plan = readJson("review-plan.json", planSchema);

if (!review || !plan) {
  console.error("No review output to render. The posting step falls back.");
  setOutput({ verdict: "false", decisions: "0" });
} else {
  const posted = readJson("review-comment-links.json", postedSchema) ?? [];
  const issues = readJson("follow-up-issues.json", issuesSchema) ?? [];
  const commentUrls = linkComments(plan.inline, posted);
  const unlinked = plan.inline.filter(({ key }) => !commentUrls.has(key));
  for (const { path: p, line } of unlinked) {
    console.error(`No posted comment found for ${p}:${line}.`);
  }
  const { markdown, decisions } = renderVerdict({
    review,
    plan,
    commentUrls,
    issueUrls: new Map(issues.map(({ key, url }) => [key, url])),
    hasImage: (image) => fs.existsSync(image),
  });
  fs.writeFileSync(
    process.env.VERDICT_FILE ?? "/tmp/review-verdict.md",
    markdown
  );
  setOutput({ verdict: "true", decisions: String(decisions) });
}
