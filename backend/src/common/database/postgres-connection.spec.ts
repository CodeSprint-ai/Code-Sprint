import { postgresConnectionOptions } from './postgres-connection';

// Inspect the actual locked pg driver's parsed options, without any network.
const { Client } = require('pg');

describe('PostgreSQL connection policy', () => {
  const remote = 'postgresql://demo:sample%40password@db.example.test/db';
  it.each(['', '?sslmode=require', '?sslmode=disable', '?sslmode=no-verify', '?ssl=false&uselibpqcompat=true'])(
    'enforces verified TLS for remote URLs (%s)',
    (query) => {
      const { url, ssl } = postgresConnectionOptions(remote + query, 'development');
      expect(ssl).toEqual({ rejectUnauthorized: true });
      expect(new URL(url).password).toBe('sample%40password');
      const params = new Client({ connectionString: url, ssl }).connectionParameters;
      expect(params.ssl).toEqual({ rejectUnauthorized: true });
      expect(params.host).toBe('db.example.test');
    },
  );

  it.each(['localhost', '127.0.0.1', '[::1]'])('permits loopback development only (%s)', (host) => {
    const url = `postgres://demo:sample@${host}/db`;
    expect(postgresConnectionOptions(url, 'development').ssl).toBe(false);
    expect(postgresConnectionOptions(url + '?sslmode=disable', 'production').ssl).toEqual({ rejectUnauthorized: true });
    expect(postgresConnectionOptions(url + '?sslmode=require', 'development').ssl).toEqual({ rejectUnauthorized: true });
  });

  it('preserves unrelated connection-string options', () => {
    const { url } = postgresConnectionOptions(remote + '?application_name=codesprint&channel_binding=require', 'production');
    expect(new URL(url).searchParams.get('application_name')).toBe('codesprint');
    expect(new URL(url).searchParams.get('channel_binding')).toBe('require');
  });

  it('does not echo invalid connection URLs', () => {
    expect(() => postgresConnectionOptions('invalid-synthetic-secret')).toThrow(
      'DATABASE_URL must be a valid PostgreSQL connection URL',
    );
  });
});
