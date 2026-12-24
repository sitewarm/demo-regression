# OWNER-STEPS

For the person publishing this demo. Nothing here has been run yet: no remote, no push, no deploy, no scan. Run each block from the repo folder:

```
cd /Volumes/HomeEV/ernesto/repo/sitewarm/demo-regression
```

Placeholders: `OWNER` is your GitHub user or org, `SITE` your public site URL (no trailing slash).

## 0. Decide first

- **Repo name.** Suggested: `sitewarm/demo-regression` (public). Keep it public so outreach readers can open the Checks.
- **Cache-only case.** With the pinned v1.1.1 it turns the Check **red** (HIT to not HIT counts as a regression). Run it only after the "red only on real breakage" release is out and the SHA in `.github/workflows/sitewarm.yml` is bumped, or accept a red Check for a cache change and say so.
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

Both create GitHub `deployment_status` events, which is what the workflow listens to. If you connect both to the same repo, each deploy triggers its own Check; give each its own repo copy if you want clean per-platform screenshots.

CloudFront: use `examples/sitewarm-push.yml` instead (see its header comment) and deploy `dist/` with your own job.

## 3. Add the site in Sitewarm

In the Sitewarm dashboard: add `SITE`, verify ownership (follow its instructions), and copy the site token (`swr_...`). Enable Slack alerts for the site if you want them in the screenshots (not covered by this repo).

## 4. Set the secret and the variable

```
gh secret set SITEWARM_SITE_TOKEN --repo OWNER/demo-regression
gh variable set SITEWARM_SITE_URL --repo OWNER/demo-regression --body "SITE"
```

The first command prompts for the token; do not paste it into files or shell history. Then wait for the baseline deploy and confirm a `sitewarm` Check appears on commit 1 (re-run it from the Actions tab if the deploy finished before the variable existed).

## 5. Replay the story, one commit at a time

Wait for the deploy and the Check to finish between pushes (the Check posts a few minutes after the deploy goes live).

```
git push origin "$(git rev-list --reverse main | sed -n 2p)":refs/heads/main   # content change
git push origin "$(git rev-list --reverse main | sed -n 3p)":refs/heads/main   # THE REGRESSION: expect red
git push origin main                                                             # the fix
```

Optional cache-only case (see step 0). It sits on a branch based on the fix commit, so it fast-forwards `main`:

```
git push origin demo/cache-only:refs/heads/main
```

A push to the branch name alone creates only a preview deploy, which the Action skips (it runs for `production` only).

To redo the whole demo, force-push the baseline again and replay: `git push origin --force "$(git rev-list --reverse main | sed -n 1p)":refs/heads/main`. That rewrites the public history, so do it only before outreach.

## 6. Capture the evidence

Open each commit's `sitewarm` Check (commit page, Checks tab) and the Sitewarm deploy history for the site.

```
gh run list --repo OWNER/demo-regression --workflow sitewarm --limit 10
```

Save, for each of the four commits: the Check URL, the run URL and a screenshot. Then edit the "Real run" column in `README.md` with the real links and replace "pending first real run" only where a run exists. Do not write outcomes that did not happen; if a Check differs from the expectation, update the "should say" column to what the Action really reported.

## 7. Before sending anything

- Open the repo as a logged-out visitor: Checks and workflow runs readable?
- Confirm no token or private URL is in the logs, screenshots or repo (`git grep -n swr_` should print nothing).
- Add a `LICENSE` if you want one (none is included).
- Run the demo only against the site you created for it. Never point it at anyone else's site.
