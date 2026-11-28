import { and, count, countDistinct, desc, eq, inArray } from "drizzle-orm";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import * as schema from "~/db/schema";
import {
  CourseStatus,
  categories,
  courses,
  enrollments,
  lessons,
  modules,
  users,
} from "~/db/schema";

// ─── Landing ───
// What the public landing page shows: the newest published courses and the
// headline figures. Only published courses count, so a draft never shows up
// in a number or a card a visitor can see.

export type Db = BetterSQLite3Database<typeof schema>;

export const FEATURED_COURSE_COUNT = 3;

export type FeaturedCourse = {
  id: number;
  title: string;
  slug: string;
  description: string;
  coverImageUrl: string | null;
  instructorName: string;
  categoryName: string;
  lessonCount: number;
};

export type LandingStats = {
  courses: number;
  lessons: number;
  instructors: number;
  learners: number;
};

export type Landing = {
  featuredCourses: FeaturedCourse[];
  stats: LandingStats;
};

const isPublished = eq(courses.status, CourseStatus.Published);

function getFeaturedCourses(db: Db): FeaturedCourse[] {
  const newest = db
    .select({
      id: courses.id,
      title: courses.title,
      slug: courses.slug,
      description: courses.description,
      coverImageUrl: courses.coverImageUrl,
      instructorName: users.name,
      categoryName: categories.name,
    })
    .from(courses)
    .innerJoin(users, eq(courses.instructorId, users.id))
    .innerJoin(categories, eq(courses.categoryId, categories.id))
    .where(isPublished)
    .orderBy(desc(courses.createdAt), desc(courses.id))
    .limit(FEATURED_COURSE_COUNT)
    .all();

  if (newest.length === 0) return [];

  const lessonCounts = new Map(
    db
      .select({ courseId: modules.courseId, lessonCount: count(lessons.id) })
      .from(modules)
      .innerJoin(lessons, eq(lessons.moduleId, modules.id))
      .where(
        inArray(
          modules.courseId,
          newest.map((course) => course.id)
        )
      )
      .groupBy(modules.courseId)
      .all()
      .map((row) => [row.courseId, row.lessonCount])
  );

  return newest.map((course) => ({
    ...course,
    lessonCount: lessonCounts.get(course.id) ?? 0,
  }));
}

function getStats(db: Db): LandingStats {
  const catalogue = db
    .select({
      courses: count(courses.id),
      instructors: countDistinct(courses.instructorId),
    })
    .from(courses)
    .where(isPublished)
    .get();

  const lessonTotal = db
    .select({ lessons: count(lessons.id) })
    .from(lessons)
    .innerJoin(modules, eq(lessons.moduleId, modules.id))
    .innerJoin(courses, and(eq(modules.courseId, courses.id), isPublished))
    .get();

  const learnerTotal = db
    .select({ learners: countDistinct(enrollments.userId) })
    .from(enrollments)
    .innerJoin(courses, and(eq(enrollments.courseId, courses.id), isPublished))
    .get();

  return {
    courses: catalogue?.courses ?? 0,
    instructors: catalogue?.instructors ?? 0,
    lessons: lessonTotal?.lessons ?? 0,
    learners: learnerTotal?.learners ?? 0,
  };
}

export function getLanding(db: Db): Landing {
  return { featuredCourses: getFeaturedCourses(db), stats: getStats(db) };
}
