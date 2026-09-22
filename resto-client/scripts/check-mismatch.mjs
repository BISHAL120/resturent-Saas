import { PrismaClient } from "@prisma/client"
const p = new PrismaClient()
const cols = await p.$queryRaw`
  SELECT table_name, column_name
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND ((table_name ILIKE 'organization' AND column_name = 'logo')
      OR (table_name ILIKE 'invitation' AND column_name = 'createdAt'))
  ORDER BY table_name, column_name
`
console.log(JSON.stringify(cols, null, 2))
await p.$disconnect()
