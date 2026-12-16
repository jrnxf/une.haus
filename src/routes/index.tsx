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
import { Button } from "~/components/ui/button"
import { useAskThread } from "~/lib/ask/thread-context"
import { home } from "~/lib/home"
import { SITE_NAME, SITE_URL, seo } from "~/lib/seo"
import { useSessionUser } from "~/lib/session/hooks"
import { cn } from "~/lib/utils"

import type { ComponentType } from "react"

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

const cardClass = "bg-card flex min-w-0 flex-col gap-2 rounded-xl border p-4"

// The header of a game card links to the game. A green dot shows when the
// game has something to play now.
function GameHeader({
  to,
  icon: Icon,
  title,
  open,
}: {
  to: "/games/rius" | "/games/bius" | "/games/sius"
  icon: ComponentType<{ className?: string }>
  title: string
  open: boolean
}) {
  return (
    <Link
      to={to}
      className="focus-visible:ring-ring/50 flex items-center gap-2 rounded-sm outline-none focus-visible:ring-3"
    >
      <Icon className="text-muted-foreground size-3.5" />
      <p className="text-sm font-semibold">{title}</p>
      {open ? <span className="bg-online ml-auto size-2 rounded-full" /> : null}
    </Link>
  )
}

function ColumnLabel({ children }: { children: string }) {
  return <p className="text-muted-foreground text-xs">{children}</p>
}

// Rack it up runs across the board. Left: this week's newest sets. Right: who
// posted for next week, and the button to join. Neither side shows a count.
function RiuBar({ riu }: { riu: Board["games"]["riu"] }) {
  const open = riu.sets.length > 0
  return (
    <div className={cardClass}>
      <GameHeader
        to="/games/rius"
        icon={MergeIcon}
        title="rack it up"
        open={open}
      />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-1 md:col-span-2">
          <ColumnLabel>this week</ColumnLabel>
          {open ? (
            <ul className="flex flex-col gap-1 text-sm">
              {riu.sets.map((set) => (
                <li key={set.setId}>
                  <Link
                    to="/games/rius/sets/$setId"
                    params={{ setId: set.setId }}
                    className={gameLine}
                  >
                    <GameLineText main={set.name} side={set.rider} />
                  </Link>
                </li>
              ))}
              {riu.moreSets ? (
                <li>
                  <Link
                    to="/games/rius/active"
                    className={cn(gameLine, "text-muted-foreground")}
                  >
                    more sets →
                  </Link>
                </li>
              ) : null}
            </ul>
          ) : (
            <p className="text-muted-foreground text-sm">
              no round this week. post a set to start next week.
            </p>
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-1 border-t pt-4 md:border-t-0 md:border-l md:pt-0 md:pl-4">
          <ColumnLabel>next week</ColumnLabel>
          {riu.riders.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              no one has posted yet.
            </p>
          ) : (
            <p
              className={cn(
                "text-muted-foreground text-sm",
                riu.moreRiders ? "truncate" : "line-clamp-2",
              )}
            >
              {riu.riders.join(", ")}
            </p>
          )}
          {riu.moreRiders ? (
            <Link
              to="/games/rius/upcoming"
              className="focus-visible:ring-ring/50 w-max rounded-sm text-sm outline-none hover:underline focus-visible:ring-3"
            >
              and more
            </Link>
          ) : null}
          <Button asChild size="sm" className="mt-auto self-end">
            <Link to="/games/rius/upcoming">join</Link>
          </Button>
        </div>
      </div>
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

// Back it up or stack it up: one line for each open round, at most three.
// With no open round, a prompt and a button to the game page, where a rider
// starts one.
function ChainCard({
  game,
  icon,
  title,
  rounds,
}: {
  game: "bius" | "sius"
  icon: ComponentType<{ className?: string }>
  title: string
  rounds: Board["games"]["biu"]
}) {
  const to = game === "bius" ? "/games/bius" : "/games/sius"
  return (
    <div className={cardClass}>
      <GameHeader to={to} icon={icon} title={title} open={rounds.length > 0} />
      {rounds.length > 0 ? (
        <ul className="flex flex-col gap-1 text-sm">
          {rounds.map((round) => (
            <ChainLine key={round.roundId} game={game} round={round} />
          ))}
        </ul>
      ) : (
        <div className="flex flex-1 flex-col gap-2">
          <p className="text-muted-foreground text-sm">
            no round is open. start one with your trick.
          </p>
          <Button asChild size="sm" className="mt-auto self-end">
            <Link to={to}>start</Link>
          </Button>
        </div>
      )}
    </div>
  )
}

function GameCards({ games }: { games: Board["games"] }) {
  return (
    <div className="flex shrink-0 flex-col gap-4">
      <RiuBar riu={games.riu} />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ChainCard
          game="bius"
          icon={ArrowLeftRightIcon}
          title="back it up"
          rounds={games.biu}
        />
        <ChainCard
          game="sius"
          icon={StackItUpIcon}
          title="stack it up"
          rounds={games.siu}
        />
      </div>
    </div>
  )
}

// Chat looks like the chat page: the name once for messages in a row from one
// rider, and the reader's own messages on the right. A bubble shows at most
// two lines.
function ChatPanel({ messages }: { messages: Board["chat"] }) {
  const sessionUser = useSessionUser()
  return (
    <Link to="/chat" className={cn(panel, "group")}>
      <PanelLabel>chat</PanelLabel>
      <ul className={cn(panelList, "gap-1")}>
        {messages.map((message, index) => {
          const own = sessionUser?.id === message.user.id
          const first = messages[index - 1]?.user.id !== message.user.id
          return (
            <li
              key={message.id}
              className={cn(
                "flex w-full min-w-0 flex-col gap-1",
                own ? "items-end" : "items-start",
                first && index > 0 && "pt-2",
              )}
            >
              {first ? (
                <span className="text-sm font-medium">{message.user.name}</span>
              ) : null}
              <div className="bg-background max-w-4/5 rounded-md border px-3 py-2 text-sm wrap-anywhere">
                <div className="line-clamp-2">
                  <RichText content={message.content} mentionMode="plainText" />
                </div>
              </div>
            </li>
          )
        })}
      </ul>
    </Link>
  )
}

// Posts take the height of chat beside them: `contain: size` gives the card
// no height of its own on a laptop, and the list shows only the whole posts
// that fit. On a phone the cards stack, and posts shows its first three.
function PostsPanel({ posts }: { posts: Board["posts"] }) {
  return (
    <div className={cn(panel, "lg:contain-size")}>
      <Link to="/posts" className="group">
        <PanelLabel>posts</PanelLabel>
      </Link>
      <ul className={panelList}>
        {posts.map((post, index) => (
          <li
            key={post.id}
            className={cn("w-full min-w-0", index >= 3 && "max-lg:hidden")}
          >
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
