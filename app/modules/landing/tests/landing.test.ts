import { describe, it, expect, beforeEach } from "vitest";
import { createTestDb, seedBaseData, type TestDb } from "~/test/setup";
import * as schema from "~/db/schema";
import { CourseStatus, UserRole } from "~/db/schema";
import { markdown } from "~/lib/text";
import { createLanding, FEATURED_COURSE_COUNT } from "../index.server";

let db: TestDb;
let base: ReturnType<typeof seedBaseData>;

beforeEach(() => {
  db = createTestDb();
  base = seedBaseData(db);
});

// ─── Fixtures ───
// The landing module only reads; courses, lessons and enrollments are written
// by routes, so rows go in directly. Kept in one place so a schema change
// touches only this block.

let counter = 0;

function addUser(role = UserRole.Student) {
  counter += 1;
  return db
    .insert(schema.users)
    .values({ name: `User ${counter}`, email: `u${counter}@example.com`, role })
    .returning()
    .get();
}

function addCourse(
  title: string,
  {
    status = CourseStatus.Published,
    createdAt = "2026-01-01T00:00:00.000Z",
    instructorId = base.instructor.id,
  } = {}
) {
  counter += 1;
  return db
    .insert(schema.courses)
    .values({
      title,
      slug: `course-${counter}`,
      description: `${title} description`,
      salesCopy: markdown(title),
      instructorId,
      categoryId: base.category.id,
      status,
      createdAt,
    })
    .returning()
    .get();
}

function addLessons(courseId: number, lessonsPerModule: number[]) {
  lessonsPerModule.forEach((lessonCount, moduleIndex) => {
    const module = db
      .insert(schema.modules)
      .values({ courseId, title: "Module", position: moduleIndex })
      .returning()
      .get();
    for (let position = 0; position < lessonCount; position++) {
      db.insert(schema.lessons)
        .values({ moduleId: module.id, title: "Lesson", position })
        .run();
    }
  });
}

function enroll(userId: number, courseId: number) {
  db.insert(schema.enrollments).values({ userId, courseId }).run();
}

function get() {
  return createLanding(db).get();
}

describe("featured courses", () => {
  it("lists the newest published courses first, up to the limit", () => {
    db.delete(schema.courses).run();
    addCourse("Too old", { createdAt: "2024-01-01T00:00:00.000Z" });
    addCourse("Oldest", { createdAt: "2025-01-01T00:00:00.000Z" });
    addCourse("Newest", { createdAt: "2026-06-01T00:00:00.000Z" });
    addCourse("Middle", { createdAt: "2026-03-01T00:00:00.000Z" });

    const titles = get().featuredCourses.map((course) => course.title);

    expect(titles).toHaveLength(FEATURED_COURSE_COUNT);
    expect(titles).toEqual(["Newest", "Middle", "Oldest"]);
  });

  it("leaves out drafts and archived courses", () => {
    addCourse("Draft", {
      status: CourseStatus.Draft,
      createdAt: "2027-01-01T00:00:00.000Z",
    });
    addCourse("Archived", {
      status: CourseStatus.Archived,
      createdAt: "2027-01-01T00:00:00.000Z",
    });

    const titles = get().featuredCourses.map((course) => course.title);

    expect(titles).toEqual(["Test Course"]);
  });

  it("names the instructor and category, and counts lessons across modules", () => {
    addLessons(base.course.id, [2, 3]);

    expect(get().featuredCourses).toEqual([
      {
        id: base.course.id,
        title: "Test Course",
        slug: "test-course",
        description: "A test course",
        coverImageUrl: null,
        instructorName: "Test Instructor",
        categoryName: "Programming",
        lessonCount: 5,
      },
    ]);
  });

  it("counts zero lessons for a course with none", () => {
    addLessons(base.course.id, [0]);

    expect(get().featuredCourses[0].lessonCount).toBe(0);
  });

  it("is empty when nothing is published", () => {
    db.delete(schema.courses).run();

    expect(get().featuredCourses).toEqual([]);
  });
});

describe("stats", () => {
  it("counts only what belongs to published courses", () => {
    const otherInstructor = addUser(UserRole.Instructor);
    const second = addCourse("Second", { instructorId: otherInstructor.id });
    const draft = addCourse("Draft", {
      status: CourseStatus.Draft,
      instructorId: addUser(UserRole.Instructor).id,
    });
    addLessons(base.course.id, [2]);
    addLessons(second.id, [1, 1]);
    addLessons(draft.id, [7]);

    const learner = addUser();
    enroll(learner.id, base.course.id);
    enroll(learner.id, second.id);
    enroll(base.user.id, base.course.id);
    enroll(addUser().id, draft.id);

    expect(get().stats).toEqual({
      courses: 2,
      lessons: 4,
      instructors: 2,
      learners: 2,
    });
  });

  it("is all zeros for an empty catalogue", () => {
    db.delete(schema.courses).run();

    expect(get().stats).toEqual({
      courses: 0,
      lessons: 0,
      instructors: 0,
      learners: 0,
    });
  });
});
