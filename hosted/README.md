# DocLens for the web

[Open the public demo](https://doclens-pv19.cheerfulrobin32.chatgpt.site) and tap **Try a sample document**. Press the send button, then open a numbered citation to inspect the passage.

This folder contains the React frontend and server logic used for the public demo, with a portable build script for independent hosting. The public demo and a personal deployment are separate. A GitHub push alone does not update the running site.

## What runs where

- The browser reads text-based PDFs with PDF.js, DOCX with fflate and DOMParser, and TXT with the File API. It preserves PDF page numbers and splits text into overlapping 160-word passages.
- **Keyword** retrieval uses BM25-style ranking. **Semantic** loads MiniLM on demand with Transformers.js, then uses cosine similarity on up to 40 keyword-ranked candidates. If the model cannot load, DocLens labels the fallback and switches that result to keyword search. The first semantic search can download tens of megabytes.
- With **Groq · Cloud** selected, the app sends the question and up to four excerpts to the Worker. These can include the entire contents of a short file. For broad questions the app may sample excerpts from across the files. The Worker calls Groq and checks citation numbers. Always verify the answer against the displayed text.
- **Settings → Search only** keeps document text on the device. Model downloads may still require a network connection. The last 15 questions and excerpts stay in the tab’s session storage. Documents and history do not sync across devices.
- The Worker uses two shared D1 counters for up to five generation attempts per minute and 60 per UTC day. Search still works when the limit is reached. The application does not write prompts, files or answers to D1. Public use can consume the owner's API quota. Set provider spending limits before increasing these caps.

## Run locally

Use Node.js 24 and npm. From this directory run:

```sh
npm ci --ignore-scripts
npm test
npm run build
npm run dev
```

Vite development mode runs browser search only. To test server generation, use the Worker setup below. For the separate FastAPI and FAISS implementation, see the [root README](../README.md).

## Host your own copy on Cloudflare

1. Build the app as above. In this folder, copy `wrangler.example.jsonc` to `wrangler.jsonc`. Choose an available Worker name.
2. Sign in with `npx wrangler@4 login` and create a counter database with `npx wrangler@4 d1 create doclens-usage`. Put its database ID in the local config, keeping the binding named `DB`.
3. Apply the schema with `npx wrangler@4 d1 migrations apply doclens-usage --remote`.
4. Run `npx wrangler@4 deploy`. Search works without a Groq key.
5. Run `npx wrangler@4 secret put GROQ_API_KEY` and paste a fresh key at the private prompt. Refresh the site. Never put keys in Vite variables, Git or application source.
6. Test the sample question. The evidence should support both acceleration and angular velocity. Inspect `/config` for a boolean indicating whether the key and counter binding are configured.

See the official guides for [Worker assets](https://developers.cloudflare.com/workers/static-assets/binding/), [D1](https://developers.cloudflare.com/d1/get-started/) and [Worker secrets](https://developers.cloudflare.com/workers/configuration/secrets/).
