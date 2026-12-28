import { WebVitals } from '@/components/web-vitals'
import { NoWidows } from '@/components/no-widows'
import { Nudges } from '@/components/nudge'
import type React from "react"
import type { Metadata, Viewport } from "next"
import { MotionProvider } from "@/components/motion-provider"
import { ThemeProvider } from '@/components/theme-provider'
import { SoundsProvider } from '@/contexts/sounds-context'
import { SignInSheet } from '@/components/sign-in-sheet'
import { ProOfferHost } from '@/components/pro-offer'
import "./globals.css"


export const metadata: Metadata = {
  title: {
    default: "Hitman's Library",
    template: "%s | Hitman's Library",
  },
  description:
    "A curated library of the web's best-designed sites, with each one's colours, type and screenshots measured. Free to browse. Pro adds search by palette and font, redesign alerts and the library in your AI tools.",
  keywords: [
    "design library",
    "design extraction",
    "design reference",
    "design system",
    "color palette extraction",
    "typography extraction",
    "design patterns",
    "design inspiration",
    "design catalog",
    "design management",
  ],
  authors: [{ name: "Damilare Osofisan" }],
  creator: "Damilare Osofisan",
  publisher: "Hitman's Library",
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  metadataBase: new URL("https://hitmanslibrary.xyz"),
  alternates: { types: { "application/rss+xml": [{ url: "/feed.xml", title: "Hitman's Library: new sites" }] } },
  icons: {
    // SVG first — it stays sharp at every size and answers the browser's own
    // theme; the PNG is the fallback for clients that don't take SVG favicons.
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/icon-32.png", sizes: "32x32", type: "image/png" },
    ],
    // Apple flattens transparency onto black, so this one carries its own
    // light ground rather than being handed one.
    apple: [
      { url: "/apple-icon.png", sizes: "180x180", type: "image/png" },
    ],
    shortcut: "/icon.svg",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "/",
    title: "Hitman's Library",
    description:
      "A curated library of the web's best-designed sites, with each one's colours, type and screenshots measured. Free to browse. Pro adds search by palette and font, redesign alerts and the library in your AI tools.",
    siteName: "Hitman's Library",
    // One image, not two. Link previews are rendered from a copy the platform
    // scraped and cached on its own servers, so there is no viewer and no
    // theme to answer — the card's frame follows the phone, the picture in it
    // cannot. Dark holds up on both grounds; /og-light-2026-09.png is the same
    // artwork the other way round if we ever want to switch.
    //
    // The filename carries the month the artwork changed, and that is the
    // point of it. When new art was dropped onto the old /og.png, every
    // platform that had already cached those bytes kept serving the previous
    // picture — a re-scrape of the page returns the same image URL, so there
    // is nothing for the cache to notice. A URL that has never been seen
    // cannot be stale. /og.png stays where it is, serving the same artwork,
    // because previews cached against it are still out there and a 404 would
    // be worse than an old picture.
    //
    // Change the artwork, change this filename. Overwriting in place does not
    // work and looks like it does.
    images: [
      {
        url: "https://hitmanslibrary.xyz/og-2026-09.png",
        width: 1200,
        height: 630,
        alt: "Hitman's Library",
        type: "image/png",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Hitman's Library",
    description:
      "A curated library of the web's best-designed sites, with each one's colours, type and screenshots measured. Free to browse. Pro adds search by palette and font, redesign alerts and the library in your AI tools.",
    images: ["https://hitmanslibrary.xyz/og-2026-09.png"],
    creator: "@damilare_oo",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f7f5" },
    { media: "(prefers-color-scheme: dark)", color: "#101010" },
  ],
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" suppressHydrationWarning data-scroll-behavior="smooth">
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                // Scripts run: numbers that count up hold still until they do
                // (components/count-up.tsx).
                document.documentElement.classList.add('js');
                const resizeObserverErr = /ResizeObserver loop/;

                window.addEventListener('error', function(e) {
                  if (e.message && resizeObserverErr.test(e.message)) {
                    e.stopImmediatePropagation();
                    e.stopPropagation();
                    e.preventDefault();
                    return false;
                  }
                });

                window.addEventListener('unhandledrejection', function(e) {
                  if (e.reason && e.reason.message && resizeObserverErr.test(e.reason.message)) {
                    e.stopImmediatePropagation();
                    e.stopPropagation();
                    e.preventDefault();
                    return false;
                  }
                });

                const originalError = console.error;
                console.error = function(...args) {
                  if (args[0] && typeof args[0] === 'string' && resizeObserverErr.test(args[0])) {
                    return;
                  }
                  originalError.apply(console, args);
                };
              })();
            `,
          }}
        />
      </head>
      <body className="font-sans antialiased">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem storageKey="theme">
          <MotionProvider>
            <SoundsProvider>
              <WebVitals />
              <NoWidows />
              {children}
              <SignInSheet />
              <ProOfferHost />
              <Nudges />
            </SoundsProvider>
          </MotionProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
