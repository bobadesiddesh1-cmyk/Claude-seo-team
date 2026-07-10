# Claude SEO Team — Chrome Extension

A Chrome extension (Manifest V3) that puts a team of 5 specialist SEO agents in your browser toolbar, powered by the Claude API:

| Agent | What it does |
|---|---|
| ◎ Keyword Strategist | Finds & scores high-intent keyword opportunities |
| ◈ Competitor Analyst | Reverse-engineers competitor SEO and finds gaps |
| ◫ Content Brief Architect | Builds content briefs writers actually use |
| ◱ Technical Auditor | Runs on-page, schema, and site health audits |
| ◯ Link Builder | Prospects backlink targets and writes outreach |

An orchestrator reads your request and routes it to the right specialist(s) automatically.

## Build

```bash
npm install
npm run build
```

This produces a `dist/` folder containing the loadable extension (the `manifest.json` from `public/` is copied in automatically).

## Install in Chrome

1. Open `chrome://extensions`
2. Enable **Developer mode** (top right)
3. Click **Load unpacked** and select the `dist/` folder
4. Click the extension icon, paste your Anthropic API key (from [console.anthropic.com](https://console.anthropic.com)), and deploy the team

Your API key is stored locally in `chrome.storage.local` and is only ever sent to `api.anthropic.com`.

## Development

```bash
npm run dev
```

Runs the popup UI as a normal web page with hot reload (the API key falls back to `localStorage` in this mode). Rebuild with `npm run build` and click the reload icon on `chrome://extensions` to update the installed extension.
