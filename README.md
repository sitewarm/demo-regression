# demo-regression

A small, fictional coffee-shop website (5 static pages, `sitemap.xml`, `robots.txt`) whose git history tells one story: **a routine "refactor layout" commit ships `<meta name="robots" content="noindex,nofollow">` to every page, and the [Sitewarm GitHub Action](https://github.com/sitewarm/action) catches it on the deploy of that exact commit.**

Everything here is inspectable: the site source, the workflow, the commits, and the Checks the Action posted on each commit.

> **Status: pending first real run.** The expected outcomes below describe what the Action is designed to report. They are filled in with links and screenshots only after the commits have been deployed and checked for real. Until then, treat every "Check says" cell as an expectation, not a result.

## The story, commit by commit

Run `git log --reverse --oneline` to see them in order.

| # | Commit | What changes | What the Sitewarm Check should say | Real run |
|---|---|---|---|---|
| 1 | `feat: baseline coffee site` | The site, the workflow and the URL list | First run for the environment: it is the baseline, nothing is compared. Green, or neutral if some pages are not served from cache at the runner's point of presence. | pending first real run |
| 2 | `content: refresh homepage copy and add a blog post` | Text only | Nothing got worse: green or neutral. | pending first real run |
| 3 | `refactor: make the layout robots meta environment-aware` | **The regression.** The layout starts emitting `noindex,nofollow` unless the build sees `SITE_ENV=production`, a variable the host never sets | **Red.** All 5 checked pages became `noindex` since the previous deploy. Deploy history lists them as the worst pages. | pending first real run |
| 4 | `fix: only noindex when SITE_ENV=staging` | Default flips back to indexable | Back to green or neutral; the pages show as recovered in deploy history. | pending first real run |

Side branch `demo/cache-only` (one commit on top of #4): `chore: stop caching HTML at the edge` changes `Cache-Control` on every page to `no-store`. Nothing breaks for visitors and every page stays indexable, but pages stop being served from the CDN cache.

- The Action's default `fail-on` in the pinned release (v1.1.1) is `5xx,noindex,regression`, and a page that was a cache HIT and no longer is counts as a regression, so this change is **expected to turn the Check red under v1.1.1**.
- A newer, unreleased default is being prepared that turns the Check red only for real breakage (5xx, `noindex`, unreachable) and reports cache issues as a warning. Once it is released and pinned here, the same commit is expected to show as a warning (neutral), not red.
- Which page states a given CDN reports as HIT or MISS depends on the platform, so the exact wording of this case is verified only after a real run.

Why the regression is realistic: the diff is small, it reads as sensible ("do not index staging"), the site still renders and returns `200` everywhere, and nothing in a visual review or a status-code monitor changes. Search engines are the only ones who notice, days later.

## What is in the repo

```
build.mjs                     dependency-free build: src/ -> dist/ (pages, sitemap.xml, robots.txt, build.txt)
src/layout.html               shared page shell
src/pages/*.html              5 pages (index, coffee, brewing-guide, blog, about)
src/static/                   style.css and the Cloudflare Pages _headers file
vercel.json                   build command, output directory, cache headers (Vercel)
.github/workflows/sitewarm.yml        the Action, run after each production deployment
.github/sitewarm-urls.csv             the pages to check, most important first
examples/sitewarm-push.yml            push-triggered variant for hosts without GitHub deployments (not active)
OWNER-STEPS.md                step-by-step setup, for whoever publishes this repo
```

## Reproduce it in about 5 minutes

You need a GitHub account, a Vercel or Cloudflare account, and a [Sitewarm](https://sitewarm.dev) site with a site token.

1. Fork or copy this repository (keep `.github/workflows/sitewarm.yml` on the default branch).
2. Connect the repository to Vercel, or to Cloudflare Pages (build command `npm run build`, output directory `dist`).
3. Add your site in Sitewarm and verify it. Copy the site token (`swr_...`).
4. In the GitHub repository: secret `SITEWARM_SITE_TOKEN` (the token) and variable `SITEWARM_SITE_URL` (for example `https://your-project.vercel.app`, no path).
5. Push the four commits in order, waiting for each deploy and Check. Open the `sitewarm` Check on commit 3.

Full commands are in [OWNER-STEPS.md](OWNER-STEPS.md). Other hosts: the Action only needs a public URL. For CloudFront, or any host that creates no GitHub deployment events, use `examples/sitewarm-push.yml`.

## Security notes

- **Pinned by full commit SHA.** The Action is referenced as `sitewarm/action@b7c642b2d64b46afb8f145b5819331b0ee484d8d # v1.1.1` and `actions/checkout` by SHA too. A moved tag cannot change what runs. Let Dependabot propose updates.
- **Minimal permissions.** The workflow sets `permissions: {}` at the top and gives the single job only `contents: read`, `checks: write` and `deployments: read`. It runs on `deployment_status`, never on `pull_request`, so fork pull requests get no secrets and cannot trigger it.
- **One secret.** `SITEWARM_SITE_TOKEN`, a Sitewarm site token. No cloud credentials, no deploy keys. The Action masks the token in logs, keeps it off command lines, and sends it only to the receipt endpoint over HTTPS without following redirects.
- **No write access to your site.** The Action only reads public pages and writes a GitHub Check. `receipt-fail-on` defaults to `never`, so Sitewarm being unreachable cannot fail your deploy.
- **The CLI is pinned too.** The Action downloads the Sitewarm CLI from its GitHub release and verifies a SHA-256 that is pinned inside the Action before running it.

### What is sent to Sitewarm

Only when `site-token` is set, after the check, to `https://sitewarm.dev/api/ingest/deploy-receipts`:

- repository name, commit SHA and ref, run id, environment, CLI version, the runner's point of presence;
- for each checked URL: the URL, HTTP status, cache state, indexability, canonical URL, TTFB, and whether it was warmed.

Not sent: header values, cookies, page bodies. Other network traffic from the runner: requests to the pages you listed on your own site, the GitHub API (previous deployments and Checks, with the workflow token) and the CLI download from GitHub releases. This is based on the Action's README and `action.yml` at v1.1.1; the server side of Sitewarm is not covered here.

## Limits

- Measured from one GitHub Actions runner and one CDN point of presence, so it says nothing about other regions.
- This repository is a demo: the shop, the beans and the prices are invented.
