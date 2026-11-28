import type { Finding, Review } from "./review-schema";

// Test data shared by the review's tests: a review shaped like the one PR #82
// got, small enough to read in one screen.

export const finding = (overrides: Partial<Finding> = {}): Finding => ({
  axis: "spec",
  kind: "decision",
  title: "Keep the notes under the video?",
  body: "The notes card still sits under the video.",
  path: "app/components/lesson/full-lesson.tsx",
  line: 168,
  ...overrides,
});

export const review = (overrides: Partial<Review> = {}): Review => ({
  standards: { status: "PASS", summary: "Meets the standards." },
  spec: { status: "PASS", summary: "Does what the ticket asked." },
  findings: [],
  missingRules: [],
  evidence: [],
  checks: [],
  ...overrides,
});
