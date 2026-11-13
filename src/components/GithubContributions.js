// /src/components/GithubContributions.jsx
"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Github, ArrowUpRight } from "lucide-react";

const USERNAME = "Modred14";
const PROFILE_URL = `https://github.com/${USERNAME}`;

const LEVEL_CLASSES = [
  "bg-white/[0.06]",
  "bg-blue-900/70",
  "bg-blue-700/80",
  "bg-blue-500",
  "bg-blue-300",
];

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

// Cell size we try to keep readable; the grid itself stretches (1fr columns)
// so it always fills the container exactly, with no horizontal scrolling.
const MIN_CELL = 11;
const GAP = 3;
const MAX_WEEKS = 53;
const MIN_WEEKS = 13;

function parseDate(s) {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function formatDate(s) {
  return parseDate(s).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

// Group a flat day list into Sunday-first weeks (padding the first week).
function toWeeks(days) {
  if (!days.length) return [];
  const weeks = [];
  let week = new Array(parseDate(days[0].date).getDay()).fill(null);
  for (const day of days) {
    week.push(day);
    if (week.length === 7) {
      weeks.push(week);
      week = [];
    }
  }
  if (week.length) {
    while (week.length < 7) week.push(null);
    weeks.push(week);
  }
  return weeks;
}

function computeStats(days) {
  let longest = 0;
  let run = 0;
  let best = null;
  for (const d of days) {
    if (d.count > 0) {
      run += 1;
      longest = Math.max(longest, run);
    } else {
      run = 0;
    }
    if (!best || d.count > best.count) best = d;
  }
  // Current streak: walk back from today; today being empty doesn't break it yet.
  let current = 0;
  for (let i = days.length - 1; i >= 0; i--) {
    if (days[i].count > 0) current += 1;
    else if (i === days.length - 1) continue;
    else break;
  }
  return { longest, current, best };
}

export default function GithubContributions() {
  const [data, setData] = useState(null); // null = loading
  const [error, setError] = useState(false);
  const [active, setActive] = useState(null);
  const [fit, setFit] = useState(MAX_WEEKS);
  const boxRef = useRef(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/github-contributions")
      .then((r) => r.json())
      .then((json) => {
        if (!alive) return;
        if (!json?.days?.length) setError(true);
        else setData(json);
      })
      .catch(() => alive && setError(true));
    return () => {
      alive = false;
    };
  }, []);

  // Decide how many weeks fit at a readable cell size for the current width.
  // Phones show the most recent ~3-6 months, desktops the full year.
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth;
      const weeks = Math.floor((w + GAP) / (MIN_CELL + GAP));
      setFit(Math.max(MIN_WEEKS, Math.min(MAX_WEEKS, weeks)));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [data]);

  const allWeeks = useMemo(() => (data ? toWeeks(data.days) : []), [data]);
  const weeks = useMemo(() => allWeeks.slice(-fit), [allWeeks, fit]);

  const visibleDays = useMemo(
    () => weeks.flat().filter(Boolean),
    [weeks],
  );
  const visibleTotal = useMemo(
    () => visibleDays.reduce((s, d) => s + d.count, 0),
    [visibleDays],
  );
  const stats = useMemo(
    () => (data ? computeStats(data.days) : null),
    [data],
  );

  // Month labels: put a label over the first week where a new month begins.
  const monthLabels = useMemo(() => {
    const labels = new Array(weeks.length).fill("");
    let lastMonth = -1;
    weeks.forEach((week, i) => {
      const first = week.find(Boolean);
      if (!first) return;
      const m = parseDate(first.date).getMonth();
      if (m !== lastMonth) {
        // avoid a cramped label at the very edge when the next one is adjacent
        labels[i] = MONTHS[m];
        lastMonth = m;
      }
    });
    // Drop a label if the following one is within 3 columns (would overlap).
    for (let i = 0; i < labels.length; i++) {
      if (!labels[i]) continue;
      for (let j = i + 1; j < Math.min(i + 3, labels.length); j++) {
        if (labels[j]) {
          labels[i] = "";
          break;
        }
      }
    }
    return labels;
  }, [weeks]);

  const isFullYear = fit >= MAX_WEEKS;
  const gridStyle = {
    gridTemplateColumns: `repeat(${weeks.length}, minmax(0, 1fr))`,
    gap: `${GAP}px`,
  };

  return (
    <div className="rounded-2xl border border-white/8 bg-white/[0.03] p-4 sm:p-6 w-full min-w-0">
      {/* Header row */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-2.5 min-w-0">
          <Github size={16} className="text-neutral-400 shrink-0" />
          <p className="text-sm text-gray-300 font-semibold truncate">
            {data ? (
              <>
                <span className="text-white tabular-nums">
                  {visibleTotal.toLocaleString()}
                </span>{" "}
                contributions{" "}
                <span className="text-gray-500 font-normal">
                  {isFullYear ? "in the last year" : `in the last ${weeks.length} weeks`}
                </span>
              </>
            ) : error ? (
              "GitHub activity"
            ) : (
              <span className="inline-block h-4 w-48 max-w-full rounded bg-white/5 animate-pulse align-middle" />
            )}
          </p>
        </div>
        <a
          href={PROFILE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-neutral-400/80 hover:text-blue-300 transition-colors duration-300 group"
        >
          @{USERNAME}
          <ArrowUpRight
            size={12}
            className="transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
          />
        </a>
      </div>

      {/* Graph — always fits the container width; no sideways scroll */}
      <div ref={boxRef} className="w-full min-w-0">
        {error ? (
          <div className="py-8 text-center text-sm text-gray-500">
            Couldn&apos;t load the contribution graph right now.{" "}
            <a
              href={PROFILE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-neutral-300 underline underline-offset-4 hover:text-blue-300"
            >
              View it on GitHub
            </a>
            .
          </div>
        ) : !data ? (
          <div
            className="grid animate-pulse"
            style={{
              gridTemplateColumns: "repeat(26, minmax(0, 1fr))",
              gap: `${GAP}px`,
            }}
          >
            {Array.from({ length: 26 * 7 }).map((_, i) => (
              <div
                key={i}
                className="aspect-square rounded-[3px] bg-white/[0.05]"
                style={{ gridColumn: (i % 26) + 1 }}
              />
            ))}
          </div>
        ) : (
          <div role="img" aria-label={`GitHub contribution graph for ${USERNAME}`}>
            {/* Month labels */}
            <div className="grid mb-1.5" style={gridStyle}>
              {monthLabels.map((label, i) => (
                <div key={i} className="relative h-3">
                  {label && (
                    <span className="absolute left-0 top-0 text-[10px] leading-3 text-gray-500 whitespace-nowrap">
                      {label}
                    </span>
                  )}
                </div>
              ))}
            </div>

            {/* Cells: one column per week */}
            <div className="grid" style={gridStyle}>
              {weeks.map((week, wi) => (
                <div key={wi} className="grid" style={{ gap: `${GAP}px` }}>
                  {week.map((day, di) =>
                    day ? (
                      <button
                        key={di}
                        type="button"
                        onMouseEnter={() => setActive(day)}
                        onFocus={() => setActive(day)}
                        onClick={() => setActive(day)}
                        aria-label={`${day.count} contributions on ${formatDate(day.date)}`}
                        className={`aspect-square w-full rounded-[3px] outline-none p-0 border-0
                          ${LEVEL_CLASSES[day.level] ?? LEVEL_CLASSES[0]}
                          hover:ring-1 hover:ring-white/60 focus-visible:ring-1 focus-visible:ring-white/60
                          ${active?.date === day.date ? "ring-1 ring-white/70" : ""}
                          transition-shadow duration-150`}
                      />
                    ) : (
                      <div key={di} className="aspect-square w-full" />
                    ),
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Footer: tap/hover readout + legend + stats */}
      {data && (
        <div className="mt-4 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <p className="text-[11px] text-gray-500 min-h-[16px] tabular-nums">
              {active ? (
                <>
                  <span className="text-gray-300 font-semibold">
                    {active.count} contribution{active.count === 1 ? "" : "s"}
                  </span>{" "}
                  on {formatDate(active.date)}
                </>
              ) : (
                "Tap or hover a square for details"
              )}
            </p>
            <div className="flex items-center gap-1.5 text-[10px] text-gray-500">
              <span>Less</span>
              {LEVEL_CLASSES.map((c, i) => (
                <span key={i} className={`w-2.5 h-2.5 rounded-[3px] ${c}`} />
              ))}
              <span>More</span>
            </div>
          </div>

          {stats && (
            <>
              <div className="h-px bg-gradient-to-r from-neutral-400/15 via-neutral-400/5 to-transparent" />
              <div className="grid grid-cols-3 gap-2 sm:gap-4">
                {[
                  { label: "Current streak", value: `${stats.current}d` },
                  { label: "Longest streak", value: `${stats.longest}d` },
                  {
                    label: "Best day",
                    value: stats.best ? stats.best.count : 0,
                  },
                ].map((s) => (
                  <div key={s.label} className="min-w-0">
                    <p className="text-lg sm:text-xl font-black text-white tabular-nums leading-tight">
                      {s.value}
                    </p>
                    <p className="text-[10px] sm:text-[11px] font-semibold tracking-wider uppercase text-gray-600 truncate">
                      {s.label}
                    </p>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}