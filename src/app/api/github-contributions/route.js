// /src/app/api/github-contributions/route.js
import { NextResponse } from "next/server";

export const runtime = "nodejs";

const USERNAME = "Modred14";

// Primary: GitHub GraphQL (only if GITHUB_TOKEN is set; includes private
// contributions if the user enabled that on their profile).
async function fromGraphQL(token) {
  const query = `query($login: String!) {
    user(login: $login) {
      contributionsCollection {
        contributionCalendar {
          totalContributions
          weeks { contributionDays { date contributionCount contributionLevel } }
        }
      }
    }
  }`;
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "User-Agent": "modred-contributions",
    },
    body: JSON.stringify({ query, variables: { login: USERNAME } }),
    next: { revalidate: 3600 },
  });
  if (!res.ok) throw new Error("graphql failed");
  const json = await res.json();
  const cal = json?.data?.user?.contributionsCollection?.contributionCalendar;
  if (!cal) throw new Error("no calendar");
  const levels = {
    NONE: 0,
    FIRST_QUARTILE: 1,
    SECOND_QUARTILE: 2,
    THIRD_QUARTILE: 3,
    FOURTH_QUARTILE: 4,
  };
  const days = cal.weeks.flatMap((w) =>
    w.contributionDays.map((d) => ({
      date: d.date,
      count: d.contributionCount,
      level: levels[d.contributionLevel] ?? 0,
    })),
  );
  return { total: cal.totalContributions, days };
}

// Fallback: public, token-free contributions API.
async function fromPublicApi() {
  const res = await fetch(
    `https://github-contributions-api.jogruber.de/v4/${USERNAME}?y=last`,
    { next: { revalidate: 3600 } },
  );
  if (!res.ok) throw new Error("public api failed");
  const json = await res.json();
  const days = (json.contributions || []).map((d) => ({
    date: d.date,
    count: d.count,
    level: d.level,
  }));
  const total =
    json?.total?.lastYear ?? days.reduce((sum, d) => sum + d.count, 0);
  return { total, days };
}

export async function GET() {
  try {
    let data;
    if (process.env.GITHUB_TOKEN) {
      try {
        data = await fromGraphQL(process.env.GITHUB_TOKEN);
      } catch {
        data = await fromPublicApi();
      }
    } else {
      data = await fromPublicApi();
    }
    return NextResponse.json(data, {
      status: 200,
      headers: {
        "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
      },
    });
  } catch {
    return NextResponse.json({ total: 0, days: [] }, { status: 200 });
  }
}