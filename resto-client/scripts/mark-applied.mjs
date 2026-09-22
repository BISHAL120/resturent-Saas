import { PrismaClient } from "@prisma/client"

const p = new PrismaClient()
const rows = await p.$queryRaw`SELECT migration_name FROM _prisma_migrations ORDER BY migration_name`
console.log("Existing migrations in DB:")
for (const r of rows) console.log("  -", r.migration_name)

const exists = rows.some(r => r.migration_name === "20260922090000_better_auth_tables")
if (!exists) {
  // Compute checksum from the file
  const fs = await import("node:fs/promises")
  const path = "prisma/migrations/20260922090000_better_auth_tables/migration.sql"
  const sql = await fs.readFile(path, "utf8")
  // Quick checksum similar to prisma's
  const crypto = await import("node:crypto")
  const checksum = crypto.createHash("sha256").update(sql).digest("hex").slice(0, 40)

  await p.$executeRawUnsafe(
    `INSERT INTO "_prisma_migrations" ("id", "checksum", "finished_at", "migration_name", "logs", "rolled_back_at", "started_at", "applied_steps_count") VALUES (gen_random_uuid()::text, $1, NOW(), $2, NULL, NULL, NOW(), 1)`,
    checksum,
    "20260922090000_better_auth_tables",
  )
  console.log("Marked 20260922090000_better_auth_tables as applied.")
} else {
  console.log("Already marked applied.")
}

await p.$disconnect()
