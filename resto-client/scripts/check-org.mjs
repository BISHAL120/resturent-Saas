import { PrismaClient } from "@prisma/client"
const p = new PrismaClient()
const rows = await p.$queryRaw`SELECT column_name FROM information_schema.columns WHERE table_name = 'Organization' ORDER BY ordinal_position`
console.log(rows.map(r => r.column_name).join('\n'))
await p.$disconnect()
