<img src="public/mohammed.webp" align="right" width="165" alt="Marble portrait of Mohammed wearing orange headphones">

# Living Canvas
**Mohammed Fakir · Data Scientist & AI Engineer**

I built this interactive portfolio so visitors can trace a skill back to the work behind it. Press a key on the toolkit to find a project, spin the career reel to explore a role, or ask MF. RADIO a question in your own words.

[Live portfolio](https://mohammed-fakir.vercel.app/) · [CV](public/cv.pdf) · [Project data](src/data.ts) · [Experience](src/roles.json) · [Assistant evaluations](tests/radio-cases.mjs)

<br clear="right">

[![Living Canvas homepage](public/portfolio-preview.png)](https://mohammed-fakir.vercel.app/)

## Explore the portfolio

| Scene | Try it |
| --- | --- |
| Home | Pull the orange headphone to start the music and watch the wireframe respond. |
| Projects | Rotate the 3D collection with a drag, swipe or arrow key. Open a box for screenshots and technical details. |
| About | Slide between the human portrait and marble sculpture. |
| Toolkit | Turn the dial to change skill groups. Press a key to see where I used that technology. |
| Experience | Scrub the film reel to compare my full-stack and data science internships at Dislog Group. |
| Certifications | Browse the numbered tabs to inspect a credential. |
| Contact | Write a letter or use the direct contact links. |

The frontend uses React, TypeScript and Vite. CSS transforms position the project boxes in 3D. Canvas draws the chrome tracks. Project URLs can be shared directly.

## MF. RADIO

Try asking **“What did Mohammed do at Dislog?”** Then ask **“Which tools did he use in the second internship?”** The distinction matters. The 2024 role involved a debt collection application. The 2026 role involved a sales warehouse, customer segmentation and churn prediction.

1. [Knowledge](src/radio/knowledge.ts) turns portfolio records into evidence cards with stable IDs and approved destinations.
2. [Retrieval](worker/retrieve.ts) combines keyword matches, vector similarity and recent conversation context. Matching by words still works when embeddings are unavailable.
3. [Generation](worker/engine.ts) uses a provider fallback chain and checks returned evidence IDs. The interface resolves links from local data.
4. The [offline guide](src/radio/portfolio.ts) keeps the site useful without provider keys. Live questions may be sent to multiple providers.

## Run locally

Use Node.js 24 and npm. The default experience needs no API keys.

```sh
npm ci
npm run dev
```

Open the URL printed by Vite. To exercise the optional Cloudflare Worker, copy `worker/.dev.vars.example` to `worker/.dev.vars`, configure provider keys, set a random `QUOTA_SECRET` and enable `RADIO_ENABLED=true`. Run `npm run radio:db` once, then start `npm run radio:worker` and `npm run dev:radio` in separate terminals. Open http://127.0.0.1:5277.

| Command | Purpose |
| --- | --- |
| `npm run test:radio` | Check conversation handling, evidence validation and provider fallback. |
| `npm run radio:eval` | Compare retrieval strategies using recorded query vectors. This measures evidence selection, not the factual accuracy of generated prose. |
| `npm run radio:index` | Refresh the embedding index after changing portfolio facts. Requires a Gemini key and uses provider quota. |
| `npm run build` | Type-check and build the frontend into `dist/`. |

## Hosting

The portfolio uses Vercel for the frontend and a Cloudflare Worker for MF. RADIO. The Worker uses Cloudflare D1 to enforce a limit of 15 requests per IP per UTC hour and 200 across all visitors per UTC day. The checked-in configuration defaults to disabled. Production needs its own D1 database, migrations, allowed origin, Worker secrets and an explicit RADIO_ENABLED=true override. Only the public endpoint belongs in `VITE_RADIO_URL`. Keep all provider credentials on the Worker.

The included contact handler targets Cloudflare Pages Functions. Vercel needs a compatible endpoint configured through `VITE_CONTACT_ENDPOINT`. Without one, the form opens an email draft.

## Copyright

© 2026 Mohammed Fakir. All rights reserved. See the [copyright notice](COPYRIGHT.md) and [toolkit icon license](public/toolkit/icons/LICENSE.txt).
