import { Link } from "react-router";
import { ArrowRight } from "lucide-react";
import { Button } from "~/components/ui/button";
import { CadenceMark } from "./cadence-mark";

export function ClosingCallToAction({ signedIn }: { signedIn: boolean }) {
  return (
    <section className="mx-auto max-w-6xl px-6 pb-24">
      <div className="relative overflow-hidden rounded-3xl bg-foreground px-8 py-16 text-background sm:px-14">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-24 -bottom-32 size-96 rounded-full bg-[radial-gradient(circle,var(--chart-2),transparent_65%)] opacity-40 blur-2xl"
        />
        <div className="relative max-w-xl">
          <h2 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
            Your next lesson is ten minutes away.
          </h2>
          <p className="mt-4 text-background/70">
            Pick a course, start the first lesson, and come back to it whenever
            you like.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg" variant="secondary" className="h-12 px-6">
              <Link to="/courses">
                Browse courses
                <ArrowRight className="ml-1 size-4" />
              </Link>
            </Button>
            {!signedIn && (
              <Button
                asChild
                size="lg"
                variant="ghost"
                className="h-12 px-6 text-background hover:bg-background/10 hover:text-background"
              >
                <Link to="/signup">Sign up free</Link>
              </Button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function footerLinks(signedIn: boolean) {
  return [
    { heading: "Learn", items: [{ to: "/courses", label: "All courses" }] },
    {
      heading: "Account",
      items: signedIn
        ? [{ to: "/dashboard", label: "Dashboard" }]
        : [
            { to: "/login", label: "Log in" },
            { to: "/signup", label: "Sign up" },
          ],
    },
  ];
}

export function LandingFooter({ signedIn }: { signedIn: boolean }) {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto flex max-w-6xl flex-col gap-10 px-6 py-14 sm:flex-row sm:justify-between">
        <div className="max-w-xs">
          <Link
            to="/"
            className="flex items-center gap-2 font-semibold tracking-tight"
          >
            <CadenceMark className="size-6" />
            Cadence
          </Link>
          <p className="mt-3 text-sm text-muted-foreground">
            Structured, self-paced courses for developers.
          </p>
        </div>
        <div className="flex gap-16">
          {footerLinks(signedIn).map((group) => (
            <div key={group.heading}>
              <p className="text-sm font-medium">{group.heading}</p>
              <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
                {group.items.map((item) => (
                  <li key={item.to}>
                    <Link
                      to={item.to}
                      className="transition-colors hover:text-foreground"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </footer>
  );
}
