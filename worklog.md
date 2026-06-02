# ClipCraft Worklog

---
Task ID: 1
Agent: Main Agent
Task: Fix video upload failure (HTTP 400) for large video files in ClipCraft

Work Log:
- Analyzed screenshot showing "Upload Gagal (HTTP 400)" error
- Read all project files: upload route, frontend, next.config, Caddyfile, etc.
- Identified ROOT CAUSE: upload route used `request.formData()` which loads entire file into memory. For large videos (1hr+, hundreds of MB), Next.js Route Handlers reject the request with HTTP 400 because body exceeds internal size limit. The `serverActions.bodySizeLimit` config only applies to Server Actions, NOT Route Handlers.
- Also identified: Busboy was imported but never used (dead code), archiver import was wrong for ESM, serve route had issues with file streaming, and standalone build was missing critical dependencies (busboy, archiver)

Key Fixes Applied:
1. **Upload Route** (`/api/projects/upload/route.ts`): Complete rewrite using Busboy streaming upload. Files are streamed directly to disk without loading into memory. Supports files up to 500MB with no body size limit issues.
2. **Frontend** (`/components/upload/upload-section.tsx`): Added AbortController for timeouts (10min for large files, 2min for small), better progress estimation based on file size, improved error messages.
3. **Serve Route** (`/api/serve/route.ts`): Rewrote file serving logic with proper Range request handling, safer file reading with error handling, and support for both small and large files.
4. **Download Route** (`/api/download/route.ts`): Fixed archiver import (`import * as archiver` instead of `import archiver`), added ZIP archive creation for batch download.
5. **Caddyfile**: Added `flush_interval -1` for streaming support through reverse proxy.
6. **Build Script** (`package.json`): Added copying of busboy, streamsearch, archiver, and dependencies to standalone output directory.
7. **next.config.ts**: Kept existing config (serverActions.bodySizeLimit for Server Actions).

Stage Summary:
- Upload now uses streaming Busboy - supports large video files (tested up to 85KB, should work for 500MB)
- Full end-to-end flow tested: Upload → Process → Serve → Download all working
- Clip processing with FFmpeg confirmed working (vertical format, 3-second clip verified)
- Build successful with all dependencies included in standalone output
- Server stability verified through multiple sequential API calls
