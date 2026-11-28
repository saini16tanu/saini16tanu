// assets/music-commits.svg — the contribution calendar played as a piano roll.
// Each day with contributions is a note (bigger/brighter = more commits), a glowing
// playhead sweeps left → right and lights the notes up, an equalizer bounces below.
// Theme matches assets/banner.svg (near-black + lavender/pink). No dependencies.
//
// GitHub Actions: GITHUB_TOKEN=... USERNAME=saini16tanu node scripts/music-commits.mjs
// Local preview:  node scripts/music-commits.mjs --demo
import { mkdirSync, writeFileSync } from "node:fs";

const DEMO = process.argv.includes("--demo");
const USER = process.env.USERNAME || "saini16tanu";
const OUT = "assets/music-commits.svg";
const C = {
  bg: "#0B0D12", bg2: "#151226", edge: "#1E2230", text: "#E6E8EE", muted: "#7A8194",
  mauve: "#CBA6F7", pink: "#F5C2E7", lav: "#B4BEFE", teal: "#94E2D5",
  levels: ["#2A2440", "#5B4A8A", "#8A6FCF", "#B294F0", "#E3CCFF"],
};
const SANS = "Inter,'Segoe UI','Helvetica Neue',Helvetica,Arial,sans-serif";
const MONO = "'JetBrains Mono','SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace";
const f = (n) => Number(n.toFixed(3));

