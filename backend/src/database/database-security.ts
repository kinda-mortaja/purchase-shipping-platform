export function getDatabaseSecurity() {
  if (process.env.DB_SSL !== 'true') {
    const isLocal = ['localhost', '127.0.0.1'].includes(
      process.env.DB_HOST ?? '',
    );

    return { extra: { allowPublicKeyRetrieval: isLocal } };
  }

  return {
    ssl: {
      rejectUnauthorized: true,
      verifyIdentity: true,
      ca: process.env.DB_SSL_CA || undefined,
    },
  };
}
