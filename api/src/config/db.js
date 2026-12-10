import mysql from 'mysql2/promise'
import { getDatabaseConfig } from './env.js'

let pool

export function getDb() {
  if (!pool) {
    pool = mysql.createPool(getDatabaseConfig())
  }
  return pool
}
