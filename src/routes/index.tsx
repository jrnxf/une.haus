import { useSuspenseQuery } from "@tanstack/react-query"
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router"
import {
  ArrowLeftRightIcon,
  ArrowRightIcon,
  LockIcon,
  MergeIcon,
  TrafficConeIcon,
  UsersIcon,
} from "lucide-react"

import { AskCompose } from "~/components/ask/ask-compose"
import { StackItUpIcon } from "~/components/icons/stack-it-up-icon"
import { PageHeader } from "~/components/page-header"
import { RichText } from "~/components/rich-text"
import { Avatar, AvatarFallback, AvatarImage } from "~/components/ui/avatar"
import { useAskThread } from "~/lib/ask/thread-context"
import { home } from "~/lib/home"
import { SITE_NAME, SITE_URL, seo } from "~/lib/seo"
import { useSessionUser } from "~/lib/session/hooks"
import { cn } from "~/lib/utils"

import type { ComponentType, ReactNode } from "react"

export const Route = createFileRoute("/")({
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(home.board.queryOptions())
  },
  head: () =>
    seo({
      title: SITE_NAME,
      description:
        "une.haus — all things une. play games, post, chat, and connect with riders worldwide.",
      path: "/",
    }),
  component: RouteComponent,
})

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: SITE_URL,
      name: SITE_NAME,
      description:
        "all things une. play games, post, chat, and connect with riders worldwide.",
      inLanguage: "en-US",
    },
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: SITE_NAME,
      url: SITE_URL,
      logo: {
        "@type": "ImageObject",
        url: `${SITE_URL}/icons/apple-touch-icon.png`,
      },
    },
    {
      "@type": "WebPage",
      "@id": `${SITE_URL}/#webpage`,
      url: SITE_URL,
      name: SITE_NAME,
      isPartOf: { "@id": `${SITE_URL}/#website` },
      about: { "@id": `${SITE_URL}/#organization` },
      description:
        "all things une. play games, post, chat, and connect with riders worldwide.",
      inLanguage: "en-US",
    },
    {
      "@type": "SiteNavigationElement",
      "@id": `${SITE_URL}/#navigation`,
      name: "main navigation",
      hasPart: [
        {
          "@type": "SiteNavigationElement",
          name: "ask",
          url: `${SITE_URL}/ask`,
        },
        {
          "@type": "SiteNavigationElement",
          name: "games",
          url: `${SITE_URL}/games`,
        },
        {
          "@type": "SiteNavigationElement",
          name: "chat",
          url: `${SITE_URL}/chat`,
        },
        {
          "@type": "SiteNavigationElement",
          name: "users",
          url: `${SITE_URL}/users`,
        },
        {
          "@type": "SiteNavigationElement",
          name: "posts",
          url: `${SITE_URL}/posts`,
        },
      ],
    },
  ],
}

type Board = Awaited<ReturnType<typeof home.board.fn>>

// On a laptop the board fills the screen below the header, so chat and posts
// may get shorter than their lists. The list wraps into a hidden second column
// instead of growing, so it shows only the items that fit whole.
const panel =
  "bg-card flex min-h-0 min-w-0 flex-col gap-4 rounded-xl border p-6 lg:p-4"
const panelList = "flex min-h-0 flex-col flex-wrap gap-4 overflow-hidden"

function PanelLabel({ children }: { children: string }) {
  return (
    <div className="text-muted-foreground group-hover:text-foreground flex items-center justify-between text-xs transition-colors">
      <span>{children}</span>
      <ArrowRightIcon className="size-3.5" />
    </div>
  )
}

// One line of a game card: what to play, and who set it or what to do.
const gameLine =
  "focus-visible:ring-ring/50 flex min-w-0 justify-between gap-2 rounded-sm outline-none hover:underline focus-visible:ring-3"

