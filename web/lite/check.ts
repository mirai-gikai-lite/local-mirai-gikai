import { checkLinks } from "./links";
import { report, validateInput } from "./report";

async function main() {
  const { sources } = validateInput();
  const origins = process.env.GIKAI_LINK_ORIGINS?.trim();
  if (!origins) return;
  const { warnings, checked, skipped } = await checkLinks(
    sources,
    origins.split(/\s+/)
  );
  report(`原典URL確認・警告 ${warnings.length}件`, [
    `確認 ${checked}件、対象外 ${skipped}件`,
    ...warnings,
  ]);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
