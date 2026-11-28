import { Link } from "react-router";
import { ArrowRight, BookOpen } from "lucide-react";
import { Button } from "~/components/ui/button";
import { CourseImage } from "~/components/course-image";
import type { FeaturedCourse } from "~/modules/landing";

function FeaturedCourseCard({ course }: { course: FeaturedCourse }) {
  return (
    <Link
      to={`/courses/${course.slug}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card transition-all hover:-translate-y-1 hover:shadow-xl hover:shadow-black/5"
    >
      <div className="overflow-hidden">
        <CourseImage
          src={course.coverImageUrl}
          alt={course.title}
          className="aspect-video w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
      </div>
      <div className="flex flex-1 flex-col p-6">
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
          {course.categoryName}
        </p>
        <h3 className="mt-2 text-lg font-semibold leading-snug">
          {course.title}
        </h3>
        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
          {course.description}
        </p>
        <div className="mt-auto flex items-center justify-between pt-6 text-sm text-muted-foreground">
          <span>{course.instructorName}</span>
          <span className="flex items-center gap-1.5">
            <BookOpen className="size-3.5" />
            {course.lessonCount} lessons
          </span>
        </div>
      </div>
    </Link>
  );
}

export function FeaturedCourses({ courses }: { courses: FeaturedCourse[] }) {
  if (courses.length === 0) return null;

  return (
    <section className="mx-auto max-w-6xl px-6 py-24">
      <div className="mb-12 flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="text-sm font-medium text-muted-foreground">
            New on Cadence
          </p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
            Start with a featured course
          </h2>
        </div>
        <Button asChild variant="ghost">
          <Link to="/courses">
            View all courses
            <ArrowRight className="ml-1 size-4" />
          </Link>
        </Button>
      </div>
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {courses.map((course) => (
          <FeaturedCourseCard key={course.id} course={course} />
        ))}
      </div>
    </section>
  );
}
