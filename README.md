# LitePublic

LitePublic turns public-service and education webpages into compact, readable versions for slow networks and low-end devices. It removes scripts, trackers, decorative media, and excessive styling while preserving essential text, links, tables, and forms.

> 인터넷이 느려도 공공서비스는 멈추지 않게.

## What the MVP does

- Fetches public HTTP/HTTPS pages with redirect-by-redirect SSRF validation and DNS pinning
- Decodes UTF-8 as well as legacy EUC-KR/CP949 Korean webpages
- Removes JavaScript, trackers, external styles, iframes, and media
- Preserves text, semantic structure, links, tables, labels, and forms
- Estimates original transfer size by probing resource `Content-Length` headers
- Compares payload, request count, slow-3G load time, and accessibility signals
- Previews and downloads a self-contained, offline-friendly HTML document

## Digital Inclusion Score

The score is intentionally transparent rather than a black box:

| Component | Weight | Meaning |
| --- | ---: | --- |
| Payload reduction | 30% | Reduction from the measured original payload |
| Request reduction | 20% | Reduction in network request count |
| Low-bandwidth readiness | 25% | Whether the output fits within a 100 KB target |
| Accessibility | 25% | Language, title, landmarks, headings, image alternatives, and form labels |

Load time is an estimate based on a slow-3G profile (187.5 KB/s, 300 ms round-trip, four parallel requests). If some servers do not expose `Content-Length`, the UI clearly labels the original payload as a lower-bound estimate.

## Local development

Requires Node.js 20 or newer.

When running inside Codex on macOS, use the included bootstrap script. It automatically finds the bundled Node.js and pnpm runtimes:

```bash
./dev.sh
```

For a regular development environment, install Node.js and pnpm and then run:

```bash
corepack enable
pnpm install
pnpm dev
```

Open <http://127.0.0.1:3100>.

Run the verification suite:

```bash
pnpm check
pnpm test
```

Or run the production container:

```bash
docker build -t litepublic .
docker run --rm -p 3100:3100 litepublic
```

## Architecture

```text
Browser UI
   │ POST /api/analyze
   ▼
URL policy ── DNS resolution + public-IP validation + pinned connection
   │
   ▼
HTML fetcher ── redirects, compression, charset decoding, size limit
   │
   ├── resource inventory + bounded HEAD probes
   ├── accessibility and network metrics
   └── allowlist sanitizer + standalone HTML generator
                         │
                         ▼
              comparison + preview + download
```

## Safety

LitePublic only accepts public HTTP/HTTPS targets on standard ports. Private, loopback, link-local, reserved, and metadata-network addresses are blocked. DNS results are validated and pinned to the outbound connection, and every redirect is checked again. Analysis requests are size- and rate-limited.

Generated previews run inside a sandboxed iframe without script permission. Downloaded pages contain no executable JavaScript, but preserved forms can still submit to their original public endpoint.

## Current limitations

- Pages whose essential content is rendered only by JavaScript may have little server-rendered text to preserve.
- Login-protected pages and flows requiring an existing browser session are not supported.
- Resource sizes without a usable `Content-Length` header are excluded from the byte estimate.
- The accessibility score is a lightweight signal check, not a WCAG conformance audit.

## License

MIT
