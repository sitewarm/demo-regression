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

A fifth, independent case: `chore: stop caching HTML at the edge` (branch `demo/cache-no-store`) changes `Cache-Control` on every page to `no-store`. Nothing breaks for visitors and every page stays indexable, but pages stop being served from the CDN cache.

- With the pinned release (v1.2.0) the Check is red only for real breakage: 5xx, 4xx and `noindex`. A cache problem (a page that was a HIT and no longer is) is reported as a neutral warning, and an incomplete run is a warning too. So this change is **expected to show as a neutral warning, not red**.
- Which page states a given CDN reports as HIT or MISS depends on the platform, so the exact wording of this case is verified only after a real run.

Why the regression is realistic: the diff is small, it reads as sensible ("do not index staging"), the site still renders and returns `200` everywhere, and nothing in a visual review or a status-code monitor changes. Search engines are the only ones who notice, days later.

## What is in the repo

```
build.mjs                     dependency-free build: src/ -> dist/ (pages, sitemap.xml, robots.txt, build.txt)
src/layout.html               shared page shell
src/pages/*.html              5 pages (index, coffee, brewing-guide, blog, about)
src/static/                   style.css and the Cloudflare Pages _headers file
vercel.json                   build command, output directory, cache headers (Vercel)
.github/workflows/sitewarm.yml        the Action, run on every push to main (and on demand)
.github/sitewarm-urls.csv             the pages to check, most important first
examples/sitewarm-push.yml            generic push-triggered variant (not active; the active workflow is based on it)
examples/sitewarm-deployment-status.yml  variant for hosts that create GitHub deployments (not active)
OWNER-STEPS.md                step-by-step setup, for whoever publishes this repo
```

## Reproduce it in about 5 minutes

You need a GitHub account, a Vercel or Cloudflare account, and a [Sitewarm](https://sitewarm.dev) site with a site token.

1. Fork or copy this repository (keep `.github/workflows/sitewarm.yml` on the default branch).
2. Connect the repository to Vercel, or to Cloudflare Pages (build command `npm run build`, output directory `dist`).
3. Optional: add your site in Sitewarm and verify it, then copy the site token (`swr_...`). Without a token the Action runs in local mode: it still checks the pages and posts the Check, it only does not keep deploy history.
4. In the GitHub repository: variable `SITEWARM_SITE_URL` (for example `https://your-project.vercel.app`, no path) and, only if you have a token, secret `SITEWARM_SITE_TOKEN`.
5. Merge the demo branches in the order of OWNER-STEPS step 5, waiting for each deploy and Check. Open the `sitewarm` Check on the regression merge.

Full commands are in [OWNER-STEPS.md](OWNER-STEPS.md). Other hosts: the Action only needs a public URL. The active workflow runs on every push to `main` and waits until the site serves that commit (`/build.txt`), because the Vercel project here creates no GitHub Deployments. For a host that does create them (Cloudflare Pages), use `examples/sitewarm-deployment-status.yml`.

**What this means for the Checks.** With no GitHub deployments the Check has no "previous deploy" to compare with, so each Check is a baseline of the pages as they are live. The red/green verdict still holds per step (5xx, 4xx, `noindex` are red; a cache change is a neutral warning). To re-run on the current `main`: Actions, `sitewarm`, Run workflow.

## Security notes

- **Pinned by full commit SHA.** The Action is referenced as `sitewarm/action@307c314730b35ffba70660b50e0565a5e38d8970 # v1.2.0` and `actions/checkout` by SHA too. A moved tag cannot change what runs. Let Dependabot propose updates.
- **Minimal permissions.** The workflow sets `permissions: {}` at the top and gives the single job only `contents: read`, `checks: write` and `deployments: read`. It runs on `push` to `main` and `workflow_dispatch`, never on `pull_request`, so fork pull requests get no secrets and cannot trigger it.
- **One optional secret.** `SITEWARM_SITE_TOKEN`, a Sitewarm site token. This demo runs without it (local mode): an empty or unset secret is passed as an empty input and the Action skips the receipt step, so nothing is sent to Sitewarm and the job does not fail. The deploy history is added later by setting the secret. No cloud credentials, no deploy keys. The Action masks the token in logs, keeps it off command lines, and sends it only to the receipt endpoint over HTTPS without following redirects.
- **No write access to your site.** The Action only reads public pages and writes a GitHub Check. `receipt-fail-on` defaults to `never`, so Sitewarm being unreachable cannot fail your deploy.
- **The CLI is pinned too.** The Action downloads the Sitewarm CLI from its GitHub release and verifies a SHA-256 that is pinned inside the Action before running it.

### What is sent to Sitewarm

Nothing is sent while `site-token` is empty (the current state of this demo). Only when `site-token` is set, after the check, to `https://sitewarm.dev/api/ingest/deploy-receipts`:

- repository name, commit SHA and ref, run id, environment, CLI version, the runner's point of presence;
- for each checked URL: the URL, HTTP status, cache state, indexability, canonical URL, TTFB, and whether it was warmed.

Not sent: header values, cookies, page bodies. Other network traffic from the runner: requests to the pages you listed on your own site, the GitHub API (previous deployments and Checks, with the workflow token) and the CLI download from GitHub releases. This is based on the Action's README and `action.yml` at v1.2.0; the server side of Sitewarm is not covered here.

## Limits

- Measured from one GitHub Actions runner and one CDN point of presence, so it says nothing about other regions.
- This repository is a demo: the shop, the beans and the prices are invented.
