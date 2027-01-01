import { readFile, appendFile } from 'node:fs/promises';
import { sync, syncStatusPath } from './substack.mjs';

try {
  await sync({ strict: true });
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}

if (process.env.GITHUB_STEP_SUMMARY) {
  let report;
  try { report = JSON.parse(await readFile(syncStatusPath, 'utf8')); }
  catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  if (report) {
    const rows = report.publications.map(pub => `| ${pub.name} | ${pub.ok ? 'Verified' : 'Failed'} | ${pub.postCount ?? '—'} | ${pub.transport ?? '—'} | ${pub.checkedAt} |`);
    await appendFile(process.env.GITHUB_STEP_SUMMARY,
      '### Substack refresh\n\n| Publication | Result | Public posts | Client | Checked (UTC) |\n|---|---|---|---|---|\n' + rows.join('\n') + '\n');
  }
}
