# OWNER-STEPS

For the person publishing this demo. Status 2026-12-25: steps 1 to 4 are done (public repo `sitewarm/demo-regression`, baseline on `main`, deployed at https://demo-regression.vercel.app with `SITE_URL` set on the host, variable `SITEWARM_SITE_URL` on GitHub; no `SITEWARM_SITE_TOKEN`, see steps 3 and 4); the story replay (step 5) has not run. Run each block from the repo folder:

```
cd /Volumes/HomeEV/ernesto/repo/sitewarm/demo-regression
```

Placeholders: `OWNER` is your GitHub user or org, `SITE` your public site URL (no trailing slash).

## 0. Decide first

- **Repo name.** Suggested: `sitewarm/demo-regression` (public). Keep it public so outreach readers can open the Checks.
- **Cache-only case.** With the pinned v1.2.0 the Check is red only for 5xx, 4xx and `noindex`; a cache change (HIT to not HIT) is a neutral warning, and an incomplete run is a warning. Run the cache-only case last (step 5), so the green after the fix is not already carrying a cache warning.
- **Host checks.** Deployment protection / password protection on the host must be off for the production URL, or Sitewarm sees a login wall.

## 1. Create the repository and push the baseline only

```
gh repo create OWNER/demo-regression --public --source . --remote origin
git push origin "$(git rev-list --reverse main | sed -n 1p)":refs/heads/main
```

This pushes commit 1 (baseline) as `main`, so the first deploy is the baseline. Replaying the other commits comes in step 5.

## 2. Connect the host (pick one or both)

**Vercel**: import the GitHub repo in the dashboard. `vercel.json` already sets build command and output directory. Production branch `main`. Add the build environment variable `SITE_URL` = `SITE` (so the sitemap and canonicals use the real origin). Use the production domain, not a per-deploy URL.

**Cloudflare Pages**: Workers & Pages, Create, Pages, connect the repo. Build command `npm run build`, build output directory `dist`, production branch `main`, environment variable `SITE_URL` = `SITE`. Set it as `NODE_VERSION` = `20` if the build asks.

This project's Vercel deployments create no GitHub Deployments (only commit statuses), so the workflow is **push-triggered**: it runs on every push to `main` (and on demand), waits until `/build.txt` on the live site holds the pushed commit SHA, then posts the Check. Cloudflare Pages does create deployments; to use `deployment_status` there, copy `examples/sitewarm-deployment-status.yml` over `.github/workflows/sitewarm.yml`.

CloudFront: the push-triggered workflow works as is (see the header of `examples/sitewarm-push.yml`); deploy `dist/` with your own job.

## 3. Add the site in Sitewarm (optional, later)

The demo runs without a site token (Action local mode): the Check on every deploy is posted and shows the verdict, but Sitewarm keeps no deploy history. Skip this step for now; do it when a Sitewarm site slot is free, and the history starts from the next deploy (earlier Checks are not back-filled).


In the Sitewarm dashboard: add `SITE`, verify ownership (follow its instructions), and copy the site token (`swr_...`). Enable Slack alerts for the site if you want them in the screenshots (not covered by this repo).

## 4. Set the variable (and, later, the secret)

Required now: the variable. Optional, only after step 3: the secret.


```
gh secret set SITEWARM_SITE_TOKEN --repo OWNER/demo-regression
gh variable set SITEWARM_SITE_URL --repo OWNER/demo-regression --body "SITE"
```

The first command prompts for the token; do not paste it into files or shell history. Then wait for the baseline deploy and confirm a `sitewarm` Check appears on commit 1 (re-run it from the Actions tab if the deploy finished before the variable existed).

## 5. Replay the story, one branch at a time (completed 2026-12-25/26)

Every demo branch sits on top of the pinned `main` (branch `chore/pin-action-v1.2.0`, merged first via /ship) and each merge to `main` triggers one production deploy and one `sitewarm` Check. Wait for the deploy and the Check to finish before merging the next one (the Check posts a few minutes after the deploy goes live). Merge steps 1 to 4 with **"Create a merge commit"**, not squash and not rebase: `demo/fix` is stacked on `demo/noindex-regression`, and after a squash of the regression its PR conflicts in `build.mjs` (verified in a local simulation; with merge commits it merges cleanly). The pin (step 0) and `demo/cache-no-store` can be squashed. Never force-push `main`.

| Order | Merge into `main` | Expected Check | What the Action reported |
| --- | --- | --- | --- |
| 0 | `chore/pin-action-v1.2.0` (pin v1.2.0) | Not part of the story. Green or neutral. | No Check (no push trigger yet). |
| 1 | `demo/content` (text only) | Green or neutral. | No Check (no push trigger yet; `9a44ef7`). |
| 2 | `demo/noindex-regression` (the regression) | **Red**: all 5 checked pages became `noindex`. | No Check on `5d239cb`. The push trigger (`chore/push-trigger`, merge `7db1ec9`) then ran with the regression live: **failure**, `10/10 HIT, 0 errors, 10 noindex, 0 regressions` ([Check](https://github.com/sitewarm/demo-regression/runs/160401044480)). |
| 3 | `demo/fix` (stacked on 2: regression + fix) | Green (or neutral): pages recovered. | **Success**, `10/10 HIT, 0 errors, 0 noindex, 0 regressions` ([Check](https://github.com/sitewarm/demo-regression/runs/160401755376)). "Recovered" wording needs deploy history (token); not shown. |
| 4 | `demo/cache-no-store` (`Cache-Control: no-store`) | **Neutral warning** (cache problem), not red. | **Neutral**, `5/10 HIT, 0 errors, 0 noindex, 0 regressions`; 5 desktop URLs BYPASS (`no-store`) ([Check](https://github.com/sitewarm/demo-regression/runs/160402434549)). |

Status: all merges done; evidence captured via the public GitHub API (check-runs per commit), Action v1.2.0, push trigger, local mode (no site token), 2026-12-25/26. Checks count 10 URLs (5 pages x desktop and mobile).

Open each PR only when the previous one is merged and its Check is finished. `demo/fix` also contains the regression commit, so once step 2 is merged its PR shows only the fix (identical changes merge cleanly).

Requirements: variable `SITEWARM_SITE_URL` = `https://demo-regression.vercel.app` (no path) must exist before step 1, or the Check cannot post. `SITEWARM_SITE_TOKEN` is NOT required: with it unset the workflow still passes an empty `site-token`, the Action runs in local mode and skips the receipt step (verified in the Action's `action.yml` at v1.2.0: the receipt step runs only when `site-token` is non-empty, and `receipt-fail-on` defaults to `never`). The Check verdicts in the table are the same with or without a token. Host deployment protection must be off.

The workflow runs only on pushes to `main`; a push to a branch does not trigger it.

**No deploy comparison.** With no GitHub deployments the Check has no "previous deploy", so each Check is a baseline of the live pages. The red/green verdict per step still holds (the table in step 5 stays valid; "pages recovered" comes only from Sitewarm deploy history, which needs a site token).

**Re-run on current `main`:** GitHub, Actions, `sitewarm`, Run workflow, branch `main`. `GITHUB_SHA` is then the tip of `main`, which is what the site serves. Current state: all steps are merged (tip has `Cache-Control: no-store`), so a re-run now reports neutral.

To redo the whole demo you would have to reset `main`; that rewrites public history, so do it only before outreach and only as an explicit decision.

## 6. Capture the evidence

Open each commit's `sitewarm` Check (commit page, Checks tab) and the Sitewarm deploy history for the site.

```
gh run list --repo OWNER/demo-regression --workflow sitewarm --limit 10
```

Save, for each of the merges in step 5: the Check URL, the run URL and a screenshot. Then edit the "Real run" column in `README.md` with the real links (done 2026-12-26 for the regression, fix and no-store Checks). Do not write outcomes that did not happen; if a Check differs from the expectation, update the "should say" column to what the Action really reported.

## 7. Before sending anything

- Open the repo as a logged-out visitor: Checks and workflow runs readable?
- Confirm no token or private URL is in the logs, screenshots or repo (`git grep -n swr_` should print nothing).
- Add a `LICENSE` if you want one (none is included).
- Run the demo only against the site you created for it. Never point it at anyone else's site.
