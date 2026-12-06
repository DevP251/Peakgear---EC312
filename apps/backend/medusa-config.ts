import { loadEnv, defineConfig } from '@medusajs/framework/utils'

loadEnv(process.env.NODE_ENV || 'development', process.cwd())

const databaseDriverOptions = {
  ssl: { rejectUnauthorized: false },
  connectionTimeoutMillis: 15000,
  ...(process.env.DATABASE_EXTRA ? JSON.parse(process.env.DATABASE_EXTRA) : {}),
}

module.exports = defineConfig({
  projectConfig: {
    databaseUrl: process.env.DIRECT_URL || process.env.DATABASE_URL,
    databaseDriverOptions,
    http: {
      storeCors: process.env.STORE_CORS!,
      adminCors: process.env.ADMIN_CORS!,
      authCors: process.env.AUTH_CORS!,
      jwtSecret: process.env.JWT_SECRET,
      cookieSecret: process.env.COOKIE_SECRET,
    }
  }
})
