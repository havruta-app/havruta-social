# If GitHub's timer does not run

**Not needed while the Publish workflow has runs marked `schedule`.** Use this only if they stop. Nothing else changes: the same workflow, the same switch (`PUBLISH_ENABLED`), the same rules. Only the clock is somebody else's. Both clocks together are safe: runs never overlap, and what was published is never published again.

1. **A key for one thing.** GitHub, Settings, Developer settings, [Fine-grained tokens](https://github.com/settings/personal-access-tokens/new). Resource owner: `havruta-app`. Only select repositories: `havruta-social`. Permissions: **Actions: Read and write**. Nothing else. Write its end date in the calendar.
2. **A worker.** [dash.cloudflare.com](https://dash.cloudflare.com), Workers & Pages, Create, Worker. Paste the code below and Deploy.
3. In the worker: Settings, Variables and Secrets, add a **Secret** called `GITHUB_TOKEN` with the key from step 1. Never paste it in a chat or a file.
4. In the worker: Settings, Triggers, Cron Triggers, add `11,41 * * * *`, `22 */2 * * *` and `15 8,16 * * *` (UTC).

```js
const REPO = "havruta-app/havruta-social";
const run = async (env, workflow, inputs) => {
  const r = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows/${workflow}/dispatches`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.GITHUB_TOKEN}`,
      Accept: "application/vnd.github+json",
      "User-Agent": "havruta-social-clock",
    },
    body: JSON.stringify({ ref: "main", inputs }),
  });
  if (!r.ok) throw new Error(`${workflow}: ${r.status}`); // shown in the worker's log
};
export default {
  async scheduled(event, env) {
    if (event.cron.startsWith("22")) await run(env, "insights.yml", {});
    else if (event.cron.startsWith("15")) await run(env, "radar.yml", {}); // the campus radar
    else await run(env, "publish.yml", { run_due: "true" });
  },
};
```

To check: in the worker, Triggers, wait for the next :11 or :41, then look at the [Publish runs](https://github.com/havruta-app/havruta-social/actions/workflows/publish.yml). To stop: delete the cron triggers.
