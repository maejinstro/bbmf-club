import { DataSource } from 'typeorm';
import * as dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { databaseConnection } from '../config/runtime.js';

dotenv.config();

export const AppDataSource = new DataSource({
  type: 'postgres',
  ...databaseConnection(process.env),
  synchronize: false,
  logging: false,
  entities: [fileURLToPath(new URL('../entities/*.js', import.meta.url)).replace(/\\/g, '/')],
  migrations: [fileURLToPath(new URL('../migrations/*.js', import.meta.url)).replace(/\\/g, '/')],
  subscribers: [],
});
