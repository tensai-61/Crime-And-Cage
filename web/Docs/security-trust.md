# Crime and Cage: client IP trust assumption (N5, v0.0.5)

`clientIp()` in `web/src/server/server.ts` is the only place the server decides a client's IP. Rate limits and Local-lobby grouping both use it.

- **On Render (env `RENDER` set by Render itself):** trust `cf-connecting-ip`, then `true-client-ip`, then the **rightmost** `X-Forwarded-For` entry.
- **Anywhere else (desktop exe, LAN, tests):** only the socket address; all proxy headers are ignored.

## Assumption
The live service (`crime-and-cage-live.onrender.com`) is reachable **only** through Render's edge (Cloudflare in front of the Render proxy). Render services have no public direct-IP access.

- Cloudflare rejects a request whose client sets `cf-connecting-ip` itself (HTTP 403, "error code: 1000"), and otherwise writes the real client IP into it.
- Render's proxy appends the client address as the last `X-Forwarded-For` entry, so left entries (client-controlled) are never used.

Live check on 2026-12-06 (v0.0.5, deploy `dep-dcanpue7bikc73d59t1g`): after 6 wrong logins → 429; spoofed `cf-connecting-ip` → 403 at Cloudflare; spoofed `true-client-ip` / `X-Forwarded-For` (single and multi-entry) → still 429.

## If this changes
If the game is hosted behind another proxy/CDN, or anywhere `RENDER` is set without Render's edge in front, header trust can be spoofed and rate limits bypassed. Update `clientIp()` to trust only that environment's verified header, and re-run the spoof test.
