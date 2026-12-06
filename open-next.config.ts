import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// Every page reads live game data from Supabase, so no incremental (ISR) cache
// is configured. That avoids needing an R2 bucket. Add one later if static
// pages with revalidation are introduced: https://opennext.js.org/cloudflare/caching
export default defineCloudflareConfig({});
