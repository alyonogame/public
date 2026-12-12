export interface ServerBindConfig {
  port: number;
  host: string;
}

export const DEV_WATCH_IGNORED: string[] = [
  '**/.data/**',
  '**/.git/**',
  '**/dist/**',
  '**/.playwright-cli/**',
  '**/.aistudio/**',
  '**/public/assets/**',
  '**/aiStudioBrain.json',
  '**/staticData.json',
  '**/staticData.ts',
  '**/communityStaticReviews.json',
  '**/communityCatalogStats.json',
  '**/secureVault.ts',
  '**/public/sitemap*.xml*',
  '**/public/site.webmanifest',
  '**/*.log',
  '**/server_requests.log',
];

function readCliFlag(argv: string[], flagName: string): string {
  for (let i = 0; i < argv.length; i++) {
    const arg = String(argv[i] || '');
    if (arg === flagName && i + 1 < argv.length) {
      return String(argv[i + 1] || '').trim();
    }
    if (arg.startsWith(`${flagName}=`)) {
      return arg.slice(flagName.length + 1).trim();
    }
  }
  return '';
}

function parseValidPort(raw: string | undefined): number | null {
  if (!raw) return null;
  const n = Number(raw);
  if (Number.isInteger(n) && n > 0 && n <= 65535) {
    return n;
  }
  return null;
}

/**
 * Resolves the bind port & host for Express:
 * - Production: uses process.env.PORT (e.g. Cloud Run 8080) or falls back to 3000.
 * - Development: honors explicit --port CLI flag if provided (e.g. `--port 3000`),
 *   otherwise strictly defaults to 3000 (ignoring container nginx PORT=8080).
 */
export function resolveServerBindConfig(
  argv: string[] = process.argv.slice(2),
  env: Record<string, string | undefined> = process.env
): ServerBindConfig {
  const isProd = env.NODE_ENV === 'production';
  const cliPort = parseValidPort(readCliFlag(argv, '--port'));
  const envPort = parseValidPort(env.PORT);

  const port = isProd ? (envPort ?? cliPort ?? 3000) : (cliPort ?? 3000);
  const cliHost = readCliFlag(argv, '--host');
  const host = cliHost && cliHost !== 'true' ? cliHost : '0.0.0.0';

  return { port, host };
}
