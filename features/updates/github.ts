/** Checks GitHub Releases for a newer APK (brief §7). Unauthenticated: 60 requests/hour. */

export interface Release {
  version: string;
  tag: string;
  notes: string;
  apkUrl: string;
  apkName: string;
  apkSize: number;
}

export type UpdateErrorKind = 'offline' | 'rateLimited' | 'noApk' | 'noRelease' | 'notConfigured' | 'unknown';

export class UpdateError extends Error {
  constructor(public kind: UpdateErrorKind, message: string) {
    super(message);
    this.name = 'UpdateError';
  }
}

const TAG_RE = /^v(\d+)\.(\d+)\.(\d+)$/;

/** Parses "1.2.3" or "v1.2.3" into numbers, or null. */
export function parseVersion(v: string | null | undefined): [number, number, number] | null {
  const m = (v ?? '').trim().replace(/^v?/, 'v').match(TAG_RE);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

/** Positive if a > b, negative if a < b, 0 if equal. */
export function compareVersions(a: string, b: string): number {
  const pa = parseVersion(a);
  const pb = parseVersion(b);
  if (!pa || !pb) return 0;
  for (let i = 0; i < 3; i++) {
    const d = pa[i]! - pb[i]!;
    if (d !== 0) return d;
  }
  return 0;
}

export function isNewer(latestTag: string, installed: string | null): boolean {
  if (!installed || !parseVersion(latestTag)) return false;
  return compareVersions(latestTag, installed) > 0;
}

interface GitHubRelease {
  tag_name: string;
  body: string | null;
  draft: boolean;
  prerelease: boolean;
  assets: { name: string; browser_download_url: string; size: number; content_type: string }[];
}

export function releaseFromGitHub(json: GitHubRelease): Release {
  const parsed = parseVersion(json.tag_name);
  if (!parsed) throw new UpdateError('noRelease', `The latest release tag (${json.tag_name}) isn’t a version like v1.2.3.`);
  const apk = json.assets.find((a) => a.name.toLowerCase().endsWith('.apk'));
  if (!apk) throw new UpdateError('noApk', 'The latest release doesn’t include an app file yet. Try again later.');
  return {
    version: parsed.join('.'),
    tag: json.tag_name,
    notes: json.body?.trim() ?? '',
    apkUrl: apk.browser_download_url,
    apkName: apk.name,
    apkSize: apk.size,
  };
}

export async function fetchLatestRelease(owner: string, repo: string, fetchImpl: typeof fetch = fetch): Promise<Release> {
  if (!owner || !repo || owner.startsWith('your-')) {
    throw new UpdateError('notConfigured', 'Updates aren’t set up in this build yet.');
  }
  let res: Response;
  try {
    res = await fetchImpl(`https://api.github.com/repos/${owner}/${repo}/releases/latest`, {
      headers: { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
    });
  } catch {
    throw new UpdateError('offline', 'No internet connection. Connect and try again.');
  }
  if (res.status === 404) throw new UpdateError('noRelease', 'No releases have been published yet.');
  if (res.status === 403 || res.status === 429) {
    const reset = Number(res.headers.get('x-ratelimit-reset'));
    const minutes = reset ? Math.max(1, Math.ceil((reset * 1000 - Date.now()) / 60_000)) : null;
    throw new UpdateError(
      'rateLimited',
      `Too many update checks from this network. Try again${minutes ? ` in ${minutes} min` : ' later'}.`,
    );
  }
  if (!res.ok) throw new UpdateError('unknown', `GitHub didn’t respond as expected (${res.status}). Try again later.`);
  return releaseFromGitHub((await res.json()) as GitHubRelease);
}
