import { BarChart3, Compass, ListChecks } from "lucide-react";

const STEPS = [
  {
    icon: Compass,
    title: "Pick a course",
    body: "Every course is a clear path of modules and lessons, written by an instructor who does this for a living.",
  },
  {
    icon: ListChecks,
    title: "Learn by doing",
    body: "Watch the lesson, keep notes beside it, and check what stuck with a short quiz before you move on.",
  },
  {
    icon: BarChart3,
    title: "Keep your place",
    body: "Your dashboard remembers every lesson you finish, so ten spare minutes is enough to make progress.",
  },
];

export function HowItWorks() {
  return (
    <section className="border-y border-border bg-muted/40">
      <div className="mx-auto grid max-w-6xl gap-12 px-6 py-24 lg:grid-cols-[1fr_2fr] lg:gap-20">
        <div>
          <p className="text-sm font-medium text-muted-foreground">
            How it works
          </p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
            A structure that fits around your week.
          </h2>
        </div>
        <ol className="grid gap-10 sm:grid-cols-3 sm:gap-8">
          {STEPS.map((step, index) => (
            <li key={step.title}>
              <div className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-xl border border-border bg-background shadow-xs">
                  <step.icon className="size-5" />
                </span>
                <span className="font-mono text-xs text-muted-foreground">
                  0{index + 1}
                </span>
              </div>
              <h3 className="mt-5 font-semibold">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {step.body}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
