import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execute = promisify(execFile);
const allowed = new Set([
  'https://saahirvazirani.substack.com/feed',
  'https://abundantintelligencesowhat.substack.com/feed',
]);

// Use the system RSS client without browser impersonation, cookies, or a proxy.
export async function curlFeed(url, options = {}, run = execute) {
  if (!allowed.has(url)) throw new Error('Unexpected RSS URL');
  const args = [
    '--silent', '--show-error', '--location',
    '--proto', '=https', '--proto-redir', '=https', '--max-redirs', '3',
    '--connect-timeout', '8', '--max-time', '20',
    '--max-filesize', '5000000',
    '--retry', '2', '--retry-delay', '2', '--retry-max-time', '45',
    '--write-out', '\n%{http_code}',
  ];
  for (const [name, value] of Object.entries(options.headers || {})) args.push('--header', name + ': ' + value);
  args.push(url);
  const { stdout } = await run('curl', args, { timeout: 65000, maxBuffer: 6_000_000, encoding: 'utf8' });
  const split = stdout.lastIndexOf('\n');
  const status = Number(stdout.slice(split + 1));
  if (split < 0 || !/^\d{3}$/.test(stdout.slice(split + 1))) throw new Error('Invalid RSS HTTP response');
  return { ok: status >= 200 && status < 300, status, text: async () => stdout.slice(0, split) };
}
