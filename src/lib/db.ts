import { PrismaClient } from '@prisma/client'

// Singleton pattern with proper cleanup
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

// Always create a fresh client to pick up schema changes
const createPrismaClient = () => {
  return new PrismaClient({
    log: ['query'],
  })
}

// In development, we want to reuse the client but need to handle schema changes
// In production, we always reuse
export const db = process.env.NODE_ENV === 'production' 
  ? (globalForPrisma.prisma ?? createPrismaClient())
  : createPrismaClient()

if (process.env.NODE_ENV === 'production') {
  globalForPrisma.prisma = db
}
