import { CheckCircle2, Circle, PlayCircle, Trophy } from "lucide-react";
import { CourseImage } from "~/components/course-image";
import type { FeaturedCourse } from "~/modules/landing";

// Illustrative only: a picture of a lesson in progress, built from a real
// course so the visitor sees the catalogue, not stock art.
const OUTLINE = [
  { title: "Getting set up", state: "done" },
  { title: "Core concepts", state: "done" },
  { title: "Your first project", state: "current" },
  { title: "Going further", state: "next" },
] as const;

type OutlineState = (typeof OUTLINE)[number]["state"];

const STEP_ICON: Record<OutlineState, React.ReactNode> = {
  done: <CheckCircle2 className="size-4 text-[var(--chart-2)]" />,
  current: <PlayCircle className="size-4 text-foreground" />,
  next: <Circle className="size-4 text-muted-foreground/50" />,
};

const STEP_TEXT: Record<OutlineState, string> = {
  done: "",
  current: "font-medium",
  next: "text-muted-foreground",
};

function WindowCover({ course }: { course: FeaturedCourse }) {
  return (
    <>
      <div className="flex items-center gap-1.5 border-b border-border bg-muted/60 px-4 py-3">
        <span className="size-2.5 rounded-full bg-[var(--chart-1)]/70" />
        <span className="size-2.5 rounded-full bg-[var(--chart-4)]/70" />
        <span className="size-2.5 rounded-full bg-[var(--chart-2)]/70" />
        <span className="ml-3 truncate text-xs text-muted-foreground">
          cadence / {course.slug}
        </span>
      </div>
      <div className="relative">
        <CourseImage
          src={course.coverImageUrl}
          alt=""
          className="aspect-video w-full object-cover"
        />
        <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-black/60 px-2.5 py-1 text-xs font-medium text-white backdrop-blur">
          <PlayCircle className="size-3.5" />
          Lesson 3 · 12 min
        </span>
      </div>
    </>
  );
}

function LessonProgress({ course }: { course: FeaturedCourse }) {
  return (
    <div className="space-y-4 p-5">
      <div>
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
          {course.categoryName}
        </p>
        <p className="mt-1 font-semibold leading-snug">{course.title}</p>
      </div>
      <div>
        <div className="flex justify-between text-xs text-muted-foreground">
          <span>Your progress</span>
          <span className="tabular-nums">50%</span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
          <div className="h-full w-1/2 rounded-full bg-gradient-to-r from-[var(--chart-3)] to-[var(--chart-2)]" />
        </div>
      </div>
      <ul className="space-y-2.5 text-sm">
        {OUTLINE.map((step) => (
          <li key={step.title} className="flex items-center gap-2.5">
            {STEP_ICON[step.state]}
            <span className={STEP_TEXT[step.state]}>{step.title}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function FloatingCards({ lessonCount }: { lessonCount: number }) {
  return (
    <>
      <div className="absolute top-[18%] -left-8 hidden items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 shadow-xl sm:flex">
        <span className="flex size-9 items-center justify-center rounded-lg bg-[var(--chart-4)]/20">
          <Trophy className="size-4 text-[var(--chart-5)]" />
        </span>
        <div>
          <p className="text-sm font-semibold">Quiz passed</p>
          <p className="text-xs text-muted-foreground">9 of 10 correct</p>
        </div>
      </div>
      <div className="absolute -top-5 -right-4 hidden rounded-xl border border-border bg-card px-4 py-3 shadow-xl sm:block">
        <p className="text-2xl font-semibold tabular-nums">{lessonCount}</p>
        <p className="text-xs text-muted-foreground">lessons in this course</p>
      </div>
    </>
  );
}

export function HeroPreview({ course }: { course: FeaturedCourse }) {
  return (
    <div aria-hidden className="relative mx-auto w-full max-w-md lg:max-w-none">
      <div className="absolute -inset-4 rounded-[2rem] bg-gradient-to-br from-[var(--chart-2)]/25 via-transparent to-[var(--chart-1)]/25 blur-2xl" />
      <div className="relative overflow-hidden rounded-2xl border border-border bg-card shadow-2xl shadow-black/10">
        <WindowCover course={course} />
        <LessonProgress course={course} />
      </div>
      <FloatingCards lessonCount={course.lessonCount} />
    </div>
  );
}
