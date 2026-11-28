import { Link } from "react-router";
import { ArrowRight, Sparkles } from "lucide-react";
import { Button } from "~/components/ui/button";
import type { FeaturedCourse, LandingStats } from "~/modules/landing";
import { HeroPreview } from "./hero-preview";

function HeroBackdrop() {
  return (
    <>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] bg-[size:48px_48px] opacity-40 [mask-image:radial-gradient(ellipse_80%_70%_at_30%_0%,black,transparent)]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 right-[-10%] size-[36rem] rounded-full bg-[radial-gradient(circle,var(--chart-2),transparent_65%)] opacity-20 blur-3xl"
      />
    </>
  );
}

function HeroActions({ signedIn }: { signedIn: boolean }) {
  return (
    <div className="mt-10 flex flex-wrap items-center gap-3">
      <Button asChild size="lg" className="h-12 px-6 text-base">
        <Link to="/courses">
          Browse courses
          <ArrowRight className="ml-1 size-4" />
        </Link>
      </Button>
      <Button
        asChild
        size="lg"
        variant="outline"
        className="h-12 bg-background/70 px-6 text-base"
      >
        {signedIn ? (
          <Link to="/dashboard">Go to your dashboard</Link>
        ) : (
          <Link to="/signup">Create a free account</Link>
        )}
      </Button>
    </div>
  );
}

function HeroStats({ stats }: { stats: LandingStats }) {
  const figures = [
    { value: stats.courses, label: "Courses" },
    { value: stats.lessons, label: "Lessons" },
    { value: stats.instructors, label: "Instructors" },
    { value: stats.learners, label: "Learners" },
  ];
  const format = new Intl.NumberFormat("en");

  return (
    <dl className="mt-14 grid max-w-xl grid-cols-2 gap-x-8 gap-y-6 border-t border-border pt-8 sm:grid-cols-4">
      {figures.map((figure) => (
        <div key={figure.label}>
          <dt className="text-sm text-muted-foreground">{figure.label}</dt>
          <dd className="mt-1 text-3xl font-semibold tracking-tight tabular-nums">
            {format.format(figure.value)}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function LandingHero({
  stats,
  spotlight,
  signedIn,
}: {
  stats: LandingStats;
  spotlight: FeaturedCourse | undefined;
  signedIn: boolean;
}) {
  return (
    <section className="relative overflow-hidden">
      <HeroBackdrop />
      <div className="relative mx-auto grid max-w-6xl items-center gap-16 px-6 pt-20 pb-24 lg:grid-cols-[1.1fr_1fr] lg:pt-28 lg:pb-32">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full border border-border bg-background/70 px-3 py-1 text-xs font-medium text-muted-foreground shadow-xs">
            <Sparkles className="size-3.5 text-[var(--chart-1)]" />
            Self-paced courses for developers
          </p>
          <h1 className="mt-6 text-5xl font-semibold tracking-tight text-balance sm:text-6xl lg:text-7xl">
            Learn to code,{" "}
            <span className="bg-gradient-to-r from-[var(--chart-3)] via-[var(--chart-2)] to-[var(--chart-1)] bg-clip-text text-transparent">
              at your own pace.
            </span>
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground">
            Structured courses built by experienced instructors. Watch the
            lesson, take the quiz, and pick up exactly where you left off —
            whenever you have an hour.
          </p>
          <HeroActions signedIn={signedIn} />
          <HeroStats stats={stats} />
        </div>
        {spotlight && <HeroPreview course={spotlight} />}
      </div>
    </section>
  );
}
