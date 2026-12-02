import { compareVersions, fetchLatestRelease, isNewer, UpdateError } from '@/features/updates/github';

const release = (tag: string, assets = [{ name: 'quacky-1.2.0.apk', browser_download_url: 'https://x/a.apk', size: 10, content_type: 'application/vnd.android.package-archive' }]) => ({
  tag_name: tag,
  body: '## What’s new\n- Faster',
  draft: false,
  prerelease: false,
  assets,
});

const fakeFetch = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  (async () =>
    ({
      status,
      ok: status >= 200 && status < 300,
      headers: { get: (k: string) => headers[k] ?? null },
      json: async () => body,
    }) as unknown as Response) as typeof fetch;

describe('version comparison', () => {
  test('compares numerically, not as text', () => {
    expect(compareVersions('v1.10.0', '1.9.9')).toBeGreaterThan(0);
    expect(compareVersions('v1.2.3', '1.2.3')).toBe(0);
    expect(compareVersions('v2.0.0', '10.0.0')).toBeLessThan(0);
  });

  test('only a strictly newer, well-formed tag is an update', () => {
    expect(isNewer('v1.0.1', '1.0.0')).toBe(true);
    expect(isNewer('v1.0.0', '1.0.0')).toBe(false);
    expect(isNewer('v0.9.0', '1.0.0')).toBe(false);
    expect(isNewer('nightly', '1.0.0')).toBe(false);
    expect(isNewer('v1.0.1', null)).toBe(false);
  });
});

describe('fetching the latest release', () => {
  test('returns the version, notes and APK', async () => {
    const r = await fetchLatestRelease('o', 'r', fakeFetch(200, release('v1.2.0')));
    expect(r).toMatchObject({ version: '1.2.0', apkUrl: 'https://x/a.apk', notes: '## What’s new\n- Faster' });
  });

  test.each([
    ['a release without an APK', fakeFetch(200, release('v1.2.0', [])), 'noApk'],
    ['no releases', fakeFetch(404, {}), 'noRelease'],
    ['rate limited', fakeFetch(403, {}, { 'x-ratelimit-reset': String(Math.floor(Date.now() / 1000) + 600) }), 'rateLimited'],
    ['offline', (async () => { throw new TypeError('Network request failed'); }) as typeof fetch, 'offline'],
    ['not configured', fakeFetch(200, {}), 'notConfigured'],
  ])('%s gives a friendly error', async (name, f, kind) => {
    const owner = name === 'not configured' ? 'your-github-user' : 'o';
    const err = await fetchLatestRelease(owner, 'r', f).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(UpdateError);
    expect((err as UpdateError).kind).toBe(kind);
  });
});
