import {
  SiFacebook,
  SiInstagram,
  SiSpotify,
  SiTiktok,
  SiX,
  SiYoutube,
} from "@icons-pack/react-simple-icons"
import { useSuspenseQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { SparklesIcon } from "lucide-react"
import pluralize from "pluralize"
import { Suspense } from "react"

import { getActivityDisplay } from "~/components/activity-display"
import { Badges } from "~/components/badges"
import { RichText } from "~/components/rich-text"
import { SocialLink } from "~/components/social-link"
import { SuspenseLoader } from "~/components/suspense-loader"
import { LandingBadge } from "~/components/tricks/landing-badge"
import { Avatar, AvatarFallback, AvatarImage } from "~/components/ui/avatar"
import { Button } from "~/components/ui/button"
import { FlagEmoji } from "~/components/ui/flag-emoji"
import { RelativeTimeCard } from "~/components/ui/relative-time-card"
import { UserOnlineStatus } from "~/components/user-online-status"
import { UsersCombobox } from "~/components/users-combobox"
import { useAuthGate } from "~/hooks/use-auth-gate"
import { formatMonthYear, formatShortDate } from "~/lib/dates"
import { getMuxPoster } from "~/lib/mux/poster"
import { useSessionUser } from "~/lib/session/hooks"
import { tricks } from "~/lib/tricks"
import { users, type UsersWithFollowsData } from "~/lib/users"
import {
  getGroupedSubItemText,
  getGroupedSummary,
  groupConsecutiveItems,
} from "~/lib/users/activity-groups"
import { useFollowMutations } from "~/lib/users/hooks"
import { getVideoSource } from "~/lib/users/video-source"
import { cn, isDefined } from "~/lib/utils"

/** Activity rows the profile preview shows, after same-day repeats are grouped */
const ACTIVITY_PREVIEW_ROWS = 5

export function UserView({ user }: { user: UsersWithFollowsData }) {
  const { disciplines, socials } = user
  const sessionUser = useSessionUser()
  const isOwnProfile = sessionUser?.id === user.id

  const hasSocials = socials && Object.values(socials).some(isDefined)
  const hasDisciplines = Boolean(disciplines && disciplines.length > 0)

  const followStatsVisible =
    user.followers.count > 0 || user.following.count > 0

  const joined = formatMonthYear(new Date(user.createdAt))

  return (
    <div className="h-full overflow-y-auto" key={user.id}>
      <div className="mx-auto w-full max-w-2xl px-4 py-6">
        <div className="flex flex-col gap-4">
          {/* Profile header */}
          <div className="flex items-center gap-4">
            <Avatar
              className={cn(
                "shrink-0",
                followStatsVisible
                  ? "size-20 sm:size-24"
                  : "size-16 sm:size-18",
              )}
              cloudflareId={user.avatarId}
              alt={user.name}
            >
              <AvatarImage
                width={320}
                quality={80}
                fetchPriority="high"
                loading="eager"
              />
              <AvatarFallback name={user.name} />
            </Avatar>

            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 space-y-0.5">
                  <h1 className="flex items-center gap-2 truncate text-xl font-semibold tracking-tight sm:text-2xl">
                    {user.name}
                    <UserOnlineStatus userId={user.id} />
                  </h1>
                  <div className="text-muted-foreground flex flex-col items-start text-sm sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-2">
                    {user.location && (
                      <>
                        <Button
                          asChild
                          variant="ghost"
                          size="sm"
                          className="-mx-2"
                        >
                          <Link
                            to="/users/globe"
                            search={{
                              lat: user.location.lat,
                              lng: user.location.lng,
                              z: 10,
                            }}
                            className="flex w-fit min-w-0 items-center gap-1.5 text-sm"
                          >
                            <FlagEmoji
                              className="text-base"
                              location={user.location}
                            />
                            <span className="truncate">
                              {user.location.label}
                            </span>
                          </Link>
                        </Button>
                      </>
                    )}
                    <span className="whitespace-nowrap">
                      {user.location && (
                        <span aria-hidden className="hidden sm:inline">
                          &middot;{" "}
                        </span>
                      )}
                      joined {joined}
                    </span>
                  </div>
                </div>
                {isOwnProfile ? (
                  <Button
                    asChild
                    size="sm"
                    variant="outline"
                    className="shrink-0"
                  >
                    <Link to="/auth/me/edit">edit</Link>
                  </Button>
                ) : (
                  <FollowButton user={user} isOwnProfile={isOwnProfile} />
                )}
              </div>

              {followStatsVisible && <FollowStats {...user} />}
            </div>
          </div>

          {/* Bio */}
          {user.bio && (
            <div className="text-sm leading-relaxed wrap-break-word whitespace-pre-wrap sm:text-base">
              <RichText content={user.bio} />
            </div>
          )}

          {/* Disciplines and socials share one row */}
          {(hasDisciplines || hasSocials) && (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <Badges content={disciplines} />
              {hasSocials && (
                <div
                  className={cn(
                    "-ml-2 flex gap-1",
                    hasDisciplines && "sm:-mr-2 sm:ml-0",
                  )}
                >
                  <SocialLink
                    href={socials.youtube}
                    icon={SiYoutube}
                    label="youtube"
                  />
                  <SocialLink
                    href={socials.tiktok}
                    icon={SiTiktok}
                    label="tiktok"
                  />
                  <SocialLink
                    href={socials.instagram}
                    icon={SiInstagram}
                    label="instagram"
                  />
                  <SocialLink
                    href={socials.spotify}
                    icon={SiSpotify}
                    label="spotify"
                  />
                  <SocialLink
                    href={socials.twitter}
                    icon={SiX}
                    label="twitter"
                  />
                  <SocialLink
                    href={socials.facebook}
                    icon={SiFacebook}
                    label="facebook"
                  />
                </div>
              )}
            </div>
          )}

          {/* Stats */}
          <StatsRow user={user} />

          {/* Recent videos */}
          <Suspense fallback={<SuspenseLoader />}>
            <VideosPreview userId={user.id} />
          </Suspense>

          {/* Recent activity */}
          <Suspense fallback={<SuspenseLoader />}>
            <ActivityPreview userId={user.id} />
          </Suspense>

          {/* Recent landings */}
          <Suspense fallback={<SuspenseLoader />}>
            <LandingsPreview userId={user.id} />
          </Suspense>
        </div>
      </div>
    </div>
  )
}

function StatsRow({ user }: { user: UsersWithFollowsData }) {
  const stats = [
    { label: pluralize("video", user.videosCount), value: user.videosCount },
    { label: pluralize("post", user.stats.posts), value: user.stats.posts },
    { label: pluralize("set", user.stats.sets), value: user.stats.sets },
    {
      label: pluralize("submission", user.stats.submissions),
      value: user.stats.submissions,
    },
    { label: pluralize("trick", user.stats.tricks), value: user.stats.tricks },
    {
      label: pluralize("like", user.stats.likesReceived),
      value: user.stats.likesReceived,
    },
    { label: "arcade", value: user.arcadeHighScore },
  ].filter((stat) => stat.value > 0)

  if (stats.length === 0) {
    return null
  }

  return (
    <div className="border-border flex flex-wrap gap-x-4 gap-y-1 border-y py-2 text-sm">
      {stats.map((stat) => (
        <span key={stat.label} className="whitespace-nowrap">
          <span className="font-semibold tabular-nums">
            {stat.value.toLocaleString()}
          </span>{" "}
          <span className="text-muted-foreground">{stat.label}</span>
        </span>
      ))}
    </div>
  )
}

function SectionHeader({
  title,
  to,
  userId,
}: {
  title: string
  to?:
    | "/users/$userId/videos"
    | "/users/$userId/activity"
    | "/users/$userId/tricks"
  userId: number
}) {
  return (
    <div className="flex items-center justify-between">
      <h2 className="text-sm font-medium">{title}</h2>
      {to && (
        <Link
          to={to}
          params={{ userId }}
          className="text-muted-foreground hover:text-foreground text-xs transition-colors"
        >
          view all
        </Link>
      )}
    </div>
  )
}

function VideosPreview({ userId }: { userId: number }) {
  const { data } = useSuspenseQuery(
    users.videosPreview.queryOptions({ userId }),
  )

  if (data.items.length === 0) {
    return null
  }

  return (
    <div className="flex flex-col gap-2">
      <SectionHeader
        title="videos"
        to="/users/$userId/videos"
        userId={userId}
      />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {data.items.map((item) => {
          const { kind, title, label, url } = getVideoSource(item)
          return (
            <Link
              key={`${item.type}-${item.id}`}
              to={url}
              aria-label={label}
              className="group flex min-w-0 flex-col gap-1"
            >
              <span className="relative aspect-video overflow-clip rounded-md bg-black">
                <img
                  src={getMuxPoster({
                    playbackId: item.playbackId,
                    width: 320,
                  })}
                  alt=""
                  loading="lazy"
                  className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.015]"
                />
                <span className="bg-background/80 text-foreground absolute bottom-1 left-1 rounded px-1 text-xs backdrop-blur-sm">
                  {kind}
                </span>
              </span>
              <span className="flex min-w-0 items-baseline gap-1 text-xs">
                <span className="truncate">{title}</span>
                <span className="text-muted-foreground shrink-0">
                  &middot;{" "}
                  <time
                    dateTime={new Date(item.createdAt).toISOString()}
                    suppressHydrationWarning
                  >
                    {formatShortDate(new Date(item.createdAt))}
                  </time>
                </span>
              </span>
            </Link>
          )
        })}
      </div>
    </div>
  )
}

