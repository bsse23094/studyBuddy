# Deployment & release readiness

**No deploy is needed to test this repository.** Use Node 22.24.0 and the standard locked `npm ci` in the root and Worker directories. Existing tracked Worker dependencies are historical; don't commit generated dependencies or caches. Read the [README](README.md) for required local tests.

## Manual workflows

- **Run Tests**: manual dispatch, also called as a required gate by the two manual deploy workflows. No push/schedule automation. It runs actual storage contracts, synthetic desktop/mobile browser checks, production Pages output and static-host deep-link smoke, Worker typecheck and a mocked provider contract. Failures prevent deployment.
- **Deploy Worker to Cloudflare**: only manual dispatch, with explicit confirmation that the existing Worker provider binding and billing limits have been verified. It requires the test workflow to succeed before deployment.
- **Deploy UI to GitHub Pages**: only manual dispatch, after successful verification. It builds through `npm run build:pages`, then uploads the artifact. Confirm repository Pages is configured for the selected workflow path. The legacy `npm run deploy` command also builds but directly publishes via angular-cli-ghpages; do not combine routes or use it as a test command.

The Pages build uses /studyBuddy/ as its absolute base and copies the built index verbatim to 404.html. GitHub Pages serves that file for unavailable route paths. Angular then handles the original location with no redirect script, preserving path/query and browser origin. Direct deep-link HTTP status remains 404 by hosting design; the page can still hydrate correctly. Confirm this on the actual hosting configuration before promoting.

## Worker configuration (names only)

The Worker uses the **Cloudflare Worker secret binding `GEMINI_API_KEY`**. Its value is expected to be a valid Gemini API credential. The previous workflow's `OPENROUTER_API_KEY` environment variable did not match the Worker code; this workflow no longer passes it or rotates any provider secret.

GitHub Actions deploy authentication uses repository/environment secrets named `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. They authorize Wrangler deployment and are not model keys. Verify that the intended Worker has its existing provider secret and configured KV bindings in Cloudflare, appropriate origin restrictions, abuse protection, usage/billing caps and logging that avoids sensitive request content. No actual secret value should enter frontend files, Git history, screenshots or test logs. A configured binding is not proof that the provider/model is available.

## Coordinated release and rollback

1. Record the current deployed Worker version, previous Pages source/artifact and intended reviewed release commit. Run required tests and clean installs, verify real hosting config and static routing. Preserve browser data.
2. Prepare staging Worker with separate configuration and synthetic test data. Check /api/health, origin handling, model availability and limits (authorize any live AI calls separately). The new Worker accepts optional bounded text context and returns a sourceUsed receipt; it keeps generic quiz requests compatible.
3. If release is authorized after qualification, manually deploy the compatible Worker first. Verify previous frontend generic operations before publishing the new frontend. Then use the chosen manual Pages route; verify direct and refreshed /studyBuddy/quiz, focus, recall and source links, asset paths, and genuine source behavior. Monitor errors and provider costs.
4. On failure, restore the previous known-good frontend artifact, then roll back Worker if needed. Keep existing localStorage/IndexedDB. Older frontend builds may not resume new additive draft keys; restore the compatible candidate to access them. Avoid concurrent old/new sessions on the same origin. Do not erase user study data to fix rollout.

Local synthetic validation is not a production deployment, live-provider qualification, authentication/security review or evidence of external service retention/training practices. Review privacy and service configuration before production release.