function GameLineText({ main, side }: { main: string; side: string }) {
  return (
    <>
      <span className="min-w-0 truncate">{main}</span>
      <span className="text-muted-foreground min-w-0 truncate">{side}</span>
    </>
  )
}

// A game and its open rounds. The header links to the game, and each line
// links to the page where a rider plays that round.
function GameCard({
  to,
  icon: Icon,
  title,
  line,
  open,
  children,
}: {
  to: "/games/rius" | "/games/bius" | "/games/sius"
  icon: ComponentType<{ className?: string }>
  title: string
  line: string
  open: boolean
  children: ReactNode
}) {
  return (
    <div className="bg-card flex min-w-0 flex-col gap-2 rounded-xl border p-4">
      <Link
        to={to}
        className="focus-visible:ring-ring/50 flex flex-col gap-1 rounded-sm outline-none focus-visible:ring-3"
      >
        <div className="flex items-center gap-2">
          <Icon className="text-muted-foreground size-3.5" />
          <p className="text-sm font-semibold">{title}</p>
          {open ? (
            <span className="bg-online ml-auto size-2 rounded-full" />
          ) : null}
        </div>
        <p className="text-muted-foreground text-sm leading-relaxed">{line}</p>
      </Link>
      {open ? (
        <ul className="flex flex-col gap-1 text-sm">{children}</ul>
      ) : null}
    </div>
  )
}

function ChainLine({
  game,
  round,
}: {
  game: "bius" | "sius"
  round: Board["games"]["biu"][number]
}) {
  const { head, roundId } = round
  if (!head) {
    return (
      <li>
        <Link
          to={game === "bius" ? "/games/bius/$roundId" : "/games/sius/$roundId"}
          params={{ roundId }}
          className={gameLine}
        >
          <GameLineText main="new round" side="set the first trick" />
        </Link>
      </li>
    )
  }
  return (
    <li>
      <Link
        to={
          game === "bius"
            ? "/games/bius/sets/$setId"
            : "/games/sius/sets/$setId"
        }
        params={{ setId: head.setId }}
        className={gameLine}
      >
        <GameLineText main={head.name} side={head.rider} />
      </Link>
    </li>
  )
}

function GameCards({ games }: { games: Board["games"] }) {
  return (
    <div className="grid shrink-0 grid-cols-1 gap-4 lg:grid-cols-3">
      <GameCard
        to="/games/rius"
        icon={MergeIcon}
        title="rack it up"
        line="post sets, then land everyone else's."
        open={games.riu.length > 0}
      >
        {games.riu.map((round) => (
          <li key={round.roundId}>
            <Link
              to={
                round.status === "active"
                  ? "/games/rius/active"
                  : "/games/rius/upcoming"
              }
              className={gameLine}
            >
              <GameLineText
                main={`round ${round.roundId}`}
                side={
                  round.status === "active"
                    ? "land this week's sets"
                    : "post sets for next week"
                }
              />
            </Link>
          </li>
        ))}
      </GameCard>
      <GameCard
        to="/games/bius"
        icon={ArrowLeftRightIcon}
        title="back it up"
        line="back up the last trick, then set yours."
        open={games.biu.length > 0}
      >
        {games.biu.map((round) => (
          <ChainLine key={round.roundId} game="bius" round={round} />
        ))}
      </GameCard>
      <GameCard
        to="/games/sius"
        icon={StackItUpIcon}
        title="stack it up"
        line="land the whole stack, then add a trick."
        open={games.siu.length > 0}
      >
        {games.siu.map((round) => (
          <ChainLine key={round.roundId} game="sius" round={round} />
        ))}
      </GameCard>
    </div>
  )
}

