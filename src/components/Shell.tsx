import { Link, useLocation } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { useRenter } from "./RenterProvider";
import { useStore } from "@/lib/store";
import { Button, Field, Input, Select, Textarea } from "./ui";
import { cn } from "@/lib/utils";
import { ProfileMenu } from './ProfileMenu';

const tabs = [
  {to: "/", label: "Discover", icon: "M3 11l9-7 9 7v9H14v-6h-4v6H3z"},
  {to: "/saved", label: "Saved", icon: "M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8z"},
  {to: "/compare", label: "Compare", icon: "M4 6h7M4 12h7M4 18h7M17 4v16M14 8l3-3 3 3"},
  {to: "/profile", label: "Profile", icon: "M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0"},
] as const;

function Icon({ d }: { d: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5 shrink-0"
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const { state, toasts, dismissToast } = useStore();
  const renter = useRenter();
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const { pathname } = useLocation();
  if (pathname === '/ai-search') return <>{children}</>;

  return (
    <div className="app-shell phone-surface min-h-screen pb-20">
      <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 lg:mx-auto lg:max-w-[1440px] lg:px-10">
          <div className="flex min-w-0 items-center gap-3">
            <Link to="/" className="flex min-w-0 items-center gap-2">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground">
                <svg
                  viewBox="0 0 24 24"
                  className="h-4 w-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                >
                  <circle cx="11" cy="11" r="6" />
                  <path d="M20 20l-4.5-4.5" strokeLinecap="round" />
                </svg>
              </span>
              <span className="min-w-0">
                <span className="block truncate text-[15px] leading-tight font-semibold">
                  Lease Lens
                </span>
                <span className="hidden text-xs text-muted-foreground">
                  See beyond the listing.
                </span>
              </span>
            </Link>
            <nav aria-label="Main navigation" className="hidden xl:flex xl:items-center xl:gap-1">
              {tabs.filter(t => t.to !== '/profile').map((t) => (
                <Link
                  key={t.to}
                  to={t.to}
                  activeOptions={{ exact: t.to === "/" }}
                  className="inline-flex min-h-10 items-center justify-center rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary/60 data-[status=active]:bg-secondary data-[status=active]:text-secondary-foreground"
                >
                  {t.label}
                  {t.to === "/compare" && state.compare.length > 0 ? (
                    <span className="ml-1.5 rounded-full bg-primary px-1.5 text-xs text-primary-foreground tnum">
                      {state.compare.length}
                    </span>
                  ) : null}
                </Link>
              ))}
              <ProfileMenu/>
              <details className="relative"><summary className={cn("flex min-h-10 cursor-pointer items-center justify-center rounded-lg px-3 py-2 text-sm font-medium", ["/my-space","/community","/verification","/problem"].includes(pathname) ? "bg-secondary text-secondary-foreground" : "text-muted-foreground hover:bg-secondary/60")}>More</summary><div className="absolute right-0 top-full z-40 grid w-48 gap-1 rounded-lg border border-border bg-card p-2 shadow-[var(--shadow-float)]"><Link to="/my-space" className="px-3 py-2 text-sm">My Space</Link><Link to="/community" className="px-3 py-2 text-sm">Community</Link><Link to="/verification" className="px-3 py-2 text-sm">Verification</Link><Link to="/problem" className="px-3 py-2 text-sm">The Problem</Link></div></details>
              <Link to="/leasing-insights" className="inline-flex min-h-10 items-center justify-center rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground data-[status=active]:bg-secondary data-[status=active]:text-secondary-foreground">Leasing Insights</Link>
            </nav>
          </div>
          <div className="flex items-center gap-2">
            <details className="relative xl:hidden"><summary className={cn("flex min-h-10 cursor-pointer items-center rounded-lg px-2 text-xs font-medium", ["/my-space","/community","/verification","/problem"].includes(pathname) ? "bg-secondary text-secondary-foreground" : "text-muted-foreground")}>More</summary><div className="absolute right-0 top-full z-40 grid w-48 gap-1 rounded-lg border border-border bg-card p-2 shadow-[var(--shadow-float)]"><Link to="/my-space" className="px-3 py-2 text-sm">My Space</Link><Link to="/community" className="px-3 py-2 text-sm">Community</Link><Link to="/verification" className="px-3 py-2 text-sm">Verification</Link><Link to="/problem" className="px-3 py-2 text-sm">The Problem</Link></div></details>
            <Link to="/leasing-insights" className="rounded-lg px-2 py-2 text-xs font-medium text-muted-foreground data-[status=active]:bg-secondary data-[status=active]:text-secondary-foreground xl:hidden">Leasing Insights</Link>
            <span className="hidden sm:inline-flex rounded-full border border-border bg-card px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
              {pathname === '/real-listings' ? 'User-supplied data' : pathname === '/gmail-extension' ? 'Gmail Companion' : 'Demo data'}
            </span>
            {renter.user ? <Link to="/profile" className="hidden">Account</Link> : <Link to="/auth" search={{mode:"login"}} className="hidden">Log In</Link>}
            <Button size="sm" className="hidden" variant="outline" onClick={() => setFeedbackOpen(true)}>
              Feedback
            </Button>
          </div>
        </div>
      </header>

      <main className="px-4 py-5">{children}</main>

      <nav className="bottom-nav xl:hidden fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-border bg-card">
        {tabs.filter(t => t.to !== '/profile').map((t) => (
          <Link
            key={t.to}
            to={t.to}
            activeOptions={{ exact: t.to === "/" }}
            className="flex min-h-14 flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-medium text-muted-foreground data-[status=active]:bg-secondary data-[status=active]:text-secondary-foreground rounded-lg"
          >
            <Icon d={t.icon} />
            {t.label}
          </Link>
        ))}
        <ProfileMenu mobile/>
      </nav>

      <div className="pointer-events-none fixed inset-x-0 bottom-20 z-40 flex flex-col items-center gap-2 px-4 md:bottom-6">
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className="pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 text-sm shadow-[var(--shadow-float)]"
          >
            <span className="min-w-0 flex-1">{t.message}</span>
            {t.undo ? (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  t.undo?.();
                  dismissToast(t.id);
                }}
              >
                Undo
              </Button>
            ) : null}
            <button
              onClick={() => dismissToast(t.id)}
              aria-label="Dismiss"
              className="text-muted-foreground"
            >
              ✕
            </button>
          </div>
        ))}
      </div>

      {feedbackOpen ? <FeedbackDialog onClose={() => setFeedbackOpen(false)} /> : null}
    </div>
  );
}

