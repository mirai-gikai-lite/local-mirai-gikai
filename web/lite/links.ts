// Operators opt in with exact trusted origins. Never follow redirects to untrusted hosts.
export async function checkLinks(
  sources: Map<string, string>,
  origins: string[],
  request = fetch,
  deadline = AbortSignal.timeout(300_000)
) {
  const allowed = new Set(
    origins.map((value) => {
      const url = new URL(value);
      if (!/^https?:$/.test(url.protocol) || url.href !== `${url.origin}/`)
        throw new Error(
          "GIKAI_LINK_ORIGINS には信頼する http(s) のオリジンを指定してください"
        );
      return url.origin;
    })
  );
  const warnings: string[] = [];
  let skipped = 0;
  let checked = 0;
  let pending = 0;
  for (const [href, id] of sources) {
    const url = new URL(href);
    if (!allowed.has(url.origin) || url.username || url.password) {
      skipped++;
      continue;
    }
    if (deadline.aborted) {
      pending++;
      continue;
    }
    try {
      const response = await request(url, {
        method: "HEAD",
        redirect: "manual",
        signal: AbortSignal.any([deadline, AbortSignal.timeout(5000)]),
      });
      if (!response.ok)
        warnings.push(`${id} 原典の確認が必要（HTTP ${response.status}）`);
    } catch {
      if (deadline.aborted) {
        pending++;
        continue;
      }
      warnings.push(`${id} 原典に接続できません`);
    }
    checked++;
  }
  if (pending) warnings.push(`時間上限のため${pending}件は未確認です`);
  return { checked, skipped, warnings };
}
