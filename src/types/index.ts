export interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  thumbnailLink?: string;
  createdTime?: string;
  modifiedTime?: string;
  parents?: string[];
  hasThumbnail?: boolean;
  videoMediaMetadata?: {
    width?: number;
    height?: number;
    durationMillis?: string;
  };
  imageMediaMetadata?: {
    width?: number;
    height?: number;
  };
}

export interface FolderContents {
  files: DriveFile[];
  currentFolder: {
    id: string;
    name: string;
    parents?: string[];
  };
  breadcrumbs: Breadcrumb[];
}

export interface Breadcrumb {
  id: string;
  name: string;
}

export interface SearchResult {
  files: DriveFile[];
  query: string;
}

export interface VideoProgress {
  fileId: string;
  currentTime: number;
  duration: number;
  lastUpdated: number;
}