function FeedbackDialog({ onClose }: { onClose: () => void }) {
  const { addFeedback } = useStore();
  const [kind, setKind] = useState("Suggestion");
  const [description, setDescription] = useState("");
  const [reference, setReference] = useState("");

  return (
    <Dialog title="Send feedback" onClose={onClose}>
      <div className="space-y-3">
        <Field label="Type">
          <Select value={kind} onChange={(e) => setKind(e.target.value)}>
            <option>Suggestion</option>
            <option>Bug</option>
            <option>Incorrect information</option>
            <option>Other</option>
          </Select>
        </Field>
        <Field label="Description">
          <Textarea value={description} onChange={(e) => setDescription(e.target.value)} />
        </Field>
        <Field label="Page or unit reference" hint="Optional">
          <Input value={reference} onChange={(e) => setReference(e.target.value)} />
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={!description.trim()}
            onClick={() => {
              addFeedback({ kind, description, reference });
              onClose();
            }}
          >
            Save feedback
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

export function Dialog({
  title,
  onClose,
  children,
  wide,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-foreground/30 p-0 sm:items-center sm:p-6">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn(
          "max-h-[90vh] w-full overflow-y-auto rounded-t-2xl border border-border bg-card p-5 shadow-[var(--shadow-float)] sm:rounded-2xl",
          wide ? "max-w-4xl" : "max-w-2xl",
        )}
      >
        <div className="mb-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
          <h2 className="truncate text-lg font-semibold">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="text-muted-foreground">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
