import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'Howdy Anime',
    template: '%s | Howdy Anime',
  },
  description: 'Stream your anime collection from Google Drive',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-surface-primary text-text-primary antialiased">
        {children}
      </body>
    </html>
  );
}
