import { getDatabaseSecurity } from './database-security';

describe('getDatabaseSecurity', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv, DB_HOST: 'localhost', DB_SSL: 'false' };
    delete process.env.DB_SSL_CA;
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it.each(['localhost', '127.0.0.1'])(
    'allows a password login without TLS on %s',
    (host) => {
      process.env.DB_HOST = host;

      expect(getDatabaseSecurity()).toEqual({
        extra: { allowPublicKeyRetrieval: true },
      });
    },
  );

  it('does not trust the key of another server without TLS', () => {
    process.env.DB_HOST = 'mysql.example.com';

    expect(getDatabaseSecurity()).toEqual({
      extra: { allowPublicKeyRetrieval: false },
    });
  });

  it('checks the certificate and the host name of a cloud server', () => {
    process.env.DB_SSL = 'true';
    process.env.DB_SSL_CA = '';

    expect(getDatabaseSecurity()).toEqual({
      ssl: { rejectUnauthorized: true, verifyIdentity: true, ca: undefined },
    });
  });

  it('uses the certificate authority of the cloud provider', () => {
    process.env.DB_SSL = 'true';
    process.env.DB_SSL_CA = '-----BEGIN CERTIFICATE-----';

    expect(getDatabaseSecurity()).toMatchObject({
      ssl: { ca: '-----BEGIN CERTIFICATE-----' },
    });
  });
});
