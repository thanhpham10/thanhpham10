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

function formatUptime(createdAtIso) {
  const start = new Date(createdAtIso);
  const now = new Date();
  let years = now.getUTCFullYear() - start.getUTCFullYear();
  let months = now.getUTCMonth() - start.getUTCMonth();
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  const mm = String(start.getUTCMonth() + 1).padStart(2, "0");
  const yyyy = start.getUTCFullYear();
  const parts = [];
  if (years > 0) parts.push(`${years} năm`);
  if (months > 0) parts.push(`${months} tháng`);
  return `${parts.join(" ") || "mới tạo"} (từ ${mm}/${yyyy})`;
}

function formatTimestampVN(date = new Date()) {
  const vn = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  const pad = (n) => String(n).padStart(2, "0");
  return `${vn.getUTCFullYear()}-${pad(vn.getUTCMonth() + 1)}-${pad(vn.getUTCDate())} ${pad(vn.getUTCHours())}:${pad(vn.getUTCMinutes())} +07`;
}

const C = {
  reset: "\u001b[0m",
  boldGreen: "\u001b[1;32m",
  green: "\u001b[32m",
  dim: "\u001b[90m",
};

function makeBar(ratio, width = 20) {
  const filled = Math.round(ratio * width);
  const done = `${C.boldGreen}${"█".repeat(filled)}${C.reset}`;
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
        login
        createdAt
        followers { totalCount }
        repositories(first: 100, ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC) {
          totalCount
          nodes {
            name
            stargazerCount
            languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
              edges {
                size
                node { name }
              }
            }
          }
        }
        allPublicRepos: repositories(ownerAffiliations: OWNER, privacy: PUBLIC) {
          totalCount
        }
        contributionsCollection {
          totalCommitContributions
          contributionCalendar {
            totalContributions
          }
        }
      }
    }`,
    { login: USERNAME }
  );

  const u = data.user;
  const langBytes = new Map();
  let totalStars = 0;

  for (const repo of u.repositories.nodes) {
    totalStars += repo.stargazerCount;
    for (const edge of repo.languages.edges) {
      const name = edge.node.name;
      langBytes.set(name, (langBytes.get(name) || 0) + edge.size);
    }
  }

  const totalBytes = [...langBytes.values()].reduce((a, b) => a + b, 0) || 1;
  const sortedLangs = [...langBytes.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  const top3 = sortedLangs.slice(0, 3).map(([name]) => name).join(" · ") || "—";
  const uptime = formatUptime(u.createdAt);
  const contribs = u.contributionsCollection.contributionCalendar.totalContributions;
  const commits = u.contributionsCollection.totalCommitContributions;
  const publicRepos = u.allPublicRepos.totalCount;
  const followers = u.followers.totalCount;

  const prompt = `${C.boldGreen}tp@github${C.reset}:${C.green}~${C.reset}$`;

  const fetchBlock = [
    "```ansi",
    `${prompt} whoami`,
    `${C.boldGreen}${USERNAME}${C.reset}`,
    "",
    `${prompt} fastfetch --minimal`,
    `${C.boldGreen}  _____ ____ ${C.reset}     ${C.boldGreen}tp${C.reset}@${C.green}github${C.reset}`,
    `${C.boldGreen} |_   _|  _ \\${C.reset}     ${C.dim}───────────────────────────────${C.reset}`,
    `${C.boldGreen}   | | | |_) |${C.reset}    ${C.green}vai trò   ${C.dim}:${C.reset} Full-stack & AI Builder`,
    `${C.boldGreen}   | | |  __/ ${C.reset}    ${C.green}ngôn ngữ  ${C.dim}:${C.reset} ${top3}`,
    `${C.boldGreen}   |_| |_|    ${C.reset}    ${C.green}uptime    ${C.dim}:${C.reset} ${uptime}`,
    `                  ${C.green}đóng góp  ${C.dim}:${C.reset} ${C.boldGreen}${contribs}${C.reset} trong năm qua`,
    `                  ${C.green}kho mã    ${C.dim}:${C.reset} ${C.boldGreen}${publicRepos}${C.reset} công khai`,
    `                  ${C.green}trạng thái${C.dim}:${C.reset} ${C.boldGreen}●${C.reset} đang code & thử nghiệm`,
    "",
    `${prompt} ls -la ~`,
    `${C.dim}-rw-r--r--  tp${C.reset}  ${C.green}about.txt${C.reset}`,
    `${C.dim}-rw-r--r--  tp${C.reset}  ${C.green}stats.log${C.reset}`,
    "```",
  ].join("\n");

  const langLines = sortedLangs.map(([name, bytes]) => {
    const ratio = bytes / totalBytes;
    const pct = (ratio * 100).toFixed(1).padStart(5, " ");
    return `  ${name.padEnd(13, " ")} ${makeBar(ratio)} ${C.green}${pct}%${C.reset}`;
  });

  const statsBlock = [
    "```ansi",
    `${C.dim}# cập nhật: ${formatTimestampVN()}${C.reset}`,
    "",
    `${C.boldGreen}tổng quan${C.reset}`,
    `  ${C.dim}kho mã công khai  :${C.reset} ${C.boldGreen}${publicRepos}${C.reset}`,
    `  ${C.dim}đóng góp (1 năm)  :${C.reset} ${C.boldGreen}${contribs}${C.reset}`,
    `  ${C.dim}commit (1 năm)    :${C.reset} ${C.boldGreen}${commits}${C.reset}`,
    `  ${C.dim}lượt sao          :${C.reset} ${totalStars}`,
    `  ${C.dim}người theo dõi    :${C.reset} ${followers}`,
    "",
    `${C.boldGreen}ngôn ngữ chính${C.reset}`,
    ...langLines,
    "```",
  ].join("\n");

  const readmePath = path.resolve(process.cwd(), "README.md");
  let readme = fs.readFileSync(readmePath, "utf8");
  readme = replaceBlock(readme, "FETCH", fetchBlock);
  readme = replaceBlock(readme, "STATS", statsBlock);
  fs.writeFileSync(readmePath, readme, "utf8");
  console.log("README.md updated successfully.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
