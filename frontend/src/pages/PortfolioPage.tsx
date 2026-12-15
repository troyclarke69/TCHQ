import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { apiGetJson, apiPostJson } from "../api";
import { Input, Textarea } from "../components/FormFields";
import Typewriter from "../components/Typewriter";
import { initialsFrom, placeholderGradient } from "../lib/placeholder";
import type { ContactOut, Project } from "../types";

const EMAIL = "teclarke@rogers.com";
const GITHUB = "https://github.com/troyclarke69";
const LINKEDIN = "https://www.linkedin.com/in/troy-clarke-6752ba9/";
const SOURCE = "https://github.com/troyclarke69/tchq";
const RESUME = "/Troy_Clarke_Resume.pdf";

const EASE = [0.22, 1, 0.36, 1] as const;

const fadeUp = {
  hidden: { opacity: 0, y: 18 },
  show: { opacity: 1, y: 0, transition: { duration: 0.55, ease: EASE } },
};

const stagger = {
  hidden: {},
  show: { transition: { staggerChildren: 0.07, delayChildren: 0.05 } },
};

type TechCount = { tech: string; count: number };

// How many projects use each tech tag, most-used first (ties broken
// alphabetically). Always computed off the full project list, independent
// of whatever tech filter is currently applied to the grid.
function techTally(projects: Project[]): TechCount[] {
  const counts = new Map<string, number>();
  for (const p of projects) {
    for (const t of p.tech) counts.set(t, (counts.get(t) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([tech, count]) => ({ tech, count }))
    .sort((a, b) => b.count - a.count || a.tech.localeCompare(b.tech));
}

const pad2 = (n: number) => String(n).padStart(2, "0");

export default function PortfolioPage() {
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [techFilter, setTechFilter] = useState<string | null>(null);

  const baseUrl = import.meta.env.VITE_API_PROXY_TARGET || "";

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const list = await apiGetJson<Project[]>(`${baseUrl}/api/projects`);
        if (!cancelled) setProjects(list);
      } catch (e) {
        if (!cancelled) setLoadError(e instanceof Error ? e.message : "Error");
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Only featured projects are shown publicly; the API's order is kept.
  // Toggle `featured` in Admin to control what appears here.
  const ordered = useMemo(() => (projects ?? []).filter((p) => p.featured), [projects]);

  const stack = useMemo(() => techTally(ordered), [ordered]);

  const visible = useMemo(
    () => (techFilter ? ordered.filter((p) => p.tech.includes(techFilter)) : ordered),
    [ordered, techFilter],
  );

  // Selecting the same tag again clears the filter. `scroll` is for clicks
  // that come from outside the Work section (the Tech stack list).
  function toggleTech(tech: string | null, opts?: { scroll?: boolean }) {
    setTechFilter((cur) => (tech === null || cur === tech ? null : tech));
    if (opts?.scroll) {
      document.getElementById("work")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  return (
    <div className="relative min-h-dvh overflow-x-clip bg-[var(--bg)] text-[var(--text-primary)]">
      {/* Decorative background layers */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[900px] bg-grid" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[700px] bg-glow" />
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 bg-noise" />

      <Header />

      <main className="relative mx-auto max-w-6xl px-5 sm:px-8">
        <Hero projectCount={projects ? ordered.length : null} techCount={projects ? stack.length : null} />

        <Section id="work" index="01" label="work" title="Selected work"
          aside={
            projects ? (
              <span>
                <span className="text-[var(--text-primary)]">{pad2(visible.length)}</span>
                <span className="text-[var(--text-muted)]"> / {pad2(ordered.length)} projects</span>
              </span>
            ) : null
          }
        >
          {projects && stack.length > 0 ? (
            <FilterBar stack={stack} active={techFilter} onSelect={(t) => toggleTech(t)} />
          ) : null}

          <AnimatePresence mode="wait">
            {loadError ? (
              <motion.div key="error" {...fadeIn}>
                <Callout title="Couldn't load projects" body={loadError} />
              </motion.div>
            ) : !projects ? (
              <motion.div key="skeleton" {...fadeIn}>
                <SkeletonGrid />
              </motion.div>
            ) : visible.length === 0 ? (
              <motion.div key="empty" {...fadeIn}>
                <p className="font-mono text-sm text-[var(--text-muted)]">
                  No projects tagged {techFilter}.
                </p>
              </motion.div>
            ) : (
              <motion.div
                key={`grid-${techFilter ?? "all"}`}
                className="grid gap-5 md:grid-cols-2"
                variants={stagger}
                initial="hidden"
                animate="show"
              >
                {visible.map((p) => (
                  <ProjectCard
                    key={p.id}
                    p={p}
                    n={ordered.indexOf(p) + 1}
                    techFilter={techFilter}
                    onTechClick={(t) => toggleTech(t)}
                  />
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </Section>

        {stack.length > 0 ? (
          <Section id="stack" index="02" label="stack" title="Tech stack"
            aside={<span className="text-[var(--text-muted)]">{stack.length} tools</span>}
          >
            <p className="-mt-4 mb-8 max-w-2xl text-[var(--text-secondary)]">
              Tallied from the tags on every project above. Select a tool to see the work that uses it.
            </p>
            <StackList stack={stack} active={techFilter} onSelect={(t) => toggleTech(t, { scroll: true })} />
          </Section>
        ) : null}

        <Contact />
      </main>

      <Footer />
    </div>
  );
}

const fadeIn = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
  transition: { duration: 0.25, ease: EASE },
};

/* ------------------------------------------------------------------ */
/* Header                                                              */
/* ------------------------------------------------------------------ */

function Header() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={[
        "sticky top-0 z-40 transition-colors duration-300",
        scrolled
          ? "border-b border-[var(--border)] bg-[rgba(7,8,10,0.78)] backdrop-blur-md"
          : "border-b border-transparent",
      ].join(" ")}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
        <a href="#top" className="group flex items-center gap-3" aria-label="Troy Clarke, back to top">
          <span className="grid h-9 w-9 place-items-center rounded-md bg-[var(--accent)] font-mono text-sm font-semibold text-[var(--accent-text)] transition-transform duration-300 group-hover:-rotate-6">
            tc
          </span>
          <span className="leading-tight">
            <span className="block text-[15px] font-semibold tracking-tight">Troy Clarke</span>
            <span className="block font-mono text-[11px] text-[var(--text-muted)]">web · data · cloud</span>
          </span>
        </a>

        <nav className="flex items-center gap-1 font-mono text-[13px] sm:gap-2">
          {[
            ["01", "work", "#work"],
            ["02", "stack", "#stack"],
            ["03", "contact", "#contact"],
          ].map(([n, label, href]) => (
            <a
              key={href}
              href={href}
              className="hidden rounded-md px-2.5 py-1.5 text-[var(--nav-text)] transition-colors hover:text-[var(--nav-hover)] md:inline-block"
            >
              <span className="text-[var(--accent)]">{n}</span> {label}
            </a>
          ))}
          <a
            href={RESUME}
            download
            className="ml-2 inline-flex items-center gap-2 rounded-md border border-[var(--border-strong)] px-3 py-1.5 text-[var(--text-primary)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
          >
            <DownloadIcon />
            résumé
          </a>
        </nav>
      </div>
    </header>
  );
}

/* ------------------------------------------------------------------ */
/* Hero                                                                */
/* ------------------------------------------------------------------ */

function Hero({ projectCount, techCount }: { projectCount: number | null; techCount: number | null }) {
  const [typed, setTyped] = useState(false);

  return (
    <section id="top" className="scroll-mt-24 pb-20 pt-14 md:pb-28 md:pt-24">
      <div className="grid items-center gap-12 lg:grid-cols-12">
        <motion.div
          className="lg:col-span-7"
          initial="hidden"
          animate="show"
          variants={stagger}
        >
          <motion.div variants={fadeUp}>
            <span className="inline-flex items-center gap-2.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 font-mono text-xs text-[var(--text-secondary)]">
              <span className="status-dot relative h-2 w-2 rounded-full bg-[var(--accent)]" />
              available for new projects
            </span>
          </motion.div>

          <motion.h1
            variants={fadeUp}
            className="mt-7 text-balance text-[2.6rem] font-semibold leading-[1.02] tracking-[-0.035em] text-[var(--heading)] sm:text-6xl lg:text-[4.6rem]"
          >
            I build fast, reliable apps — from idea to{" "}
            <span className="relative whitespace-nowrap text-[var(--accent)]">
              production.
              <svg
                aria-hidden="true"
                viewBox="0 0 300 12"
                preserveAspectRatio="none"
                className="absolute -bottom-1 left-0 h-2.5 w-full text-[var(--accent)] opacity-60"
              >
                <path d="M2 9 Q 75 2 150 7 T 298 4" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
              </svg>
            </span>
          </motion.h1>

          <motion.p
            variants={fadeUp}
            className="mt-7 max-w-xl text-pretty text-lg leading-relaxed text-[var(--text-secondary)]"
          >
            Sharp UX, pragmatic architecture, and measurable outcomes. I'm a freelance developer working
            across the web front end, data pipelines and the cloud plumbing that holds them together.
          </motion.p>

          <motion.div variants={fadeUp} className="mt-9 flex flex-wrap items-center gap-3">
            <a
              href="#contact"
              className="group inline-flex items-center gap-2 rounded-md bg-[var(--accent)] px-5 py-3 text-sm font-semibold text-[var(--accent-text)] shadow-[0_0_0_0_var(--accent-glow)] transition hover:shadow-[0_0_32px_-4px_var(--accent-glow)]"
            >
              Start a project
              <ArrowIcon className="transition-transform group-hover:translate-x-0.5" />
            </a>
            <a
              href="#work"
              className="inline-flex items-center gap-2 rounded-md border border-[var(--border-strong)] px-5 py-3 text-sm font-medium text-[var(--text-primary)] transition hover:border-[var(--text-secondary)] hover:bg-[var(--surface)]"
            >
              See the work
            </a>
          </motion.div>
        </motion.div>

        {/* Terminal card */}
        <motion.div
          className="lg:col-span-5"
          initial={{ opacity: 0, y: 24, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.7, delay: 0.25, ease: EASE }}
        >
          <div className="frame-ticks overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] shadow-[0_30px_80px_-30px_rgba(0,0,0,0.9)]">
            <div className="flex items-center gap-2 border-b border-[var(--border)] px-4 py-3">
              <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]/80" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]/80" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]/80" />
              <span className="ml-3 font-mono text-xs text-[var(--text-muted)]">~/tchq — zsh</span>
            </div>
            <div className="space-y-4 p-5 font-mono text-[13px] leading-relaxed sm:p-6">
              <TermLine cmd={<Typewriter text="whoami" speed={70} startDelay={700} showCursor={false} onDone={() => setTyped(true)} />}>
                {typed ? "troy clarke — full-stack developer" : null}
              </TermLine>
              <AnimatePresence>
                {typed ? (
                  <motion.div className="space-y-4" initial="hidden" animate="show" variants={{ hidden: {}, show: { transition: { staggerChildren: 0.35, delayChildren: 0.3 } } }}>
                    <motion.div variants={fadeUp}>
                      <TermLine cmd="cat focus.txt">web apps · data pipelines · cloud infra</TermLine>
                    </motion.div>
                    <motion.div variants={fadeUp}>
                      <TermLine cmd="ls projects/ | wc -l">
                        <span className="text-[var(--accent)]">{projectCount ?? "…"}</span>
                      </TermLine>
                    </motion.div>
                    <motion.div variants={fadeUp}>
                      <TermLine cmd="uptime">replies within 1 business day</TermLine>
                    </motion.div>
                    <motion.div variants={fadeUp} className="text-[var(--text-muted)]">
                      <span className="text-[var(--accent)]">❯</span>
                      <span className="cursor-block" />
                    </motion.div>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Stats strip */}
      <motion.dl
        className="mt-20 grid grid-cols-2 divide-[var(--border)] overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)]/60 md:grid-cols-4 md:divide-x"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.5, ease: EASE }}
      >
        <Stat label="projects shipped" value={projectCount === null ? "—" : pad2(projectCount)} />
        <Stat label="tools in the stack" value={techCount === null ? "—" : pad2(techCount)} />
        <Stat label="disciplines" value="03" hint="web · data · cloud" />
        <Stat label="response time" value="<24h" />
      </motion.dl>
    </section>
  );
}

function TermLine({ cmd, children }: { cmd: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div>
      <div className="text-[var(--text-primary)]">
        <span className="text-[var(--accent)]">❯</span> {cmd}
      </div>
      {children ? <div className="mt-1 text-[var(--text-secondary)]">{children}</div> : null}
    </div>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="border-[var(--border)] p-5 odd:border-r md:odd:border-r-0 [&:nth-child(-n+2)]:border-b md:[&:nth-child(-n+2)]:border-b-0 sm:p-6">
      <dt className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">{label}</dt>
      <dd className="mt-2 text-3xl font-semibold tracking-tight text-[var(--heading)] sm:text-4xl">{value}</dd>
      {hint ? <dd className="mt-1 font-mono text-[11px] text-[var(--text-muted)]">{hint}</dd> : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Sections                                                            */
/* ------------------------------------------------------------------ */

function Section(props: {
  id: string;
  index: string;
  label: string;
  title: string;
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <motion.section
      id={props.id}
      className="scroll-mt-24 border-t border-[var(--border)] py-20 md:py-24"
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.6, ease: EASE }}
    >
      <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="font-mono text-xs text-[var(--text-muted)]">
            <span className="text-[var(--accent)]">{props.index}</span> / {props.label}
          </div>
          <h2 className="mt-3 text-3xl font-semibold tracking-[-0.03em] text-[var(--heading)] sm:text-[2.6rem]">
            {props.title}
          </h2>
        </div>
        {props.aside ? <div className="font-mono text-sm">{props.aside}</div> : null}
      </div>
      {props.children}
    </motion.section>
  );
}

function FilterBar({
  stack,
  active,
  onSelect,
}: {
  stack: TechCount[];
  active: string | null;
  onSelect: (tech: string | null) => void;
}) {
  // Show the most-used tools, plus the active one if it's further down the list.
  const top = stack.slice(0, 10).map((s) => s.tech);
  if (active && !top.includes(active)) top.push(active);

  return (
    <div className="-mt-2 mb-8 flex flex-wrap gap-2 font-mono text-xs" role="toolbar" aria-label="Filter projects by tech">
      <Chip active={active === null} onClick={() => onSelect(null)}>
        all
      </Chip>
      {top.map((t) => (
        <Chip key={t} active={active === t} onClick={() => onSelect(t)}>
          {t}
        </Chip>
      ))}
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={[
        "rounded-md border px-3 py-1.5 transition",
        active
          ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-text)]"
          : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]",
      ].join(" ")}
    >
      {children}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Project card                                                        */
/* ------------------------------------------------------------------ */

function ProjectThumbnail({ p }: { p: Project }) {
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [p.thumbnail]);

  if (p.thumbnail && !broken) {
    return (
      <img
        src={p.thumbnail}
        alt=""
        loading="lazy"
        onError={() => setBroken(true)}
        className="h-full w-full object-cover transition duration-700 ease-out group-hover:scale-[1.04]"
      />
    );
  }
  return (
    <div
      className="flex h-full w-full items-center justify-center font-mono text-3xl font-semibold tracking-widest text-white/80 transition duration-700 group-hover:scale-[1.04]"
      style={{ backgroundImage: placeholderGradient(p.id) }}
      aria-hidden="true"
    >
      {initialsFrom(p.title)}
    </div>
  );
}

function ProjectCard({
  p,
  n,
  techFilter,
  onTechClick,
}: {
  p: Project;
  n: number;
  techFilter: string | null;
  onTechClick: (tech: string) => void;
}) {
  return (
    <motion.article
      variants={fadeUp}
      className="group relative flex flex-col overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)] transition-colors duration-300 hover:border-[var(--border-strong)]"
    >
      <div className="relative aspect-[16/9] overflow-hidden border-b border-[var(--border)]">
        <ProjectThumbnail p={p} />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
        <span className="absolute left-3 top-3 rounded bg-black/60 px-2 py-1 font-mono text-[11px] text-white/90 backdrop-blur">
          {pad2(n)}
        </span>
        <div className="absolute right-3 top-3 flex gap-1.5">
          {p.category ? (
            <span className="rounded bg-black/60 px-2 py-1 font-mono text-[11px] uppercase tracking-wider text-white/90 backdrop-blur">
              {p.category}
            </span>
          ) : null}
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <h3 className="text-xl font-semibold tracking-tight text-[var(--heading)]">{p.title}</h3>
        <p className="mt-2 text-[15px] leading-relaxed text-[var(--text-secondary)]">{p.summary}</p>

        <div className="mt-5 flex flex-wrap gap-1.5">
          {p.tech.slice(0, 6).map((t) => {
            const active = techFilter === t;
            return (
              <button
                key={t}
                type="button"
                onClick={() => onTechClick(t)}
                aria-pressed={active}
                className={[
                  "rounded border px-2 py-0.5 font-mono text-[11px] transition",
                  active
                    ? "border-[var(--accent)] bg-[var(--accent-dim)] text-[var(--accent)]"
                    : "border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--accent)]",
                ].join(" ")}
              >
                {t}
              </button>
            );
          })}
          {p.tech.length > 6 ? (
            <span className="px-1 py-0.5 font-mono text-[11px] text-[var(--text-muted)]">+{p.tech.length - 6}</span>
          ) : null}
        </div>

        {p.href || p.github ? (
          <div className="mt-auto flex gap-2 pt-6 font-mono text-xs">
            {p.href ? (
              <a
                href={p.href}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-md bg-[var(--text-primary)] px-3 py-1.5 font-medium text-[var(--bg)] transition hover:bg-[var(--accent)]"
              >
                live <ExternalIcon />
              </a>
            ) : null}
            {p.github ? (
              <a
                href={p.github}
                target="_blank"
                rel="noreferrer"
                aria-label={`${p.title} source on GitHub`}
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-strong)] px-3 py-1.5 text-[var(--text-primary)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
              >
                <GithubIcon /> code
              </a>
            ) : null}
          </div>
        ) : null}
      </div>
    </motion.article>
  );
}

/* ------------------------------------------------------------------ */
/* Tech stack                                                          */
/* ------------------------------------------------------------------ */

function StackList({
  stack,
  active,
  onSelect,
}: {
  stack: TechCount[];
  active: string | null;
  onSelect: (tech: string) => void;
}) {
  const max = stack[0]?.count ?? 1;
  return (
    <ul className="grid gap-x-8 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
      {stack.map(({ tech, count }) => {
        const on = active === tech;
        return (
          <li key={tech}>
            <button
              type="button"
              onClick={() => onSelect(tech)}
              aria-pressed={on}
              aria-label={`${tech}, used in ${count} project${count === 1 ? "" : "s"}`}
              className={[
                "group grid w-full grid-cols-[1fr_auto] items-center gap-x-4 rounded-md px-3 py-2.5 text-left font-mono text-[13px] transition",
                on ? "bg-[var(--accent-dim)]" : "hover:bg-[var(--surface)]",
              ].join(" ")}
            >
              <span className={on ? "text-[var(--accent)]" : "text-[var(--text-primary)] group-hover:text-[var(--accent)]"}>
                {tech}
              </span>
              <span className="text-[var(--text-muted)]">{pad2(count)}</span>
              <span className="col-span-2 mt-2 block h-[3px] overflow-hidden rounded-full bg-[var(--border)]">
                <span
                  className="block h-full rounded-full bg-[var(--accent)] transition-opacity"
                  style={{ width: `${Math.max(8, (count / max) * 100)}%`, opacity: on ? 1 : 0.55 }}
                />
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/* ------------------------------------------------------------------ */
/* Contact                                                             */
/* ------------------------------------------------------------------ */

function Contact() {
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const baseUrl = import.meta.env.VITE_API_PROXY_TARGET || "";

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    setError(null);
    setSent(false);
    setSending(true);
    try {
      const form = new FormData(formEl);
      await apiPostJson<ContactOut>(`${baseUrl}/api/contact`, {
        name: String(form.get("name") ?? "").trim(),
        email: String(form.get("email") ?? "").trim(),
        message: String(form.get("message") ?? "").trim(),
      });
      formEl.reset();
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send message");
    } finally {
      setSending(false);
    }
  }

  return (
    <Section id="contact" index="03" label="contact" title="Let's build something.">
      <div className="grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <p className="max-w-md text-lg leading-relaxed text-[var(--text-secondary)]">
            Have an idea, a product that needs to ship, or a system that needs untangling? Tell me about it and
            I'll get back to you within one business day.
          </p>

          <dl className="mt-10 divide-y divide-[var(--border)] border-y border-[var(--border)] font-mono text-sm">
            <ContactRow label="email">
              <a href={`mailto:${EMAIL}`} className="text-[var(--text-primary)] underline decoration-[var(--border-strong)] underline-offset-4 transition hover:text-[var(--accent)] hover:decoration-[var(--accent)]">
                {EMAIL}
              </a>
            </ContactRow>
            <ContactRow label="github">
              <a href={GITHUB} target="_blank" rel="noreferrer" className="text-[var(--text-primary)] transition hover:text-[var(--accent)]">
                troyclarke69 ↗
              </a>
            </ContactRow>
            <ContactRow label="linkedin">
              <a href={LINKEDIN} target="_blank" rel="noreferrer" className="text-[var(--text-primary)] transition hover:text-[var(--accent)]">
                troy-clarke ↗
              </a>
            </ContactRow>
            <ContactRow label="résumé">
              <a href={RESUME} download className="text-[var(--text-primary)] transition hover:text-[var(--accent)]">
                download pdf ↓
              </a>
            </ContactRow>
          </dl>
        </div>

        <div className="lg:col-span-7">
          <form
            onSubmit={onSubmit}
            aria-label="Contact form"
            className="frame-ticks overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--surface)]"
          >
            <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-3 font-mono text-xs text-[var(--text-muted)]">
              <span>new_message.sh</span>
              <span className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" /> ready
              </span>
            </div>
            <div className="grid gap-5 p-5 sm:p-6">
              <div className="grid gap-5 sm:grid-cols-2">
                <Input label="name" name="name" placeholder="Jane Doe" autoComplete="name" minLength={2} maxLength={120} required />
                <Input label="email" name="email" type="email" placeholder="jane@company.com" autoComplete="email" required />
              </div>
              <Textarea
                label="message"
                name="message"
                placeholder="What are you building, and where can I help?"
                minLength={10}
                required
              />
              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="submit"
                  disabled={sending}
                  className="group inline-flex items-center gap-2 rounded-md bg-[var(--accent)] px-5 py-3 text-sm font-semibold text-[var(--accent-text)] transition hover:shadow-[0_0_32px_-4px_var(--accent-glow)] disabled:opacity-60"
                >
                  {sending ? "Sending…" : "Send message"}
                  {!sending ? <ArrowIcon className="transition-transform group-hover:translate-x-0.5" /> : null}
                </button>
                <AnimatePresence>
                  {sent ? (
                    <motion.span
                      initial={{ opacity: 0, x: -6 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0 }}
                      className="font-mono text-xs text-[var(--accent)]"
                      role="status"
                    >
                      ✓ sent. talk soon.
                    </motion.span>
                  ) : null}
                </AnimatePresence>
                {error ? (
                  <span className="font-mono text-xs text-[var(--danger-text)]" role="alert">
                    ✗ {error}
                  </span>
                ) : null}
              </div>
            </div>
          </form>
        </div>
      </div>
    </Section>
  );
}

function ContactRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3.5">
      <dt className="text-[var(--text-muted)]">{label}</dt>
      <dd className="truncate">{children}</dd>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Bits                                                                */
/* ------------------------------------------------------------------ */

function SkeletonGrid() {
  return (
    <div className="grid gap-5 md:grid-cols-2">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)]">
          <div className="aspect-[16/9] animate-pulse bg-[var(--surface-strong)]" />
          <div className="space-y-3 p-6">
            <div className="h-4 w-1/2 animate-pulse rounded bg-[var(--surface-strong)]" />
            <div className="h-3 w-5/6 animate-pulse rounded bg-[var(--surface-strong)]" />
            <div className="h-3 w-2/3 animate-pulse rounded bg-[var(--surface-strong)]" />
          </div>
        </div>
      ))}
    </div>
  );
}

function Callout({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-5 font-mono text-sm">
      <div className="text-[var(--danger-text)]">✗ {title}</div>
      <div className="mt-1 text-[var(--danger-text)] opacity-80">{body}</div>
    </div>
  );
}

function Footer() {
  return (
    <footer className="relative border-t border-[var(--border)]">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-5 py-10 font-mono text-xs text-[var(--text-muted)] sm:px-8 md:flex-row md:items-center md:justify-between">
        <div>
          © {new Date().getFullYear()} Troy Clarke. Grab the{" "}
          <a href={SOURCE} target="_blank" rel="noreferrer" className="text-[var(--text-secondary)] underline decoration-[var(--border-strong)] underline-offset-4 transition hover:text-[var(--accent)]">
            source code
          </a>{" "}
          but don't sell my data.
        </div>
        <div className="flex gap-5">
          <a href={GITHUB} target="_blank" rel="noreferrer" className="transition hover:text-[var(--accent)]">github</a>
          <a href={LINKEDIN} target="_blank" rel="noreferrer" className="transition hover:text-[var(--accent)]">linkedin</a>
          <Link to="/admin" className="transition hover:text-[var(--accent)]">admin</Link>
        </div>
      </div>
    </footer>
  );
}

function ArrowIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={["h-4 w-4", className ?? ""].join(" ")}>
      <path d="M3 8h10M9 4l4 4-4 4" />
    </svg>
  );
}

function ExternalIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-3 w-3">
      <path d="M6 3h7v7M13 3 4 12" />
    </svg>
  );
}

function GithubIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className="h-3.5 w-3.5">
      <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.09 3.29 9.4 7.86 10.93.58.11.79-.25.79-.56 0-.27-.01-1.17-.02-2.12-3.2.7-3.88-1.36-3.88-1.36-.52-1.33-1.28-1.69-1.28-1.69-1.04-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.23-1.28-5.23-5.68 0-1.26.45-2.28 1.19-3.08-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11 11 0 0 1 5.8 0c2.2-1.49 3.17-1.18 3.17-1.18.64 1.59.24 2.76.12 3.05.74.8 1.18 1.82 1.18 3.08 0 4.41-2.69 5.38-5.25 5.67.42.36.78 1.06.78 2.15 0 1.55-.01 2.8-.01 3.18 0 .31.21.68.8.56A10.51 10.51 0 0 0 23.5 12c0-6.35-5.15-11.5-11.5-11.5Z" />
    </svg>
  );
}

function DownloadIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5">
      <path d="M12 3v12" />
      <path d="M7 10l5 5 5-5" />
      <path d="M4 19h16" />
    </svg>
  );
}
