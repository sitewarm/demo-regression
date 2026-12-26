# demo-regression

A small, fictional coffee-shop website (5 static pages, `sitemap.xml`, `robots.txt`) whose git history tells one story: **a routine "refactor layout" commit ships `<meta name="robots" content="noindex,nofollow">` to every page, and the [Sitewarm GitHub Action](https://github.com/sitewarm/action) catches it on the deploy of that exact commit.**

Everything here is inspectable: the site source, the workflow, the commits, and the Checks the Action posted on each commit.

> **Status: real run completed (2026-12-25/26).** The Checks below are real: Sitewarm Action v1.2.0, push trigger on `main`, no site token (local mode, so no deploy history), measured from one GitHub Actions runner (PoP `iad1`) against `https://demo-regression.vercel.app`. Each Check checks 5 pages as desktop and mobile, so 10 URLs. Only the three merges below produced a Check; see the notes under the table.

## The story, commit by commit

Run `git log --reverse --oneline` to see them in order.

| # | Commit | What changes | What the Sitewarm Check reported | Real run |
|---|---|---|---|---|
| 1 | `feat: baseline coffee site` | The site, the workflow and the URL list | No Check: the workflow did not yet run on push to `main` (it was added later by `chore: trigger sitewarm on push to main`). | none |
| 2 | `content: refresh homepage copy and add a blog post` | Text only | No Check, same reason (merge `9a44ef7` has no check runs). | none |
| 3 | `refactor: make the layout robots meta environment-aware` | **The regression.** The layout starts emitting `noindex,nofollow` unless the build sees `SITE_ENV=production`, a variable the host never sets | **Failure (red).** Title: `10/10 HIT, 0 errors, 10 noindex, 0 regressions`. All 10 URLs (5 pages, desktop and mobile) answer `200` and are HITs, but every one carries `<meta name="robots" content="noindex,nofollow">`. Reported on merge `7db1ec9` (the first push after the push trigger was added, with the regression live; the regression merge `5d239cb` itself has no Check). | [Check](https://github.com/sitewarm/demo-regression/runs/160401044480) |
| 4 | `fix: only noindex when SITE_ENV=staging` | Default flips back to indexable | **Success (green).** Title: `10/10 HIT, 0 errors, 0 noindex, 0 regressions`. Merge `98626d7`. | [Check](https://github.com/sitewarm/demo-regression/runs/160401755376) |

A fifth, independent case: `chore: stop caching HTML at the edge` (branch `demo/cache-no-store`) changes `Cache-Control` on every page to `no-store`. Nothing breaks for visitors and every page stays indexable, but pages stop being served from the CDN cache.

- Real result on merge `202b092`: **neutral**, title `5/10 HIT, 0 errors, 0 noindex, 0 regressions` ([Check](https://github.com/sitewarm/demo-regression/runs/160402434549)). The 5 desktop URLs are `BYPASS` (`Cache-Control is no-store`); the 5 mobile URLs still count as HIT. Not red, as designed: with v1.2.0 only 5xx, 4xx and `noindex` are red.
- Reproducibility note: the `x-vercel-cache` header on the bypassed pages still read `MISS`; the Action classified them as `BYPASS` from `Cache-Control: no-store`.

**How these Checks were produced.** Run date 2026-12-25/26, Action v1.2.0, `push` trigger on `main`, no site token (local mode). All three Checks say "First run for this environment: this is the baseline, nothing to compare", so none shows "pages recovered" or "worst pages"; that needs a site token and deploy history. Check timestamps (UTC): 02:03:22 (regression), 02:05:24 (fix), 02:07:20 (no-store). The Check summaries list the first request as `MISS` for 5 desktop URLs and a `HIT` after a repeat; the Action reports this, it is not a regression.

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
5. Merge the demo branches in the order of OWNER-STEPS step 5, waiting for each deploy and Check. Open the `sitewarm` Check on the regression commit (add the push trigger first, or the early merges get no Check).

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
