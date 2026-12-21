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

const C = {
  reset: "\u001b[0m",
  green: "\u001b[1;32m",
  cyan: "\u001b[1;36m",
  magenta: "\u001b[1;35m",
  yellow: "\u001b[1;33m",
  blue: "\u001b[1;34m",
  dim: "\u001b[90m",
};

const LANG_COLORS = {
  TypeScript: C.cyan,
  JavaScript: C.yellow,
  Python: C.green,
  TeX: C.magenta,
  HTML: C.blue,
  CSS: C.magenta,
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

const PROJECT_NOTES = {
  gt1: "Cẩm nang Giải Tích 1 · LaTeX & học liệu tương tác",
  backendstudy: "StudyPartner · tìm bạn học real-time (chat, video, Docker)",
  "ytb-downloader-vibe": "YouTube MP3 Downloader · app desktop tải đa luồng",
  "ytb-downloader": "Web YouTube Downloader · Next.js & vibe coding",
  encode_decode_app: "Công cụ mã hóa / giải mã viết bằng Python",
};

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

function makeBar(ratio, color, width = 20) {
  const filled = Math.max(1, Math.round(ratio * width));
  const done = `${color}${"█".repeat(filled)}${C.reset}`;
  const rest = `${C.dim}${"░".repeat(width - filled)}${C.reset}`;
  return `${C.dim}[${C.reset}${done}${rest}${C.dim}]${C.reset}`;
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

async function main() {
  const data = await graphql(
    `query($login: String!) {
      user(login: $login) {
        repositories(first: 100, ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC, orderBy: { field: PUSHED_AT, direction: DESC }) {
          nodes {
            name
            description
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
  const palette = [C.cyan, C.green, C.magenta, C.yellow, C.blue];
  const sortedLangs = [...langBytes.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);

  const iconSlugs = [
    ...new Set([
      ...sortedLangs.map(([name]) => SKILL_ICON_MAP[name]).filter(Boolean),
      "ts",
      "js",
      "py",
      "c",
      "cpp",
      "cs",
      "java",
      "go",
      "rust",
      "php",
      "ruby",
      "swift",
      "kotlin",
      "html",
      "css",
      "latex",
      "linux",
      "bash",
      "kali",
      "powershell",
    ]),
  ];
  const iconQuery = iconSlugs.join("%2C");

  const langLines = sortedLangs.slice(0, 5).map(([name, bytes], idx) => {
    const ratio = bytes / totalBytes;
    const color = LANG_COLORS[name] || palette[idx % palette.length];
    const pct = (ratio * 100).toFixed(1).padStart(5, " ");
    return `  ${color}${name.padEnd(13, " ")}${C.reset} ${makeBar(ratio, color)} ${color}${pct}%${C.reset}`;
  });

  const featuredRepos = repos.slice(0, 5);
  const projectLines = featuredRepos.map((repo, idx) => {
    const lang = repo.primaryLanguage?.name || "Code";
    const color = LANG_COLORS[lang] || palette[idx % palette.length];
    const note = PROJECT_NOTES[repo.name] || repo.description || "Dự án cá nhân";
    return `  ${C.green}▸${C.reset} ${color}${repo.name.padEnd(20, " ")}${C.reset} ${C.dim}[${lang.padEnd(10, " ")}]${C.reset} ${note}`;
  });

  const prompt = `${C.green}tp${C.dim}@${C.cyan}github${C.reset}:${C.magenta}~${C.reset}$`;

  const mainBlock = [
    `<img src="./assets/hero-deck.svg" width="100%" alt="Pham Van Thanh Cyber-Deck" />`,
    "",
    "```ansi",
    `${C.magenta}▸ ngôn ngữ${C.reset}`,
    ...langLines,
    "```",
    "",
    "<picture>",
    `  <source media="(prefers-color-scheme: dark)" srcset="https://skillicons.dev/icons?i=${iconQuery}&perline=10&theme=dark" />`,
    `  <source media="(prefers-color-scheme: light)" srcset="https://skillicons.dev/icons?i=${iconQuery}&perline=10&theme=light" />`,
    `  <img src="https://skillicons.dev/icons?i=${iconQuery}&perline=10&theme=dark" alt="Ngôn ngữ lập trình & hệ thống" />`,
    "</picture>",
    "",
    `<img src="./assets/arcade-v2.svg" width="100%" alt="Neon Arcade Arena" />`,
    "",
    "```ansi",
    `${C.cyan}▸ dự án${C.reset}`,
    ...projectLines,
    "```",
    "",
    featuredRepos.map((r) => `[${r.name}](${r.url})`).join(" · "),
    "",
    "<picture>",
    `  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/${USERNAME}/${USERNAME}/output/github-snake-dark.svg" />`,
    `  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/${USERNAME}/${USERNAME}/output/github-snake.svg" />`,
    `  <img src="https://raw.githubusercontent.com/${USERNAME}/${USERNAME}/output/github-snake-dark.svg" width="100%" alt="Neon Contribution Snake" />`,
    "</picture>",
  ].join("\n");

  const readmePath = path.resolve(process.cwd(), "README.md");
  let readme = fs.readFileSync(readmePath, "utf8");
  readme = replaceBlock(readme, "PROFILE", mainBlock);
  fs.writeFileSync(readmePath, readme, "utf8");
  console.log("README.md updated successfully.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
