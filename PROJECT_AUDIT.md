# PROJECT AUDIT — SpecPage Studio

**Last Updated:** 2026-12-02 (v2.1 Comprehensive Upgrade)
**Repository:** `https://github.com/phuonggcoder/NS`
**Production Target:** `https://specpage-studio.onrender.com/`
**Methodology:** Spec-Driven Development (`speckit.org`) aligned with `.specify/memory/constitution.md`

---

## 1. Current Architecture (v2.1)

### 1.1 Frontend (`src/`)
- **Stack:** React 19.1, TypeScript 5.8, Vite 6.2, `lucide-react` icons, `qrcode`.
- **State & Spec Model:** `LandingPageSpec` (`src/types/spec.ts`) drives all rendering as a pure declarative spec. `StudioApp.tsx` maintains a 40-step undo/redo history and syncs edits incrementally via `PATCH /api/projects` (plus `PUT /api/projects` for collection changes) with `beforeunload` dirty-state protection.
- **Renderer (`src/renderer/`):** `LandingPage.tsx` renders **16 section types** (`navbar`, `hero`, `logos`, `stats`, `about`, `products`, `gallery`, `features`, `process`, `video`, `pricing`, `testimonials`, `faq`, `cta`, `contact`, `footer`) with **section background patterns** (`dots`, `grid`, `mesh`), CSS Container Queries (`container-type: inline-size; container-name: lp;`) and **9 Theme Presets** (including `aurora-saas`, `luxury-gold`, `nordic-minimal`).
- **Code-Splitting & Media:** Heavy Studio modules (`StudioApp`, `AuthGate`, `DigitalMenuPage`, `DigitalMenuEditor`, `AiAssistantPanel`, `AnalyticsDrawer`, `OrdersDrawer`, `ProjectsDrawer`, `VersionHistoryDrawer`, `SeoPanel`, `SpecModal`) are lazy-loaded via `React.lazy`. Uploaded images are compressed to `image/webp` in `src/utils/imageUpload.ts`.
- **Static Exporter (`src/exporter/exportHtml.ts`):** Uses `react-dom/server` (`renderToStaticMarkup`) + inlined `landing.css` + vanilla JS runtime (`buildStandaloneScript`).

### 1.2 Backend (`server*.mjs`)
- **Runtime:** Zero-dependency Node 22 ESM HTTP server (`server.mjs`), also mounted as Vite dev/preview middleware in `vite.config.ts`.
- **API Router (`server-api.mjs`):** Handles `/api/health`, `/api/public/site`, `/api/public/menu`, `/api/public/review`, `/api/auth/*`, `/api/projects` (`GET`/`PUT`/`PATCH`), `/api/themes`, `/api/versions`, `/api/clients`, `/api/publish`, `/api/ai/*`, `/api/feedback`, `/api/orders` (`GET`/`POST`/`PATCH`/`DELETE`), `/api/settings/notifications`, and `/api/analytics/*`.
- **Concurrency & Reliability (`server-store.mjs`):** `storeGetStrict`, `backupStoreSnapshot`, and in-process `withKeyLock` preventing Read-Modify-Write race conditions on orders, feedback, analytics, versions, and AI brand memory.
- **Notifications & Dynamic SEO (`server-notify.mjs`, `server-seo-html.mjs`):** Real-time Telegram Bot & Webhook notifications on new orders/leads/feedback (with SSRF URL validation) and server-side dynamic Open Graph / `<title>` injection for `/menu/:slug` and `/?mode=live&slug=...`.
- **Authentication (`server-auth.mjs`):** Single admin password (`ADMIN_PASSWORD` env var or scrypt-hashed `admin_auth` in KV), HMAC-SHA256 signed `HttpOnly`, `SameSite=Lax` cookie, `verifySameOrigin` CSRF guard, rate limiting, and security headers.

---

## 2. Resolved Items from Phase 1 & v2.1
- All Phase 1 items (`Digital Menu & QR`, `Custom Saved Themes`, `7 Industry Templates`, `Server-Side AI Proxy & Brand Memory`, `Version History`, `Token-Protected Review`, `SEO & Privacy Analytics`, `Automated Tests`) are implemented and verified.
- v2.1 resolved: Read-Modify-Write race conditions (`withKeyLock`), PNG-to-WebP compression, `PATCH /api/projects` incremental sync, `React.lazy` bundle splitting, dynamic OG meta tags for `/menu/:slug`, Order status workflow + CSV export + Telegram/Webhook notifications, 3 new design sections + background patterns + 3 new theme presets, and GitHub Actions CI.

---

## 3. Future Roadmap (Phase 3+)
1. **Multi-Tenant / Role-Based Access Control (RBAC):** Separate Agency Admin vs Shop Owner accounts so F&B owners can toggle sold-out items and manage orders for their own slug only.
2. **External Object Storage (Cloudflare R2 / S3 / Supabase Storage):** Move uploaded media out of inline WebP data URLs when catalogs grow beyond hundreds of images.
3. **Distributed Rate Limiting & Locking:** Replace in-memory `rateLimit` and `withKeyLock` with Upstash Redis atomic operations when scaling beyond 1 Node instance.
4. **Custom Domains & VietQR Dynamic Payment:** Per-client CNAME routing and dynamic VietQR generation in `/menu/:slug` checkout.
