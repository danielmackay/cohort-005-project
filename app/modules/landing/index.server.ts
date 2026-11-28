import { db } from "~/db";
import { getLanding, type Db } from "./lib/landing";

export {
  FEATURED_COURSE_COUNT,
  type FeaturedCourse,
  type Landing,
  type LandingStats,
} from "./lib/landing";

/**
 * The landing page's data bound to a database. The app uses `landing`, which
 * reads the app database; tests build their own against a test database.
 */
export function createLanding(database: Db) {
  return {
    /**
     * The newest published courses, each with its lesson count, and the
     * catalogue's headline figures. Drafts and archived courses are left out
     * of both.
     */
    get() {
      return getLanding(database);
    },
  };
}

// Pure so a route importing this only for its loader doesn't pull the
// database into the client bundle (see `~/db`).
export const landing = /* @__PURE__ */ createLanding(db);