async function calendar() {
  if (DEMO) {
    let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const weeks = [];
    for (let w = 0; w < 53; w++) {
      const days = [];
      for (let d = 0; d < 7; d++) {
        const count = r() < (w > 40 ? 0.45 : 0.08) ? 1 + Math.floor(r() * 9) : 0;
        days.push({ weekday: d, count, level: count ? Math.min(4, 1 + Math.floor(count / 3)) : 0 });
      }
      weeks.push(days);
    }
    return { weeks, total: weeks.flat().reduce((a, d) => a + d.count, 0) };
  }
  const query = `query($login:String!){user(login:$login){contributionsCollection{contributionCalendar{
    totalContributions weeks{contributionDays{weekday contributionCount contributionLevel}}}}}}`;
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `bearer ${process.env.GITHUB_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables: { login: USER } }),
  });
  const json = await res.json();
  if (!json.data?.user) throw new Error("GraphQL error: " + JSON.stringify(json.errors || json));
  const cal = json.data.user.contributionsCollection.contributionCalendar;
  const L = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };
  return {
    total: cal.totalContributions,
    weeks: cal.weeks.map((w) => w.contributionDays.map((d) => ({
      weekday: d.weekday, count: d.contributionCount, level: L[d.contributionLevel] ?? 0,
    }))),
  };
}

function render({ weeks, total }) {
  const nW = weeks.length, P = 15, rowH = 15;
  const keyW = 34, padL = 30 + keyW + 10, padR = 34, top = 64;
  const gridW = nW * P, W = padL + gridW + padR;
  const gridH = 7 * rowH, eqTop = top + gridH + 26, eqH = 26, H = eqTop + eqH + 22;
  const DUR = 9; // seconds per sweep
  const sweepEnd = 0.86; // fraction of the loop the playhead takes to cross
  const k = (t) => f(Math.min(1, Math.max(0, t)));
  const rowY = (d) => top + d * rowH;

  // faint 5-line staff behind the roll
  let staff = "";
  for (let i = 0; i < 5; i++) {
    const y = f(top + 6 + (i * (gridH - 12)) / 4);
    staff += `<line x1="${padL - 6}" y1="${y}" x2="${W - padR + 6}" y2="${y}" stroke="${C.lav}" stroke-opacity="0.09" stroke-width="1"/>`;
  }
  // bar lines every 4 weeks
  let bars = "";
  for (let w = 0; w <= nW; w += 4) {
    const x = padL + w * P - 2;
    bars += `<line x1="${x}" y1="${top}" x2="${x}" y2="${top + gridH}" stroke="${C.edge}" stroke-opacity="0.7"/>`;
  }

  // piano keys on the left (one per weekday row)
  let keys = "";
  for (let d = 0; d < 7; d++) {
    const black = [1, 3, 5].includes(d);
    keys += `<rect x="30" y="${rowY(d) + 1}" width="${keyW}" height="${rowH - 2}" rx="3" fill="${black ? "#231E3A" : "#3A3456"}" stroke="${C.edge}"/>`;
  }

  // notes
  const max = Math.max(1, ...weeks.flat().map((d) => d.count));
  let ghosts = "", notes = "";
  weeks.forEach((days, w) => {
    const x = padL + w * P;
    const t = sweepEnd * ((x + 6 - padL) / gridW); // when playhead reaches this column
    days.forEach((d) => {
      const y = rowY(d.weekday);
      if (!d.count) {
        ghosts += `<rect x="${x + 4}" y="${y + rowH / 2 - 1}" width="4" height="2" rx="1"/>`;
        return;
      }
      const s = Math.sqrt(d.count / max);
      const len = f(8 + s * 10), hgt = f(6 + s * 4);
      const ny = f(y + (rowH - hgt) / 2);
      const base = f(0.5 + d.level * 0.11);
      const fill = C.levels[Math.max(1, d.level)];
      const a = k(t - 0.004), b = k(t + 0.01), c = k(t + 0.09);
      notes += `<g><rect x="${x}" y="${ny}" width="${len}" height="${hgt}" rx="${f(hgt / 2)}" fill="${fill}" opacity="${base}">` +
        `<animate attributeName="opacity" values="${base};${base};1;${base};${base}" keyTimes="0;${a};${b};${c};1" dur="${DUR}s" repeatCount="indefinite"/></rect>` +
        `<rect x="${f(x - 2)}" y="${f(ny - 2)}" width="${f(len + 4)}" height="${f(hgt + 4)}" rx="${f(hgt / 2 + 2)}" fill="${C.pink}" opacity="0" filter="url(#glow)">` +
        `<animate attributeName="opacity" values="0;0;0.9;0;0" keyTimes="0;${a};${b};${c};1" dur="${DUR}s" repeatCount="indefinite"/></rect></g>`;
    });
  });

  // playhead: sweeps across, then fades and restarts
  const x0 = padL - 4, x1 = padL + gridW + 4;
  const playhead = `<g>
    <animateTransform attributeName="transform" type="translate" values="${x0} 0;${x1} 0;${x1} 0" keyTimes="0;${sweepEnd};1" dur="${DUR}s" repeatCount="indefinite"/>
    <animate attributeName="opacity" values="0;1;1;0;0" keyTimes="0;0.03;${f(sweepEnd - 0.02)};${sweepEnd};1" dur="${DUR}s" repeatCount="indefinite"/>
    <rect x="-14" y="${top - 8}" width="28" height="${gridH + 16}" fill="url(#beam)"/>
    <line x1="0" y1="${top - 8}" x2="0" y2="${top + gridH + 8}" stroke="${C.pink}" stroke-width="2" filter="url(#glow)"/>
    <line x1="0" y1="${top - 8}" x2="0" y2="${top + gridH + 8}" stroke="#FFFFFF" stroke-opacity="0.85" stroke-width="1"/>
    <path d="M -5 ${top - 14} L 5 ${top - 14} L 0 ${top - 7} Z" fill="${C.pink}"/>
  </g>`;

  // equalizer: activity per week drives the bar height, each bounces gently
  const perWeek = weeks.map((ds) => ds.reduce((a, d) => a + d.count, 0));
  const wMax = Math.max(1, ...perWeek);
  let eq = "";
  weeks.forEach((_, w) => {
    const x = padL + w * P + 2;
    const act = perWeek[w] / wMax;
    const hi = f(9 + act * (eqH - 9)), lo = f(3 + ((w * 7) % 4)), mid = f((hi + lo) / 2);
    const dur = f(0.9 + ((w * 37) % 11) / 10);
    const op = f(0.35 + act * 0.55);
    eq += `<rect x="${x}" y="${eqTop + eqH - hi}" width="8" height="${hi}" rx="2" fill="url(#eqg)" opacity="${op}">` +
      `<animate attributeName="height" values="${lo};${hi};${mid};${hi};${lo}" dur="${dur}s" repeatCount="indefinite"/>` +
      `<animate attributeName="y" values="${f(eqTop + eqH - lo)};${f(eqTop + eqH - hi)};${f(eqTop + eqH - mid)};${f(eqTop + eqH - hi)};${f(eqTop + eqH - lo)}" dur="${dur}s" repeatCount="indefinite"/></rect>`;
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${total} contributions in the last year, played as a piano roll">
<defs>
  <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="${C.bg}"/><stop offset="0.6" stop-color="${C.bg2}"/><stop offset="1" stop-color="${C.bg}"/>
  </linearGradient>
  <linearGradient id="beam" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="${C.mauve}" stop-opacity="0"/><stop offset="0.5" stop-color="${C.mauve}" stop-opacity="0.22"/><stop offset="1" stop-color="${C.mauve}" stop-opacity="0"/>
  </linearGradient>
  <linearGradient id="eqg" x1="0" y1="1" x2="0" y2="0">
    <stop offset="0" stop-color="${C.mauve}"/><stop offset="1" stop-color="${C.pink}"/>
  </linearGradient>
  <filter id="glow" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="2.5"/></filter>
  <filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="50"/></filter>
  <clipPath id="frame"><rect width="${W}" height="${H}" rx="16"/></clipPath>
</defs>
<g clip-path="url(#frame)">
  <rect width="${W}" height="${H}" fill="url(#bg)"/>
  <circle cx="${f(W * 0.25)}" cy="40" r="120" fill="${C.mauve}" opacity="0.10" filter="url(#soft)"/>
  <circle cx="${f(W * 0.8)}" cy="${H - 20}" r="120" fill="${C.pink}" opacity="0.07" filter="url(#soft)"/>
</g>
<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="16" fill="none" stroke="${C.edge}"/>

<text x="30" y="36" font-family="${MONO}" font-size="13" fill="${C.muted}"><tspan fill="${C.mauve}">♪</tspan> now playing: <tspan fill="${C.text}">last_12_months.mid</tspan></text>
<text x="${W - padR}" y="36" text-anchor="end" font-family="${SANS}" font-size="14" font-weight="600" fill="${C.pink}">♪ ${total} contributions this year</text>

${staff}
${bars}
${keys}
<g fill="${C.lav}" opacity="0.10">${ghosts}</g>
${notes}
${playhead}
<line x1="${padL - 6}" y1="${eqTop + eqH + 0.5}" x2="${W - padR + 6}" y2="${eqTop + eqH + 0.5}" stroke="${C.edge}"/>
${eq}
</svg>
`;
}

const data = await calendar();
mkdirSync("assets", { recursive: true });
const svg = render(data);
writeFileSync(OUT, svg);
console.log(`wrote ${OUT} (${svg.length} bytes, ${data.total} contributions)`);
