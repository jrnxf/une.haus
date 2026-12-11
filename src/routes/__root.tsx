import geistMonoLatin from "@fontsource-variable/geist-mono/files/geist-mono-latin-wght-normal.woff2?url"
import geistLatin from "@fontsource-variable/geist/files/geist-latin-wght-normal.woff2?url"
import * as Sentry from "@sentry/tanstackstart-react"
import { TanStackDevtools } from "@tanstack/react-devtools"
import { ReactQueryDevtoolsPanel } from "@tanstack/react-query-devtools"
import {
  createRootRouteWithContext,
  HeadContent,
  Outlet,
  Scripts,
  useLocation,
  useRouter,
} from "@tanstack/react-router"
import { TanStackRouterDevtoolsPanel } from "@tanstack/react-router-devtools"
import { NuqsAdapter } from "nuqs/adapters/tanstack-router"
import { type ReactNode, useEffect, useState } from "react"
import { z } from "zod"

import { AppSidebar } from "~/components/app-sidebar"
import { AskThreadProvider } from "~/components/ask/ask-thread-provider"
import { CommandPalette } from "~/components/command-palette"
import { ConfirmDialog } from "~/components/confirm-dialog"
import { AppErrorBoundary } from "~/components/error-boundary"
import { GlobalShortcuts } from "~/components/global-shortcuts"
import { MobileBreadcrumbsProvider } from "~/components/mobile-breadcrumbs-context"
import {
  MobileNavIndent,
  MobileNavIndentBackground,
  MobileNavPopup,
  MobileNavProvider,
} from "~/components/mobile-nav"
import { MobileFooter } from "~/components/site-header"
import { SidebarInset, SidebarProvider } from "~/components/ui/sidebar"
import { Toaster } from "~/components/ui/sonner"
import { STARTUP_LINKS, STARTUP_PAPER } from "~/lib/pwa/startup-screens"
import { useRootRouteContext } from "~/lib/session/hooks"
import { session } from "~/lib/session/index"
import { ThemeProvider } from "~/lib/theme/context"
import { users } from "~/lib/users"
import appCss from "~/styles.css?url"

import type { QueryClient } from "@tanstack/react-query"

import type { HausSession } from "~/lib/session/schema"

export interface RouterAppContext {
  session: HausSession
  queryClient: QueryClient
}

const rootSearchSchema = z.object({
  si: z.coerce.number().optional(),
  // p (peripherals) is managed by nuqs - array with - delimiter (e.g., ?p=sidebar-search)
  p: z.string().optional(),
})

export const Route = createRootRouteWithContext<RouterAppContext>()({
  validateSearch: rootSearchSchema,
  beforeLoad: async ({ context }) => {
    const sessionData = await context.queryClient.ensureQueryData(
      session.get.queryOptions(),
    )

    return { session: sessionData }
  },
  // Mentions (@[userId]) render through the users.all cache on every page.
  // Ensure it here so SSR and hydration resolve names instead of flashing
  // "(deleted user)" until the client fetch lands. ~1-4ms on D1, ~30KB raw.
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(users.all.queryOptions())
  },
  component: RootComponent,
  head: () => ({
    links: [
      // Preload latin font subsets so the browser fetches them alongside the
      // CSS instead of after parsing it — avoids the fallback-font flash on
      // cold loads. Other subsets (latin-ext, cyrillic) stay lazy via
      // unicode-range. crossorigin is required for font preloads even
      // same-origin, or the preload is double-fetched.
      {
        rel: "preload",
        href: geistLatin,
        as: "font",
        type: "font/woff2",
        crossOrigin: "anonymous",
      },
      {
        rel: "preload",
        href: geistMonoLatin,
        as: "font",
        type: "font/woff2",
        crossOrigin: "anonymous",
      },
      {
        href: appCss,
        rel: "stylesheet",
      },
      {
        rel: "apple-touch-icon",
        href: "/icons/apple-touch-icon.png",
        sizes: "512x512",
      },
      // one picture per exact iOS screen size, drawn at build time
      ...STARTUP_LINKS,
      {
        rel: "icon",
        href: "/icons/logo-white.svg",
        media: "(prefers-color-scheme: dark)",
        type: "image/svg+xml",
      },
      {
        rel: "icon",
        href: "/icons/logo-black.svg",
        media: "(prefers-color-scheme: light)",
        type: "image/svg+xml",
      },
      {
        rel: "manifest",
        href: "/manifest.json",
      },
    ],
    meta: [
      {
        title: "une.haus",
      },
      {
        name: "description",
        content: "games, tricks, tourneys, and videos for the une community",
      },
      {
        charSet: "utf8",
      },
      {
        property: "og:site_name",
        content: "une.haus",
      },
      {
        property: "og:image",
        content: "https://une.haus/og-image.png",
      },
      {
        name: "twitter:card",
        content: "summary_large_image",
      },
      {
        name: "twitter:image",
        content: "https://une.haus/og-image.png",
      },
      {
        name: "viewport",
        content: "width=device-width, initial-scale=1, maximum-scale=1",
      },
      {
        name: "apple-mobile-web-app-capable",
        content: "yes",
      },
      {
        name: "mobile-web-app-capable",
        content: "yes",
      },
      {
        name: "apple-mobile-web-app-status-bar-style",
        content: "black-translucent",
      },
    ],
  }),
})

