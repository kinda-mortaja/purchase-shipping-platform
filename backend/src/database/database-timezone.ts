import { createPool, type Pool, type PoolOptions } from 'mysql2';

export const databaseTimezone = {
  timezone: 'Z',
  driver: {
    createPool(options: PoolOptions): Pool {
      const pool = createPool(options);

      pool.on('connection', (connection) => {
        connection.query("SET time_zone = '+00:00'");
      });

      return pool;
    },
  },
};
