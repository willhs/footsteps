import type { Metadata } from 'next';
import './globals.css';
import ServiceWorkerRegistrar from '@/components/ui/ServiceWorkerRegistrar';
import { preloadScript } from '@/lib/firstLoadPreload';
import { flagChoicesScript } from '@/lib/flagChoices';
import { SHARE_DESCRIPTION, SHARE_IMAGE, SHARE_TITLE, SITE_URL } from '@/lib/share';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: SHARE_TITLE,
  description: SHARE_DESCRIPTION,
  openGraph: {
    type: 'website',
    siteName: SHARE_TITLE,
    title: SHARE_TITLE,
    description: SHARE_DESCRIPTION,
    url: '/',
    images: [SHARE_IMAGE],
  },
  twitter: {
    card: 'summary_large_image',
    title: SHARE_TITLE,
    description: SHARE_DESCRIPTION,
    images: [SHARE_IMAGE],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        {/* Features turned on or off in the map controls, remembered in this browser, written into the URL before anything reads it (lib/flagChoices.ts). */}
        <script dangerouslySetInnerHTML={{ __html: flagChoicesScript() }} />
        {/* The opening year's people and Earth images start with the HTML, not after the scripts (lib/firstLoadPreload.ts). */}
        <script dangerouslySetInnerHTML={{ __html: preloadScript() }} />
      </head>
      <body>
        {children}
        {/* Global, subtle network activity indicator */}
        {/* Register Service Worker for persistent tile block caching */}
        <ServiceWorkerRegistrar />
      </body>
    </html>
  );
}
