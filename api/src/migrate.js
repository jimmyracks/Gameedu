import { readdir, readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { getDb } from './config/db.js'

const migrationDirectory = join(dirname(fileURLToPath(import.meta.url)), '..', 'migrations')
const database = getDb()

try {
  await database.execute(
    `CREATE TABLE IF NOT EXISTS schema_migrations (
       id INT UNSIGNED NOT NULL AUTO_INCREMENT,
       filename VARCHAR(255) NOT NULL,
       applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
       PRIMARY KEY (id),
       UNIQUE KEY uq_schema_migrations_filename (filename)
     ) ENGINE=InnoDB`,
  )

  const files = (await readdir(migrationDirectory))
    .filter((file) => file.endsWith('.sql'))
    .sort()

  for (const filename of files) {
    const [applied] = await database.execute(
      'SELECT id FROM schema_migrations WHERE filename = ? LIMIT 1',
      [filename],
    )
    if (applied.length) continue

    const source = await readFile(join(migrationDirectory, filename), 'utf8')
    for (const statement of source.split(';').map((part) => part.trim()).filter(Boolean)) {
      await database.execute(statement)
    }
    await database.execute('INSERT INTO schema_migrations (filename) VALUES (?)', [filename])
    console.log(`Applied migration ${filename}.`)
  }
} finally {
  await database.end()
}
