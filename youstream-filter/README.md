# YouStream — Stand-Up Only

This optional filter forwards the original YouStream JSON stream response, not the videos. It uses the daily generated `docs/youstream-allowlist.json` to decide whether a requested movie or show belongs to the published Stand-Up Comedy catalog. It also reads the live Movie Central and Beyond catalog from GitHub and excludes shared movie IDs (both TMDB and matching IMDb IDs). Movies without a reliable TMDB mapping are withheld conservatively. Neither Movie Central nor Beyond is modified. Native YouTube preview cards are handled by the existing Stand-Up addon.

## Deploy as a Cloudflare Worker

1. Create a Worker in your own Cloudflare account (Workers & Pages > Create > Worker).
2. Edit its code: replace the default JavaScript with all of `worker.mjs` from this folder. Deploy.
3. In Worker Settings > Variables and Secrets, add two **secrets**:
   - `YOUSTREAM_MANIFEST_URL`: the original configured YouStream installation URL ending in /manifest.json. Keep it private.
   - `ACCESS_TOKEN`: a long random URL-safe password (at least 24 characters).
4. Test the private URL: `https://YOUR-WORKER.YOUR-SUBDOMAIN.workers.dev/YOUR-ACCESS-TOKEN/manifest.json`. It should show the YouStream Stand-Up Only manifest. Do not share this URL.
5. The allowlist file must first be published by the regular Stand-Up catalog refresh workflow. If it is missing, the Worker deliberately fails closed.
6. Install the private Worker manifest in a test Nuvio profile, disable (do not uninstall yet) original YouStream, and compare a known stand-up title, a normal movie, and an unrelated TV episode. Confirm in-app and external YouTube options still behave as they did.
7. Only if satisfied, replace the old YouStream addon in other profiles. The original direct link remains a rollback option.

Do not commit either secret or paste the actual install URL into a public issue or chat. The Worker sends requests only to the fixed YouStream host, preserves stream objects unchanged, and blocks disallowed IDs before contacting YouStream. It advertises only permitted ID prefixes to help compatible clients skip it entirely. Nuvio may still show an empty provider tab depending on its version; the Worker cannot force that UI behavior. The list updates daily on GitHub Pages, with a 15-minute Worker cache. A client's cached manifest may need refreshing to recognize newly added IDs. Series are restricted by published show ID plus numeric episode coordinates. A title shared with Movie Central or Beyond is deliberately blocked globally, including within Stand-Up Comedy. Other collections are not checked. If either catalog cannot be loaded, the gate fails closed. The live catalog and allowlist are cached for 15 minutes; installed manifest caches may take longer to refresh.
