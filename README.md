# Howdy Anime

A modern, dark-themed streaming website that plays videos directly from your Google Drive. Built with performance in mind and supports Range requests for instant seeking in 1080p and 4K videos.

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
| Google API | Google Drive API v3 |
| Player | Custom HTML5 video with Range request streaming |

## Setup

### 1. Prerequisites

- Node.js 18+ installed
- A Google account with videos in Google Drive

### 2. Choose a Google Drive Access Mode

You can run the app in either of these modes:

- **Public folder mode**: best when your Drive folder is shared as **Anyone with the link**
- **Service account mode**: best when your Drive folder should stay private

#### Public folder mode

1. Go to the [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select an existing project
3. Navigate to **APIs & Services → Library** and enable the **Google Drive API**
4. Open **APIs & Services → Credentials**
5. Create an **API key**
6. Copy the Drive folder ID from the URL: `https://drive.google.com/drive/folders/FOLDER_ID_HERE`

#### Service account mode

1. Go to the [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select an existing project
3. Navigate to **APIs & Services → Library** and enable the **Google Drive API**
4. Go to **IAM & Admin → Service Accounts**
5. Click **Create Service Account**
6. Give it a name (for example `howdy-anime`) and click **Create and Continue**
7. Skip the optional steps and click **Done**
8. Click the newly created service account
9. Open the **Keys** tab and create a new JSON key
10. Download the JSON file and keep the values handy

### 3. Share Your Drive Folder

If you use service account mode, the service account needs access to your videos:

1. Open the JSON key file and find the `client_email` field (looks like `xxx@xxx.iam.gserviceaccount.com`)
2. Go to [Google Drive](https://drive.google.com) and open the folder containing your videos
3. Right-click the folder → **Share** → paste the service account email
4. Give it **Viewer** access
5. Copy the folder ID from the URL: `https://drive.google.com/drive/folders/FOLDER_ID_HERE`

If you use public folder mode, make sure the folder is shared as **Anyone with the link**.

### 4. Configure Environment Variables

1. Copy the example env file:
   ```bash
   cp .env.example .env.local
   ```

2. Edit `.env.local` and choose one setup:

   **Public folder mode**
   ```
   GOOGLE_DRIVE_ROOT_FOLDER_ID=your-folder-id
   GOOGLE_DRIVE_API_KEY=your-google-drive-api-key
   ```

   **Service account mode**
   ```
   GOOGLE_DRIVE_ROOT_FOLDER_ID=your-folder-id-from-step-3
   GOOGLE_PROJECT_ID=your-project-id
   GOOGLE_PRIVATE_KEY_ID=your-private-key-id
   GOOGLE_PRIVATE_KEY="-----BEGIN RSA PRIVATE KEY-----\nYOUR_KEY\n-----END RSA PRIVATE KEY-----"
   GOOGLE_CLIENT_EMAIL=your-service-account@your-project.iam.gserviceaccount.com
   GOOGLE_CLIENT_ID=your-client-id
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
2. Our API route forwards this range to Google Drive
3. Drive returns only that byte range as a stream
4. We pipe it back to the browser with a `206 Partial Content` response
5. The browser requests more ranges as needed for buffering and seeking

This means:
- **Instant playback** — no need to download the entire file first
- **Efficient seeking** — jump to any point without downloading preceding data
- **Low bandwidth** — only the bytes being played are transferred

## License

MIT
