import assert from "node:assert/strict";

const base = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
const guide = "/guides/dsa-practice-for-beginners";
async function page(path, agent = "OAI-SearchBot") {
  const response = await fetch(base + path, { headers: { "User-Agent": agent } });
  assert.equal(response.status, 200, path);
  const html = await response.text();
  // Strip scripts, styles and tags so that hydration payloads cannot pass tests.
  const visible = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ");
  return { html, visible };
}

const checks = [
  ["/", ["What is CodeSprint?", "How can I practise DSA online as a beginner?", "Is CodeSprint free to use?", "Does CodeSprint support Python, Java and C++?"]],
  ["/platform/problem-bank", ["Can I browse DSA practice questions without an account?", "How should I choose DSA problems as a beginner?"]],
  ["/platform/coding-workspace", ["How can I run and test DSA code online?", "Can I try the coding workspace without signing in?"]],
  ["/platform/ai-tutor", ["How does an AI tutor help with a coding problem without giving away the solution?", "How can I understand why my coding submission failed?"]],
  ["/platform/learning-roadmap", ["How does a personalized DSA learning roadmap work?", "Should I follow a DSA roadmap in order or revisit weak topics?"]],
];
for (const [path, phrases] of checks) {
  const { html, visible } = await page(path);
  for (const phrase of phrases) assert.ok(visible.includes(phrase), path + " is missing: " + phrase);
  assert.equal((html.match(/<dl(?:\s|>)/g) ?? []).length, 1);
  assert.ok(html.includes('href="' + guide + '"'), path + " does not link to the guide");
  console.log("PASS SSR Q&A and guide discovery", path);
}
const { html, visible } = await page(guide, "Googlebot");
assert.match(visible, /How to practice DSA for beginners/);
assert.match(visible, /Worked example: find a repeated value in an array/);
assert.match(visible, /O\(n²\)/);
assert.match(visible, /expected running time is O\(n\)/);
assert.equal((html.match(/<details(?:\s|>)/g) ?? []).length, 3);
assert.equal((html.match(/<h1(?:\s|>)/g) ?? []).length, 1);
for (const path of ["problem-bank", "coding-workspace", "ai-tutor", "learning-roadmap"]) {
  assert.ok(html.includes('href="/platform/' + path + '"'));
}
console.log("PASS SSR educational walkthrough, hints, and feature cross-links");

const sitemap = await fetch(base + "/sitemap.xml");
assert.equal(sitemap.status, 200);
assert.ok((await sitemap.text()).includes("https://code-sprint.com" + guide));
console.log("PASS sitemap guide discovery");

const about = await page("/about");
assert.ok(about.visible.includes("Karachi, Pakistan"));
assert.ok(about.html.includes('href="https://www.thesesjournal.com/index.php/1/article/view/3184"'));
assert.ok(about.html.includes('href="https://aspirepk.org/idea-bank-winners/"'));
assert.ok(about.html.includes('href="https://lnkd.in/p/dXCJhhTp"'));
console.log("PASS primary-source research and award corroboration");

const robots = await fetch(base + "/robots.txt", { headers: { "User-Agent": "OAI-SearchBot" } });
assert.equal(robots.status, 200);
const rules = await robots.text();
assert.match(rules, /User-Agent: \*/i);
assert.match(rules, /Allow: \//);
for (const path of ["dashboard", "admin", "api/", "profile", "submission", "roadmap"]) {
  assert.ok(rules.includes("Disallow: /" + path));
}
assert.ok(!rules.includes("Disallow: /guides"));
console.log("PASS public crawler access and existing private path exclusions");
console.log("9 discoverability smoke checks passed.");