function ChatPanel({ messages }: { messages: Board["chat"] }) {
  return (
    <Link to="/chat" className={cn(panel, "group")}>
      <PanelLabel>chat</PanelLabel>
      <ul className={panelList}>
        {messages.map((message) => (
          <li key={message.id} className="flex w-full min-w-0 gap-3">
            <Avatar
              className="size-8 shrink-0"
              cloudflareId={message.user.avatarId}
              alt={message.user.name}
            >
              <AvatarImage width={64} quality={85} />
              <AvatarFallback name={message.user.name} />
            </Avatar>
            <div className="min-w-0">
              <div className="text-sm font-medium">{message.user.name}</div>
              <div className="text-muted-foreground line-clamp-2 text-sm">
                <RichText content={message.content} mentionMode="plainText" />
              </div>
            </div>
          </li>
        ))}
      </ul>
    </Link>
  )
}

function PostsPanel({ posts }: { posts: Board["posts"] }) {
  return (
    <div className={panel}>
      <Link to="/posts" className="group">
        <PanelLabel>posts</PanelLabel>
      </Link>
      <ul className={panelList}>
        {posts.map((post) => (
          <li key={post.id} className="w-full min-w-0">
            <Link
              to="/posts/$postId"
              params={{ postId: post.id }}
              className="group block min-w-0"
            >
              <div className="truncate text-sm font-medium group-hover:underline">
                {post.title}
              </div>
              <div className="text-muted-foreground line-clamp-1 text-sm">
                <RichText content={post.content} mentionMode="plainText" />
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

function SectionCard({
  to,
  icon: Icon,
  title,
  line,
}: {
  to: "/tricks" | "/vault" | "/users"
  icon: ComponentType<{ className?: string }>
  title: string
  line: string
}) {
  return (
    <Link
      to={to}
      className="bg-card focus-visible:ring-ring/50 flex min-w-0 flex-col gap-1 rounded-xl border p-4 outline-none focus-visible:ring-3"
    >
      <div className="flex items-center gap-2">
        <Icon className="text-muted-foreground size-3.5" />
        <p className="text-sm font-semibold">{title}</p>
      </div>
      <p className="text-muted-foreground text-sm leading-relaxed">{line}</p>
    </Link>
  )
}

function RouteComponent() {
  const { data: board } = useSuspenseQuery(home.board.queryOptions())
  const sessionUser = useSessionUser()
  const navigate = useNavigate()
  const { ask } = useAskThread()

  // A member's question starts a new thread and opens /ask, where the answer
  // streams. A guest signs in first, and the question waits in the box.
  function onAsk(question: string) {
    if (!sessionUser) {
      void navigate({
        to: "/auth",
        search: { redirect: `/ask?q=${encodeURIComponent(question)}` },
      })
      return
    }
    void ask(question, { fresh: true, from: "home" })
    void navigate({ to: "/ask" })
  }

  return (
    <>
      <PageHeader />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      {/* On a laptop the board fills the screen, so the page does not scroll.
          Only the middle row gives up height, down to a floor. */}
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 p-4 md:p-6 lg:min-h-0 lg:flex-1">
        <h1 className="sr-only">{SITE_NAME}</h1>
        <div className="shrink-0">
          <AskCompose busy={false} followUp={false} used={null} onAsk={onAsk} />
        </div>
        <GameCards games={board.games} />
        <div className="grid grid-cols-1 gap-4 lg:min-h-0 lg:grid-cols-2 lg:grid-rows-1">
          <ChatPanel messages={board.chat} />
          <PostsPanel posts={board.posts} />
        </div>
        <div className="grid shrink-0 grid-cols-1 gap-4 lg:grid-cols-3">
          <SectionCard
            to="/tricks"
            icon={TrafficConeIcon}
            title="tricks"
            line="every trick, who landed it first, and how the tricks connect."
          />
          <SectionCard
            to="/vault"
            icon={LockIcon}
            title="vault"
            line="the old videos, kept safe and easy to find."
          />
          <SectionCard
            to="/users"
            icon={UsersIcon}
            title="users"
            line="riders from around the world, on a list and on a globe."
          />
        </div>
      </div>
    </>
  )
}
