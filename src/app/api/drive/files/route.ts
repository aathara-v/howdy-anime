import { NextRequest, NextResponse } from 'next/server';
import { listFolderContents, searchFiles } from '@/lib/drive';

export const dynamic = 'force-dynamic';

/**
 * GET /api/drive/files?folderId=xxx&query=xxx
 *
 * Lists video files and subfolders in a Google Drive folder.
 * Optionally filters by a search query.
 *
 * Query params:
 *   - folderId (optional): The folder ID to list. Defaults to root folder from env.
 *   - query    (optional): Search string to filter files by name.
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const folderId = searchParams.get('folderId');
    const query = searchParams.get('query');

    // If a search query is provided, search within the folder (or globally)
    if (query && query.trim()) {
      const results = await searchFiles(query.trim(), folderId || undefined);
      return NextResponse.json({
        files: results,
        currentFolder: { id: folderId || '', name: 'Search Results' },
        breadcrumbs: [],
      });
    }

    // Otherwise, list the folder contents normally
    const data = await listFolderContents(folderId);
    return NextResponse.json(data);
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Failed to list files';
    console.error('Error listing files:', error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