function LandingsPreview({ userId }: { userId: number }) {
  const sessionUser = useSessionUser()
  const { data: landings } = useSuspenseQuery(
    tricks.landings.forUser.queryOptions({ userId }),
  )
  const { data: graph } = useSuspenseQuery(tricks.graph.queryOptions())

  const isOwnProfile = sessionUser?.id === userId

  const recent = landings
    .filter((landing) => graph.byId[landing.trickId])
    .toSorted(
      (a, b) =>
        new Date(b.firstLandedAt).getTime() -
        new Date(a.firstLandedAt).getTime(),
    )
    .slice(0, 8)

  if (recent.length === 0) {
    if (!isOwnProfile) return null
    return (
      <div className="flex flex-col gap-2">
        <SectionHeader title="landed tricks" userId={userId} />
        <div className="border-border text-muted-foreground flex flex-wrap items-center gap-2 rounded-md border border-dashed px-4 py-2 text-sm">
          <SparklesIcon className="size-4 shrink-0" />
          <span className="min-w-0 flex-1">
            log a landing with a video to show it here
          </span>
          <Link
            to="/tricks"
            className="text-foreground hover:text-muted-foreground whitespace-nowrap transition-colors"
          >
            browse tricks →
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-2">
      <SectionHeader
        title="landed tricks"
        to="/users/$userId/tricks"
        userId={userId}
      />
      <div className="flex flex-wrap gap-2">
        {recent.map((landing) => {
          const trick = graph.byId[landing.trickId]
          if (!trick) return null
          return (
            <LandingBadge
              key={landing.trickId}
              trickId={landing.trickId}
              name={trick.name}
              pending={landing.status === "pending"}
            />
          )
        })}
      </div>
    </div>
  )
}

function ActivityPreview({ userId }: { userId: number }) {
  const { data } = useSuspenseQuery(
    users.activityPreview.queryOptions({ userId }),
  )

  const groups = groupConsecutiveItems(data.items).slice(
    0,
    ACTIVITY_PREVIEW_ROWS,
  )

  if (groups.length === 0) {
    return null
  }

  return (
    <div className="flex flex-col gap-2">
      <SectionHeader
        title="activity"
        to="/users/$userId/activity"
        userId={userId}
      />
      <div className="relative flex flex-col">
        {/* Connecting line behind the icons, stopping at the first and last icon centers */}
        <div
          aria-hidden
          className="bg-border absolute top-4 bottom-4 left-3 w-px"
        />
        {groups.map((group) => {
          const [first] = group.items
          if (!first) return null
          const display = getActivityDisplay(first)
          const summary = getGroupedSummary(group.items)
          const time = (
            <span className="relative z-10 shrink-0">
              <RelativeTimeCard
                date={new Date(first.createdAt)}
                variant="muted"
                className="text-xs"
              />
            </span>
          )

          if (summary) {
            return (
              <div
                key={group.key}
                className="relative -mx-2 flex min-w-0 items-start gap-2 rounded-md px-2 py-1"
              >
                <span className="bg-muted text-muted-foreground flex size-6 shrink-0 items-center justify-center rounded-full">
                  {display.icon}
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-1 pt-0.5 text-sm">
                  <span className="truncate">
                    <span className="text-muted-foreground">
                      {summary.verb}
                    </span>{" "}
                    {summary.subject}
                  </span>
                  <span className="flex flex-wrap gap-1">
                    {group.items.map((item) => {
                      const itemDisplay = getActivityDisplay(item)
                      const { label } = getGroupedSubItemText(item, itemDisplay)
                      return (
                        <Link
                          key={`${item.type}-${item.id}`}
                          to={itemDisplay.url}
                          className="bg-muted hover:bg-accent rounded px-1 text-xs transition-colors"
                        >
                          {label}
                        </Link>
                      )
                    })}
                  </span>
                </div>
                {time}
              </div>
            )
          }

          return (
            <div
              key={group.key}
              className="hover:bg-accent/50 relative -mx-2 flex min-w-0 items-center gap-2 rounded-md px-2 py-1"
            >
              <span className="bg-muted text-muted-foreground flex size-6 shrink-0 items-center justify-center rounded-full">
                {display.icon}
              </span>
              <span className="min-w-0 flex-1 truncate text-sm">
                <Link
                  to={display.url}
                  className="after:absolute after:inset-0 after:rounded-md"
                >
                  <span className="text-muted-foreground">{display.verb}</span>{" "}
                  {display.subject}
                  {group.items.length > 1 && (
                    <span className="text-muted-foreground">
                      {" "}
                      &times; {group.items.length}
                    </span>
                  )}
                </Link>
              </span>
              {time}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function FollowStats(props: UsersWithFollowsData) {
  const { followers, following } = props

  return (
    <div className="-ml-2 flex items-center gap-2">
      <UsersCombobox users={followers.users} peripheralKey="followers">
        <Button type="button" className="text-sm" variant="ghost" size="sm">
          <span>
            <span className="font-semibold tabular-nums">
              {followers.count}
            </span>{" "}
            <span className="text-muted-foreground">
              {pluralize("follower", followers.count)}
            </span>
          </span>
        </Button>
      </UsersCombobox>
      <UsersCombobox users={following.users} peripheralKey="following">
        <Button type="button" className="text-sm" variant="ghost" size="sm">
          <span>
            <span className="font-semibold tabular-nums">
              {following.count}
            </span>{" "}
            <span className="text-muted-foreground">following</span>
          </span>
        </Button>
      </UsersCombobox>
    </div>
  )
}

function FollowButton({
  user,
  isOwnProfile,
}: {
  user: UsersWithFollowsData
  isOwnProfile: boolean
}) {
  const { sessionUser, authGate } = useAuthGate()
  const { follow, unfollow } = useFollowMutations({ userId: user.id })

  const authUserFollowsUser = user.followers.users.some(
    (u) => u.id === sessionUser?.id,
  )

  if (isOwnProfile) {
    return null
  }

  return (
    <Button
      className="shrink-0"
      variant="secondary"
      onClick={() =>
        authGate(() =>
          authUserFollowsUser
            ? unfollow({ data: { userId: user.id } })
            : follow({ data: { userId: user.id } }),
        )
      }
    >
      {authUserFollowsUser ? "unfollow" : "follow"}
    </Button>
  )
}
