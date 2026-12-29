# MyPocket Reader

A modern web application for importing and exploring your Pocket articles and highlights after the service shutdown. This tool helps you preserve and browse your reading history with powerful filtering, search, and organization features.

Try MyPocket Reader now https://mypocketreader.vercel.app/

## Features

- **Import your data**: Upload your Pocket export ZIP, or CSV (articles) and JSON (highlights) files individually. Exports split into several files are supported, and you can merge an import into your existing library or replace it.
- **Manage your library**: Add and delete articles, mark them read or favorite, edit titles, and add or delete highlights
- **Search and filter**: Search titles, URLs and highlights, and filter by tag, read status, favorites or highlights
- **Statistics**: Totals for articles, read status, favorites and highlights
- **Export**: Download everything as a ZIP that can be imported again
- **Private**: Your library is stored in your browser and never uploaded. Browsers limit this storage to about 5MB (compressed), so export a backup regularly.

## Installation

### Option 1: Using the Vercel Deploy Button

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fmfyameen%2FMyPocket-Reader)

### Option 2: Manual Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/mfyameen/MyPocket-Reader.git
   cd MyPocket-Reader
   ```
2. Install the dependencies and start the app:
   ```bash
   npm install
   npm run dev
   ```
3. Open http://localhost:3000

## Development

```bash
npm test        # Unit tests
npm run lint    # ESLint
npm run build   # Production build
```
