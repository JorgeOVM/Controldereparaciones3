import pkg from 'pg';
const { Pool } = pkg;

export const pool = new Pool({
  user: 'postgres',     // TU USUARIO DE PGADMIN
  host: 'localhost',
  database: 'car_repair_system', // tu BD creada
  password: '204126',
  port: 5432
});
