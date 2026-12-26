import { AlertCircle, LoaderCircle } from "lucide-react";
import { type ButtonHTMLAttributes, Component, type ReactNode, type Ref } from "react";
import { cx } from "../lib/format.ts";
import { htmlLang } from "../lib/script.ts";

const BUTTON = {
  primary: "bg-terracotta text-white hover:bg-terracotta-dark",
  secondary: "border border-edge bg-paper text-ink hover:border-ink/40",
  saffron: "bg-saffron text-ink hover:bg-[#f0b452]",
  onDark: "border border-white/60 text-white hover:bg-white/10",
  danger: "bg-critical text-white hover:bg-[#7f1713]",
  quiet: "text-terracotta underline-offset-4 hover:underline",
} as const;
export const buttonClass = (kind: keyof typeof BUTTON = "primary", large = false) =>
  cx("inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-colors disabled:opacity-55", kind === "quiet" ? "min-h-11 py-1" : large ? "px-7 py-3.5 text-lg" : "px-5 py-2.5", BUTTON[kind]);

export function Button({ kind = "primary", large = false, busy = false, className, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { ref?: Ref<HTMLButtonElement>; kind?: keyof typeof BUTTON; large?: boolean; busy?: boolean }) {
  return (
    <button type="button" {...rest} disabled={rest.disabled || busy} aria-busy={busy || undefined} className={cx(buttonClass(kind, large), className)}>
      {busy && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

export const Card = ({ className, children }: { className?: string; children: ReactNode }) =>
  <section className={cx("rounded-2xl border border-line bg-paper p-5 sm:p-6", className)}>{children}</section>;

export function PageTitle({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="mb-7">
      <h1 className="text-4xl sm:text-5xl">{title}</h1>
      {children && <p className="mt-2 max-w-[60ch] text-lg text-soft">{children}</p>}
    </header>
  );
}

export function Notice({ children, tone = "error", action }: { children: ReactNode; tone?: "error" | "note"; action?: ReactNode }) {
  return (
    <div role={tone === "error" ? "alert" : "status"} className={cx("flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl px-4 py-3", tone === "error" ? "bg-critical-wash text-critical" : "bg-saffron-wash text-ink")}>
      <AlertCircle className="size-5 shrink-0" aria-hidden />
      <p className="min-w-0 flex-1">{children}</p>
      {action}
    </div>
  );
}

/** Keeps a failed page from blanking the whole app. A new resetKey, such as the next page's path, clears the error. */
export class ErrorBoundary extends Component<{ children: ReactNode; resetKey?: string }, { failed: boolean; key: string | undefined }> {
  override state = { failed: false, key: this.props.resetKey };
  static getDerivedStateFromError() { return { failed: true }; }
  static getDerivedStateFromProps(props: { resetKey?: string }, state: { key: string | undefined }) {
    return props.resetKey === state.key ? null : { failed: false, key: props.resetKey };
  }
  override render() {
    if (!this.state.failed) return this.props.children;
    return <Notice action={<Button kind="secondary" onClick={() => location.reload()}>Reload</Button>}>This page hit a problem. Your data is safe.</Notice>;
  }
}

/** Loading and error states for a page that depends on one query. `fallback` can put something around them. */
export function Loaded<T>({ query, fallback = (state) => state, children }: { query: { data: T | undefined; error: Error | null; refetch: () => unknown }; fallback?: (state: ReactNode) => ReactNode; children: (data: T) => ReactNode }) {
  if (query.data !== undefined) return children(query.data);
  if (query.error) return fallback(<Notice action={<Button kind="secondary" onClick={() => query.refetch()}>Try again</Button>}>{query.error.message}</Notice>);
  return fallback(<p role="status" className="flex items-center justify-center gap-2 py-16 text-soft"><LoaderCircle className="size-5 animate-spin" aria-hidden /> Loading</p>);
}

export const Label = ({ label, hint, children, className }: { label: string; hint?: string; children: ReactNode; className?: string }) => (
  <label className={cx("block", className)}>
    <span className="mb-1 block font-semibold">{label}</span>
    {children}
    {hint && <span className="mt-1 block text-sm text-soft">{hint}</span>}
  </label>
);

/** Text in an Indian script, tagged so browsers and screen readers handle it properly. */
export const Native = ({ lang, className, children }: { lang: string; className?: string; children: ReactNode }) =>
  <span lang={htmlLang(lang)} dir="auto" className={cx("native", className)}>{children}</span>;
