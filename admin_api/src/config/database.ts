import mysql, { type PoolConnection } from 'mysql2/promise';
import { env } from './env';

export const db = mysql.createPool({
  host: env.DB_HOST,
  port: env.DB_PORT,
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  database: env.DB_NAME,
  connectionLimit: env.DB_CONNECTION_LIMIT,
  waitForConnections: true,
  namedPlaceholders: false,
  decimalNumbers: true,
  timezone: 'Z',
});

export type DbConnection = PoolConnection;

export async function withTransaction<T>(runner: (connection: DbConnection) => Promise<T>): Promise<T> {
  const connection = await db.getConnection();

  try {
    await connection.beginTransaction();
    const result = await runner(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}
