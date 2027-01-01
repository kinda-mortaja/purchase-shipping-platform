export function getDatabaseSsl() {
  if (process.env.DB_SSL !== 'true') {
    return undefined;
  }

  return {
    rejectUnauthorized: true,
    verifyIdentity: true,
    ca: process.env.DB_SSL_CA || undefined,
  };
}
