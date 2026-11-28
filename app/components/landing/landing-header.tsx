import { Link } from "react-router";
import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { Button } from "~/components/ui/button";
import { CadenceMark } from "./cadence-mark";

const NAV_LINK =
  "text-sm font-medium text-muted-foreground transition-colors hover:text-foreground";

function ThemeToggle() {
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    setIsDark(document.documentElement.classList.contains("dark"));
  }, []);

  function toggleDarkMode() {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("cadence-theme", next ? "dark" : "light");
    } catch {}
  }

  return (
    <button
      type="button"
      onClick={toggleDarkMode}
      className="rounded-md p-2 text-muted-foreground transition-colors hover:text-foreground"
      title={isDark ? "Switch to light mode" : "Switch to dark mode"}
    >
      {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
    </button>
  );
}

function AccountLinks({ signedIn }: { signedIn: boolean }) {
  if (signedIn) {
    return (
      <Button asChild size="sm">
        <Link to="/dashboard">Dashboard</Link>
      </Button>
    );
  }
  return (
    <>
      <Link to="/login" className={NAV_LINK}>
        Log In
      </Link>
      <Button asChild size="sm">
        <Link to="/signup">Sign Up</Link>
      </Button>
    </>
  );
}

export function LandingHeader({ signedIn }: { signedIn: boolean }) {
  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <Link
          to="/"
          className="flex items-center gap-2 text-lg font-semibold tracking-tight"
        >
          <CadenceMark />
          Cadence
        </Link>
        <nav className="flex items-center gap-2 sm:gap-6">
          {/* The hero's own button covers Courses on narrow screens. */}
          <Link to="/courses" className={`hidden sm:inline ${NAV_LINK}`}>
            Courses
          </Link>
          <ThemeToggle />
          <AccountLinks signedIn={signedIn} />
        </nav>
      </div>
    </header>
  );
}
