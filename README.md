# LitePublic

LitePublic turns public-service and education webpages into compact, readable versions for slow networks and low-end devices. It removes scripts, trackers, decorative media, and excessive styling while preserving essential text, links, tables, and forms.

## MVP goals

- Analyze any public HTTP/HTTPS webpage
- Generate a safe, readable lightweight version
- Compare transfer size, request count, and accessibility signals
- Produce a transparent Digital Inclusion Score
- Download a self-contained HTML file for offline use

## Local development

Requires Node.js 20 or newer.

```bash
npm install
npm run dev
```

Open <http://127.0.0.1:3000>.

## Safety

LitePublic only accepts public HTTP/HTTPS targets. Private, loopback, link-local, and metadata-network addresses are blocked to prevent server-side request forgery.

## License

MIT

