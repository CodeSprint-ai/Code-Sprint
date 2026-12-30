import assert from "node:assert/strict";

const base = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
const canonicalBase = "https://code-sprint.com";
const get = (path) =>
  fetch(base + path, { redirect: "manual", headers: { "User-Agent": "Twitterbot" } });
const tags = (html, name) => [...html.matchAll(new RegExp("<" + name + "\\b[^>]*>", "gi"))].map(([tag]) =>
  Object.fromEntries([...tag.matchAll(/([\w:-]+)="([^"]*)"/g)].map(([, k, v]) => [k, v])),
);
const meta = (html, name) => tags(html, "meta").find((t) => t.name === name || t.property === name)?.content;
const checks = [];
async function check(name, fn) {
  await fn();
  checks.push(name);
  console.log("PASS", name);
}

let sitemapPaths;
await check("robots and sitemap return canonical, public URLs", async () => {
  const robots = await get("/robots.txt");
  assert.equal(robots.status, 200);
  const rules = await robots.text();
  assert.match(rules, /Sitemap: https:\/\/code-sprint\.com\/sitemap\.xml/);
  assert.ok(!rules.includes("Disallow: /sprints"));
  const sitemap = await get("/sitemap.xml");
  assert.equal(sitemap.status, 200);
  sitemapPaths = [...(await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => {
    assert.equal(new URL(url).origin, canonicalBase);
    return new URL(url).pathname;
  });
  assert.equal(new Set(sitemapPaths).size, sitemapPaths.length);
  assert.ok(sitemapPaths.includes("/sprints"));
  assert.ok(!sitemapPaths.includes("/auth/login"));
  assert.ok(!sitemapPaths.includes("/leaderboard"));
});

const titles = new Set();
const descriptions = new Set();
for (const route of sitemapPaths) {
  await check("public metadata " + route, async () => {
    const response = await get(route);
    assert.equal(response.status, 200, route + " may not redirect");
    assert.ok(!response.headers.get("X-Robots-Tag")?.includes("noindex"));
    const html = await response.text();
    const canonical = tags(html, "link").filter((t) => t.rel === "canonical");
    assert.equal(canonical.length, 1);
    assert.equal(new URL(canonical[0].href).href, canonicalBase + route);
    const title = html.match(/<title>([^<]+)<\/title>/)?.[1];
    const description = meta(html, "description");
    assert.ok(title && description);
    assert.ok(!titles.has(title), title);
    assert.ok(!descriptions.has(description), description);
    titles.add(title);
    descriptions.add(description);
    assert.equal(new URL(meta(html, "og:url")).href, canonicalBase + route);
    assert.equal(meta(html, "og:title"), title);
    assert.equal(meta(html, "og:description"), description);
    assert.equal(meta(html, "twitter:title"), title);
    assert.equal(meta(html, "twitter:description"), description);
    assert.ok(!meta(html, "robots")?.includes("noindex"));
    assert.ok(!meta(html, "googlebot")?.includes("noindex"));
  });
}

await check("homepage award and structured data", async () => {
  const html = await (await get("/")).text();
  const jsonLd = JSON.parse(html.match(/<script[^>]*type="application\/ld\+json"[^>]*>(.*?)<\/script>/s)[1]);
  assert.ok(jsonLd["@graph"].some((item) => item["@type"] === "WebSite" && item.name === "CodeSprint"));
  assert.ok(jsonLd["@graph"].some((item) => item["@type"] === "WebApplication" && item.award.includes("First place")));
  assert.match(html, /First place at National Idea Bank IV/);
  assert.match(html, /<h1[^>]*>/);
  assert.match(html, /<main[^>]*>/);
  const about = await (await get("/about")).text();
  assert.match(about, /<h1[^>]*>/);
  assert.match(about, /https:\/\/lnkd\.in\/p\/dXCJhhTp/);
});

await check("official social profiles in public links and structured data", async () => {
  const expected = {
    YouTube: "https://www.youtube.com/@CodeSprint_ai",
    Instagram: "https://www.instagram.com/code_sprintai/",
    LinkedIn: "https://www.linkedin.com/company/codesprint-ai/",
    Facebook: "https://www.facebook.com/profile.php?id=61598186433394",
    GitHub: "https://github.com/CodeSprint-ai",
  };
  const home = await (await get("/")).text();
  const contact = await (await get("/contact")).text();
  const schema = JSON.parse(home.match(/<script[^>]*type="application\/ld\+json"[^>]*>(.*?)<\/script>/s)[1]);
  const app = schema["@graph"].find((item) => item["@type"] === "WebApplication");
  assert.deepEqual(new Set(app.sameAs), new Set(Object.values(expected)));
  for (const [label, href] of Object.entries(expected)) {
    for (const html of [home, contact]) {
      const link = tags(html, "a").find((tag) => tag.href === href &&
        tag["aria-label"] === `CodeSprint on ${label} (opens in a new tab)`);
      assert.ok(link, label + " accessible footer link missing");
      assert.equal(link.target, "_blank");
      assert.ok(link.rel?.includes("noopener") && link.rel?.includes("noreferrer"));
    }
    assert.ok(tags(contact, "a").some((tag) => tag.href === href && !tag["aria-label"]),
      label + " contact link missing");
  }
});

await check("share image is a 1200 × 630 PNG", async () => {
  const response = await get("/og-image.png");
  assert.equal(response.status, 200);
  const bytes = Buffer.from(await response.arrayBuffer());
  assert.equal(bytes.readUInt32BE(16), 1200);
  assert.equal(bytes.readUInt32BE(20), 630);
});

for (const route of ["/auth/login", "/auth/signup", "/auth/forgot-password", "/leaderboard"]) {
  await check("unindexed " + route, async () => {
    const response = await get(route);
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.match(meta(html, "robots"), /noindex/);
    assert.match(meta(html, "googlebot"), /noindex/);
    assert.ok(!tags(html, "link").some((t) => t.rel === "canonical"));
  });
}
for (const route of ["/sprint", "/contest", "/dashboard", "/problems", "/profile/sample"]) {
  await check("protected redirect " + route, async () => {
    const response = await get(route);
    assert.ok([307, 308].includes(response.status));
    const location = new URL(response.headers.get("Location"), base);
    assert.equal(location.pathname, "/auth/login");
    assert.equal(location.searchParams.get("redirect"), route);
  });
}
for (const [route, destination] of Object.entries({
  "/problem-bank": "/platform/problem-bank",
  "/ai-tutor": "/platform/ai-tutor",
  "/ai-analysis": "/platform/ai-tutor",
  "/events": "/calendar",
  "/workspace": "/platform/coding-workspace",
  "/learning-roadmap": "/platform/learning-roadmap",
})) {
  await check("permanent alias " + route, async () => {
    const response = await get(route);
    assert.equal(response.status, 308);
    assert.equal(new URL(response.headers.get("Location"), base).pathname, destination);
  });
}
await check("unknown feature returns 404", async () => {
  const response = await get("/platform/not-a-feature");
  assert.equal(response.status, 404);
});
console.log(checks.length + " SEO smoke checks passed.");
