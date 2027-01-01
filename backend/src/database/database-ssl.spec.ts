import { getDatabaseSsl } from './database-ssl';

describe('getDatabaseSsl', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.DB_SSL;
    delete process.env.DB_SSL_CA;
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('keeps the local connection without TLS', () => {
    expect(getDatabaseSsl()).toBeUndefined();

    process.env.DB_SSL = 'false';
    expect(getDatabaseSsl()).toBeUndefined();
  });

  it('checks the certificate and the host name of a cloud server', () => {
    process.env.DB_SSL = 'true';
    process.env.DB_SSL_CA = '';

    expect(getDatabaseSsl()).toEqual({
      rejectUnauthorized: true,
      verifyIdentity: true,
      ca: undefined,
    });
  });

  it('uses the certificate authority of the cloud provider', () => {
    process.env.DB_SSL = 'true';
    process.env.DB_SSL_CA = '-----BEGIN CERTIFICATE-----';

    expect(getDatabaseSsl()).toMatchObject({
      ca: '-----BEGIN CERTIFICATE-----',
    });
  });
});
