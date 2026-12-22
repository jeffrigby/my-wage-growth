import { defineConfig } from 'vitest/config'

// Run in a US time zone: calendar-day bugs don't show up in UTC.
process.env.TZ = 'America/New_York'

export default defineConfig({
  test: { environment: 'node' },
})
