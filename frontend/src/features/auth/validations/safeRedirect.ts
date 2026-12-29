/** Never pass user-controlled scheme, hostname or protocol-relative URLs to router.push. */
export function safeRedirect(value: string | null): string {
  if (!value || !value.startsWith('/') || value.startsWith('//') ||
      /[\\\u0000-\u001f\u007f]/.test(value)) return '/dashboard';
  try {
    const parsed = new URL(value, 'https://codesprint.local');
    if (parsed.origin !== 'https://codesprint.local' || parsed.pathname.startsWith('//')) return '/dashboard';
    return parsed.pathname + parsed.search + parsed.hash;
  } catch {
    return '/dashboard';
  }
}
