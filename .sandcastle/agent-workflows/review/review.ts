import { execFileSync } from "node:child_process";
import * as path from "node:path";
import * as sandcastle from "@ai-hero/sandcastle";
import { noSandbox } from "@ai-hero/sandcastle/sandboxes/no-sandbox";
import { claudeAgent, required, writeJson } from "../shared/common";
import { extractionPrompt } from "../shared/extraction-prompt";
import { runWithExtraction } from "../shared/run-with-extraction";
import { diffLines } from "./diff-lines";
import { planReview } from "./review-plan";
import { reviewSchema } from "./review-schema";

const BASE_REF = required("BASE_REF");
const PR_NUMBER = required("PR_NUMBER");

// The agent fixes and commits, and hands back its verdict and findings as
// structured output. This script plans what the workflow posts. The steps
// that hold the GitHub token only run `gh` over the files written here, and
// render-verdict-cli.ts turns them into the verdict comment.
const result = await runWithExtraction({
  name: "review",
  agent: claudeAgent(),
  sandbox: noSandbox(),
  logging: { type: "stdout" },
  promptFile: path.join(import.meta.dirname, "prompt.md"),
  promptArgs: {
    PR_NUMBER,
    BRANCH: required("BRANCH"),
    BASE_REF,
  },
  output: sandcastle.Output.object({ tag: "review", schema: reviewSchema }),
  extractionPrompt: extractionPrompt("review", reviewSchema),
});

const git = (...args: string[]): string =>
  execFileSync("git", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });

// The diff after the agent's commits: the comments land on that.
const plan = planReview(result.output, {
  hunks: diffLines(git("diff", `origin/${BASE_REF}...HEAD`)),
  prNumber: PR_NUMBER,
  runUrl: required("RUN_URL"),
});

writeJson("review.json", result.output);
writeJson("review-plan.json", plan);
writeJson("follow-ups.json", plan.followUps);
// The request body for POST /repos/{owner}/{repo}/pulls/{n}/reviews.
writeJson("review-comments.json", {
  commit_id: git("rev-parse", "HEAD").trim(),
  event: "COMMENT",
  body: "Line comments from the review run. The verdict comment links to each one.",
  comments: plan.inline.map(({ path: file, line, body }) => ({
    path: file,
    line,
    body,
    side: "RIGHT",
  })),
});
