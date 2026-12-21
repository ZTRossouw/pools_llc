# Farwell friends pilot

Run npm start from the root (Node 24). Open http://127.0.0.1:8790/designer/ with username matt and the local pool-local/.password value. Restart after changing settings. The old 8789 sketch server is obsolete.

Use a separate OpenAI project and a project-specific restricted key for image edits. Put it in FARWELL_OPENAI_API_KEY in the ignored root .dev.vars. Keep the random RENDER_CODE private. Set ENABLE_PAID_RENDERING=true only for authorized paid testing. Never serve the repository as a static folder. No generic API key is read.

Cloudflare deployment requires a signed-in account. Verify the Worker name in wrangler.jsonc before deploying. Use npm ci, npm test and npx wrangler deploy. Configure DESIGNER_PASSWORD, RENDER_CODE, FARWELL_OPENAI_API_KEY and ENABLE_PAID_RENDERING as separate Worker secrets via the dashboard or wrangler secret put. Do not upload .dev.vars. Set the enable switch last. Removing it disables new paid requests. The temporary friends deployment has no paid endpoint and needs a full Worker deployment to enable rendering.

A single durable counter reserves one attempt per minute, five per UTC day and twenty total across all guests. Failed upstream attempts count. Local tests have separate counters. These are request limits, not currency limits. Monitor project billing. Keep this invite-only. A shared password is revocable as a group only. Review image validation, moderation, consent and retention before a public rollout.
Production sketch access uses DESIGNER_PASSWORD_HASH for a random 144-bit credential. Set DESIGNER_PASSWORD as a Worker secret to override it, and remove the old hash when rotating. The paid switch is pinned off in wrangler.jsonc. Remove that variable from config before configuring the switch as a secret.
