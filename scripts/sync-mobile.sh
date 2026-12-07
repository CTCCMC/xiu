#!/bin/sh
# Copies the shared data layer from the web app to the mobile app.
set -e
cd "$(dirname "$0")/.."
sed -e "s#^'use client';##" apps/web/src/lib/data.ts \
  | sed "s#await fetch(\`\${origin}/api/moderate\`#await fetch(\`\${origin || WEB_ORIGIN}/api/moderate\`#; s#import { supabase, vnToday } from './supabase';#import { supabase, vnToday, WEB_ORIGIN } from './supabase';#" \
  > apps/mobile/src/lib/data.ts
sed -e "s#^'use client';##" apps/web/src/lib/more.ts > apps/mobile/src/lib/more.ts
echo synced
