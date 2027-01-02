/**
 * Keep Nest's runtime and the TypeORM migration CLI on the same TLS policy.
 * pg's connection-string SSL parameters can override the explicit ssl option,
 * so remove insecure selectors before passing the URL to the driver.
 */
export function postgresConnectionOptions(
  databaseUrl: string | undefined,
  nodeEnv = process.env.NODE_ENV,
): { url: string; ssl: false | { rejectUnauthorized: true } } {
  let url: URL;
  try {
    if (!databaseUrl) throw new Error();
    url = new URL(databaseUrl);
    if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname) {
      throw new Error();
    }
  } catch {
    // Do not include the URL (which contains credentials) in error messages.
    throw new Error('DATABASE_URL must be a valid PostgreSQL connection URL');
  }

  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  const sslMode = url.searchParams.get('sslmode');
  const sslSwitch = url.searchParams.get('ssl');
  const customCertificate = ['sslrootcert', 'sslcert', 'sslkey'].some(
    (key) => url.searchParams.has(key),
  );
  const tlsRequested =
    customCertificate ||
    (sslMode !== null && sslMode !== 'disable') ||
    (sslSwitch !== null && sslSwitch !== 'false' && sslSwitch !== '0');
  const useTls = nodeEnv === 'production' || !loopback || tlsRequested;

  url.searchParams.delete('sslmode');
  url.searchParams.delete('ssl');
  url.searchParams.delete('uselibpqcompat');

  if (!useTls) {
    return { url: url.toString(), ssl: false };
  }

  if (process.env.NODE_TLS_REJECT_UNAUTHORIZED === '0') {
    throw new Error('Database TLS certificate verification must not be disabled');
  }

  // With explicit certificate files, pg loads them from the URL; verify-full
  // ensures both certificate and hostname verification in that path.
  if (customCertificate) {
    url.searchParams.set('sslmode', 'verify-full');
  }

  return { url: url.toString(), ssl: { rejectUnauthorized: true } };
}