function RootComponent() {
  useEffect(() => {
    if (import.meta.env.DEV) {
      void import("react-grab")
    }
    // shows the offline page when the app is opened with no connection
    // (src/service-worker.ts); built into production only
    if (import.meta.env.PROD && "serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js")
    }
  }, [])

  return (
    <NuqsAdapter>
      <RootDocument>
        <AskThreadProvider>
          <Outlet />
        </AskThreadProvider>
      </RootDocument>
    </NuqsAdapter>
  )
}

function RootDocument({ children }: Readonly<{ children: ReactNode }>) {
  const router = useRouter()
  const { session: sessionData } = useRootRouteContext()
  const location = useLocation()
  const isChromeless = location.pathname.startsWith("/intro")

  useEffect(() => {
    Sentry.setUser(sessionData.user ?? null)
  }, [sessionData.user])
  const [portalContainer, setPortalContainer] = useState<HTMLDivElement | null>(
    null,
  )

  return (
    <html
      lang="en"
      // necessary for theming - only applies one level (html tag)
      suppressHydrationWarning
    >
      <head>
        <HeadContent />
        {/* the bar colour, equal to --background in each theme (styles.css).
            Rendered here because head() meta is keyed by name, so two
            theme-color tags cannot both come from it. */}
        <meta
          name="theme-color"
          content={STARTUP_PAPER.light}
          media="(prefers-color-scheme: light)"
        />
        <meta
          name="theme-color"
          content={STARTUP_PAPER.dark}
          media="(prefers-color-scheme: dark)"
        />
      </head>
      <body className="overscroll-none font-mono antialiased">
        <AppErrorBoundary>
          <ThemeProvider>
            <Toaster />
            <ConfirmDialog />
            {isChromeless ? (
              <div className="relative h-dvh overflow-y-auto">{children}</div>
            ) : (
              <MobileNavProvider>
                <div ref={setPortalContainer} className="relative h-dvh">
                  <MobileNavIndentBackground />
                  <MobileNavIndent>
                    <MobileBreadcrumbsProvider>
                      <SidebarProvider
                        defaultOpen={sessionData.sidebarOpen}
                        style={
                          {
                            "--sidebar-width": "calc(var(--spacing) * 62)",
                            "--header-height": "calc(var(--spacing) * 12)",
                          } as React.CSSProperties
                        }
                      >
                        <GlobalShortcuts />
                        <CommandPalette />
                        <AppSidebar variant="inset" />
                        <SidebarInset>
                          <div
                            className="flex flex-1 flex-col overflow-y-auto overscroll-none"
                            id="main-content"
                          >
                            {children}
                          </div>
                          <MobileFooter />
                        </SidebarInset>
                      </SidebarProvider>
                    </MobileBreadcrumbsProvider>
                  </MobileNavIndent>
                  <MobileNavPopup portalContainer={portalContainer} />
                </div>
              </MobileNavProvider>
            )}
          </ThemeProvider>
        </AppErrorBoundary>
        <TanStackDevtools
          config={{
            // hide it - our user profile opens it
            customTrigger: <></>,
          }}
          plugins={[
            {
              name: "TanStack Router",
              render: <TanStackRouterDevtoolsPanel router={router} />,
            },
            {
              name: "TanStack Query",
              render: <ReactQueryDevtoolsPanel />,
            },
          ]}
        />
        <Scripts />
      </body>
    </html>
  )
}
