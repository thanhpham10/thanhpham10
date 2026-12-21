import fs from "node:fs";
import path from "node:path";

const USERNAME = process.env.GITHUB_USER || "thanhpham10";
const TOKEN = process.env.GITHUB_TOKEN;

if (!TOKEN) {
  console.error("Missing GITHUB_TOKEN environment variable.");
  process.exit(1);
}

const headers = {
  Authorization: `Bearer ${TOKEN}`,
  "User-Agent": "tp-profile-updater",
  Accept: "application/vnd.github+json",
};

const LANG_HEX = {
  TypeScript: "#00e5ff",
  JavaScript: "#f2cc60",
  Python: "#00ff88",
  TeX: "#ff2e97",
  HTML: "#79c0ff",
  CSS: "#d2a8ff",
};

const SKILL_ICON_MAP = {
  TypeScript: "ts",
  JavaScript: "js",
  TeX: "latex",
  HTML: "html",
  Python: "py",
  CSS: "css",
  Dockerfile: "docker",
};

function escXml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

async function graphql(query, variables = {}) {
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables }),
  });
  if (!res.ok) throw new Error(`GraphQL HTTP ${res.status}: ${await res.text()}`);
  const json = await res.json();
  if (json.errors) throw new Error(`GraphQL errors: ${JSON.stringify(json.errors)}`);
  return json.data;
}

function replaceBlock(content, marker, replacement) {
  const startTag = `<!-- ${marker}:START -->`;
  const endTag = `<!-- ${marker}:END -->`;
  const startIdx = content.indexOf(startTag);
  const endIdx = content.indexOf(endTag);
  if (startIdx === -1 || endIdx === -1) {
    throw new Error(`Missing marker ${marker} in README.md`);
  }
  return (
    content.slice(0, startIdx + startTag.length) +
    "\n" +
    replacement +
    "\n" +
    content.slice(endIdx)
  );
}

