# CodeSprint search visibility – follow-up candidate (29 December 2026)

## What was already in the released SEO patch

- Canonical URLs, direct public routes, 16 sitemap entries, robots exclusions for account and application paths, public Open Graph/Twitter metadata, WebSite and WebApplication JSON-LD, and first-place award evidence.
- Crawlable server-rendered product copy for the four primary feature pages; the problem catalogue data itself is fetched in the browser and is not guaranteed to appear as individually indexed problems.
- Metadata and copy used DSA/AI terminology, but did not explicitly map detailed natural-language searches to sufficiently developed answers and educational content.
- No search volume, position or AI citation data were available. The search tool surfaced competing platforms for relevant query samples, not a reliable personalised ranking or demand measurement. Search Console and Bing Webmaster Tools property data were not accessed.

## Query intent to route mapping

These are proposed natural long-tail queries derived from the product's actual capabilities and public search result examples; they are **not** measured keyword volumes or promises of performance.

| Natural-language search intent | Canonical destination | Changes in this patch |
| --- | --- | --- |
| AI-powered DSA practice with step-by-step hints; free AI coding practice for students | / | More explicit title and H1; direct, visible answers on product, Free Beta quotas, beginner practice and supported languages |
| DSA practice problems by difficulty; DSA problems for beginners online | /platform/problem-bank | Search-specific title and description; truthful public-catalogue and beginner-selection answers |
| online coding workspace for Python, Java and C++; how to run and test DSA code online | /platform/coding-workspace | Language-specific title and description; clear difference between browser demo and signed-in evaluation |
| AI coding tutor with step-by-step hints; how to learn coding without getting a complete answer; why did my coding submission fail | /platform/ai-tutor | More descriptive title, H1 and description; direct answers about the progressive hint process, feedback limitations and test verification |
| personalized DSA learning roadmap; which DSA topic should I practise next | /platform/learning-roadmap | Intent-specific title, description, and direct answers on roadmap use and revisiting weak topics |
| how to practice DSA for beginners; how to find a repeated value in an array | /guides/dsa-practice-for-beginners | New indexable original walkthrough: five-step study routine, five test cases, progressively disclosed hints, complexity tradeoff, topic sequence and links to actual features |
| CodeSprint AI Pakistan; CodeSprint SSUET; CodeSprint National Idea Bank IV | /about | Verified Karachi/SSUET origin and links to the June 2026 publication and official Hall of Fame, without overstating the evidence or repeating prize amounts |

## AEO and GEO decisions

- Answer-oriented content is actual HTML, not text hidden in schema or JS hydration scripts. Product questions stay on the relevant feature pages.
- Educational guide answers the user's problem independently of account creation; it includes an illustrative example, inputs/outputs, and explicit complexity explanation. It is not represented as an existing live catalogue question.
- Product identity remains consistent with JSON-LD and existing social links. The research link identifies the original system design, not a promise of proven learning outcomes. Official ASPIRE Hall of Fame confirms product/founder identity and pre-incubation; the existing official announcement separately corroborates rank.
- No artificial keyword repetitions, near-duplicate topic pages, unsupported metrics, fabricated authorship credentials, or fake reviews.
- Robots rules are unchanged: wildcard allows public pages and excludes existing private paths. Explicit OAI-SearchBot rules are unnecessary here; separate search and training preferences are not changed. HTTP user-agent testing does not prove a crawler's IP is accepted by the production CDN.
- No FAQPage rich-result markup: current Google documentation restricts FAQ rich results to authoritative government and health sites. Visible Q&A can be useful independently of markup. No llms.txt file or fabricated GEO mechanism.

## Primary references

- Google Search Central: [Guide to optimizing for generative AI features in Google Search](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide) — helpful, distinctive content and normal SEO foundations remain important; no special AEO/GEO hacks.
- Google Search Central: [Changes to HowTo and FAQ rich results](https://developers.google.com/search/blog/2023/08/howto-faq-changes) — limited FAQ rich result eligibility.
- OpenAI: [Crawler documentation](https://developers.openai.com/api/docs/bots) — OAI-SearchBot for search, separate from model-training controls.
- Bing Webmaster Blog: [Introducing AI Performance in Bing Webmaster Tools](https://blogs.bing.com/webmaster/2026/2/Introducing-AI-Performance-in-Bing-Webmaster-Tools-Public-Preview/) — first-party citation metrics, not ranking guarantees.
- ASPIRE Pakistan: [National Idea Bank Hall of Fame](https://aspirepk.org/idea-bank-winners/) — CodeSprint and Jamal Nadeem listed under NIB-IV.
- Spectrum of Engineering Sciences: [Code Sprint: An Interactive Learning Platform for Competitive Programming](https://www.thesesjournal.com/index.php/1/article/view/3184) — published 11 June 2026, volume 4(6), pages 1183–1189; authors on publisher page include Jamal Nadeem.
- Existing organizer award announcement: <https://lnkd.in/p/dXCJhhTp>.

## Measurement after an approved release

- Add or verify the existing domain in Google Search Console and Bing Webmaster Tools; check sitemap submission and URL inspection for the homepage, feature routes and guide. Do not request indexing for private or staging routes.
- After recrawling, compare query impressions, clicks, click-through rate, indexed URLs and referring traffic. Search Console generative AI reporting and Bing AI Performance citation/grounding-query reports are useful if available on the verified property.
- Track each query cluster as a group; refine pages based on actual query data and visitor outcomes, not synthetic volume estimates.
- AI assistants may or may not cite the site. Eligibility, citation and ranking are separate. Do not promise where or when it will rank.

## Testing

Run the frontend build in an isolated environment. Against its local production server, run `node scripts/check-seo.mjs http://localhost:PORT` and `node scripts/check-discoverability.mjs http://localhost:PORT`. The latter strips script/style payloads before verifying visible answers, checks new route and links, official references, sitemap and existing wildcard crawl rules.
