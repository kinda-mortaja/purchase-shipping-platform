import { databaseTimezone } from './database-timezone';

describe('databaseTimezone', () => {
  it('reads and writes dates in UTC', () => {
    expect(databaseTimezone.timezone).toBe('Z');
  });

  it('switches every new connection to UTC', () => {
    const pool = databaseTimezone.driver.createPool({});
    const connection = { query: jest.fn() };

    pool.emit('connection', connection);

    expect(connection.query).toHaveBeenCalledWith("SET time_zone = '+00:00'");
  });
});
