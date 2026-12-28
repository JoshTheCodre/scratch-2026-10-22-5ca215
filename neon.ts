// Neon services for every branch of the house4rent project. Apply with `npm run neon:deploy`.
import { defineConfig } from '@neon/config/v1'

export default defineConfig({
  auth: true,
  functions: {
    api: {
      name: 'House4Rent API',
      source: 'api/index.ts',
      env: {
        // Browser origins allowed to call the API (CORS).
        ALLOWED_ORIGINS: 'http://localhost:5173,https://house4rent-hazel.vercel.app',
      },
    },
  },
})
