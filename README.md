# Howdy Anime

A modern, dark-themed streaming website that plays videos directly from your Google Drive. Built with performance in mind — supports Range requests for instant seeking in 1080p and 4K videos.

## Features

- **Google Drive streaming** — videos are proxied through the backend with Range request support for efficient playback
- **Folder browsing** — navigate your Drive folder structure like a file manager
- **Search** — find videos by name, scoped to the current folder or globally
- **Auto-categorization** — files are automatically detected as Series, Movies, or Videos based on their names
- **Resume playback** — your position is saved locally and restored when you return
- **Custom video player** — keyboard shortcuts (space, arrows, F, M), volume control, playback speed, fullscreen
- **Episode navigation** — prev/next episode buttons when watching series
- **Dark Netflix-style UI** — sleek, cinematic aesthetic with smooth animations

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 14 (App Router) |
| Language | TypeScript |
| Styling | Tailwind CSS |
| Google API | googleapis (Node.js) |
| Player | Custom HTML5 video with Range request streaming |

## Setup

### 1. Prerequisites

- Node.js 18+ installed
- A Google account with videos in Google Drive

### 2. Create a Google Cloud Service Account

1. Go to the [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project (or select an existing one)
3. Navigate to **APIs & Services → Library** and enable the **Google Drive API**
4. Go to **IAM & Admin → Service Accounts**
5. Click **Create Service Account**
6. Give it a name (e.g., "howdy-anime") and click **Create and Continue**
7. Skip the optional steps and click **Done**
8. Click on the newly created service account
9. Go to the **Keys** tab → **Add Key** → **Create new key** → **JSON**
10. Download the JSON file — you'll need the values from it

### 3. Share Your Drive Folder

The service account needs access to your videos:

1. Open the JSON key file and find the `client_email` field (looks like `xxx@xxx.iam.gserviceaccount.com`)
2. Go to [Google Drive](https://drive.google.com) and open the folder containing your videos
3. Right-click the folder → **Share** → paste the service account email
4. Give it **Viewer** access
5. Copy the folder ID from the URL: `https://drive.google.com/drive/folders/FOLDER_ID_HERE`

### 4. Configure Environment Variables

1. Copy the example env file:
   ```bash
   cp .env.example .env.local
   ```

2. Edit `.env.local` and fill in the values from your downloaded JSON key:
   ```
   GOOGLE_PROJECT_ID=your-project-id
   GOOGLE_PRIVATE_KEY_ID=your-private-key-id
   GOOGLE_PRIVATE_KEY="-----BEGIN RSA PRIVATE KEY-----\nYOUR_KEY\n-----END RSA PRIVATE KEY-----"
   GOOGLE_CLIENT_EMAIL=your-service-account@your-project.iam.gserviceaccount.com
   GOOGLE_CLIENT_ID=your-client-id
   GOOGLE_DRIVE_ROOT_FOLDER_ID=your-folder-id-from-step-3
   ```

### 5. Install & Run

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Keyboard Shortcuts (Video Player)

| Key | Action |
|-----|--------|
| Space | Play / Pause |
| ← | Skip back 10s |
| → | Skip forward 10s |
| ↑ | Volume up |
| ↓ | Volume down |
| F | Toggle fullscreen |
| M | Toggle mute |

## Project Structure

```
src/
├── app/
│   ├── api/drive/
│   │   ├── files/route.ts       # List/search files
│   │   ├── file/[id]/route.ts   # File metadata
│   │   ├── stream/[id]/route.ts # Video streaming proxy (Range requests)
│   │   └── thumbnail/[id]/route.ts # Thumbnail proxy
│   ├── folder/[id]/page.tsx     # Folder browse page
│   ├── watch/[id]/page.tsx      # Video player page
│   ├── layout.tsx               # Root layout
│   ├── globals.css              # Global styles
│   └── page.tsx                 # Home page
├── components/
│   ├── VideoPlayer.tsx          # Custom video player
│   ├── FileGrid.tsx             # Video/folder card grid
│   └── SearchBar.tsx            # Search with debounce
├── lib/
│   ├── drive.ts                 # Google Drive API utilities
│   └── utils.ts                 # UI utility functions
└── types/
    └── index.ts                 # TypeScript type definitions
```

## How Streaming Works

The key to efficient video streaming is **Range request support**:

1. The browser's `<video>` element sends `Range: bytes=0-1048575` to request the first 1MB
2. Our API route forwards this range to Google Drive's API
3. Drive returns only that byte range as a stream
4. We pipe it back to the browser with a `206 Partial Content` response
5. The browser requests more ranges as needed for buffering and seeking

This means:
- **Instant playback** — no need to download the entire file first
- **Efficient seeking** — jump to any point without downloading preceding data
- **Low bandwidth** — only the bytes being played are transferred

## License

MIT