function buildDashboardSvg(sortedLangs, totalBytes, featuredRepos) {
  const palette = ["#00e5ff", "#f2cc60", "#ff2e97", "#79c0ff", "#00ff88"];

  const langRows = sortedLangs
    .slice(0, 5)
    .map(([name, bytes], i) => {
      const ratio = bytes / totalBytes;
      const pct = (ratio * 100).toFixed(1) + "%";
      const color = LANG_HEX[name] || palette[i % palette.length];
      const barW = Math.max(12, Math.round(ratio * 240));
      const y = 78 + i * 38;
      return `
    <g transform="translate(26, ${y})">
      <circle cx="5" cy="-4" r="3.5" fill="${color}" filter="url(#dglow)"/>
      <text class="mono" x="16" y="0" font-size="13" font-weight="700" fill="#e6edf3">${escXml(name)}</text>
      <text class="mono" x="372" y="0" text-anchor="end" font-size="12.5" font-weight="700" fill="${color}">${pct}</text>
      <rect x="16" y="8" width="356" height="7" rx="3.5" fill="#161b22"/>
      <rect x="16" y="8" width="${Math.round((barW / 240) * 356)}" height="7" rx="3.5" fill="${color}" filter="url(#dglow)"/>
    </g>`;
    })
    .join("");

  const projRows = featuredRepos
    .slice(0, 5)
    .map((repo, i) => {
      const lang = repo.primaryLanguage?.name || "Code";
      const color = LANG_HEX[lang] || palette[i % palette.length];
      const y = 66 + i * 38;
      return `
    <g transform="translate(466, ${y})">
      <rect x="0" y="0" width="408" height="30" rx="6" fill="#0d131f" stroke="${color}" stroke-opacity="0.32" stroke-width="1"/>
      <circle class="led" cx="15" cy="15" r="3.2" fill="${color}" filter="url(#dglow)" style="animation-delay:${(i * 0.35).toFixed(2)}s"/>
      <text class="mono" x="28" y="19.5" font-size="13" font-weight="700" fill="#e6edf3">${escXml(repo.name)}</text>
      <rect x="306" y="6" width="92" height="18" rx="4" fill="${color}" fill-opacity="0.14" stroke="${color}" stroke-opacity="0.45" stroke-width="0.8"/>
      <text class="mono" x="352" y="18.5" text-anchor="middle" font-size="10.5" font-weight="700" fill="${color}">${escXml(lang)}</text>
    </g>`;
    })
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 278" width="900" height="278" role="img" aria-label="Neon Languages and Projects Dashboard">
  <defs>
    <linearGradient id="dbg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#080c14"/>
      <stop offset="50%" stop-color="#0d1117"/>
      <stop offset="100%" stop-color="#081216"/>
    </linearGradient>
    <filter id="dglow" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="2.2" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
    <pattern id="dgrid" width="24" height="24" patternUnits="userSpaceOnUse">
      <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#00e5ff" stroke-opacity="0.045" stroke-width="1"/>
    </pattern>
  </defs>
  <style>
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
    .led { animation: lp 2.2s ease-in-out infinite; }
    @keyframes lp { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }
  </style>

  <rect x="0.5" y="0.5" width="899" height="277" rx="12" fill="url(#dbg)" stroke="#30363d" stroke-width="1"/>
  <rect x="1" y="1" width="898" height="276" rx="12" fill="url(#dgrid)"/>

  <!-- Center Divider -->
  <line x1="444" y1="22" x2="444" y2="256" stroke="#30363d" stroke-dasharray="4 4" stroke-width="1"/>

  <!-- Column Headers -->
  <g class="mono" font-size="12" font-weight="800" letter-spacing="1.8">
    <text x="26" y="38" fill="#ff2e97" filter="url(#dglow)">▸ NGÔN NGỮ</text>
    <text x="466" y="38" fill="#00e5ff" filter="url(#dglow)">▸ DỰ ÁN</text>
  </g>
  <line x1="26" y1="48" x2="420" y2="48" stroke="#ff2e97" stroke-opacity="0.3" stroke-width="1"/>
  <line x1="466" y1="48" x2="874" y2="48" stroke="#00e5ff" stroke-opacity="0.3" stroke-width="1"/>

  ${langRows}
  ${projRows}
</svg>
`;
}

async function main() {
  const data = await graphql(
    `query($login: String!) {
      user(login: $login) {
        repositories(first: 100, ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC, orderBy: { field: PUSHED_AT, direction: DESC }) {
          nodes {
            name
            url
            primaryLanguage { name }
            languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
              edges {
                size
                node { name }
              }
            }
          }
        }
      }
    }`,
    { login: USERNAME }
  );

  const repos = data.user.repositories.nodes.filter(
    (r) => r.name !== USERNAME && r.languages.edges.length > 0
  );

  const langBytes = new Map();
  for (const repo of repos) {
    for (const edge of repo.languages.edges) {
      const name = edge.node.name;
      langBytes.set(name, (langBytes.get(name) || 0) + edge.size);
    }
  }

  const totalBytes = [...langBytes.values()].reduce((a, b) => a + b, 0) || 1;
  const sortedLangs = [...langBytes.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);

  const iconSlugs = [
    ...new Set([
      ...sortedLangs.map(([name]) => SKILL_ICON_MAP[name]).filter(Boolean),
      "ts", "js", "py", "c", "cpp", "cs", "java", "go", "rust", "php",
      "ruby", "swift", "kotlin", "html", "css", "latex",
      "linux", "bash", "kali", "powershell",
    ]),
  ];
  const iconQuery = iconSlugs.join("%2C");
  const featuredRepos = repos.slice(0, 5);

  const dashboardSvg = buildDashboardSvg(sortedLangs, totalBytes, featuredRepos);
  fs.writeFileSync(path.resolve(process.cwd(), "assets/dashboard.svg"), dashboardSvg, "utf8");

  const mainBlock = [
    `<div align="center">`,
    "",
    `<img src="./assets/hero-v3.svg" width="100%" alt="Pham Van Thanh Cyber-Deck" />`,
    "",
    `<img src="./assets/dashboard.svg" width="100%" alt="Ngôn ngữ & Dự án" />`,
    "",
    featuredRepos.map((r) => `[${r.name}](${r.url})`).join(" · "),
    "",
    "<picture>",
    `  <source media="(prefers-color-scheme: dark)" srcset="https://skillicons.dev/icons?i=${iconQuery}&perline=10&theme=dark" />`,
    `  <source media="(prefers-color-scheme: light)" srcset="https://skillicons.dev/icons?i=${iconQuery}&perline=10&theme=light" />`,
    `  <img src="https://skillicons.dev/icons?i=${iconQuery}&perline=10&theme=dark" alt="Ngôn ngữ lập trình & hệ thống" />`,
    "</picture>",
    "",
    `<img src="./assets/arcade-v2.svg" width="100%" alt="Neon Arcade Arena" />`,
    "",
    "<picture>",
    `  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/${USERNAME}/${USERNAME}/output/github-snake-dark.svg" />`,
    `  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/${USERNAME}/${USERNAME}/output/github-snake.svg" />`,
    `  <img src="https://raw.githubusercontent.com/${USERNAME}/${USERNAME}/output/github-snake-dark.svg" width="100%" alt="Neon Contribution Snake" />`,
    "</picture>",
    "",
    `</div>`,
  ].join("\n");

  const readmePath = path.resolve(process.cwd(), "README.md");
  let readme = fs.readFileSync(readmePath, "utf8");
  readme = replaceBlock(readme, "PROFILE", mainBlock);
  fs.writeFileSync(readmePath, readme, "utf8");
  console.log("README.md and assets/dashboard.svg updated successfully.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
