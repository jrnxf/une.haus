import { createFileRoute } from "@tanstack/react-router"

import { PageHeader } from "~/components/page-header"
import { seo } from "~/lib/seo"

export const Route = createFileRoute("/privacy")({
  component: RouteComponent,
  head: () =>
    seo({
      title: "privacy policy",
      description: "privacy policy for une.haus",
      path: "/privacy",
    }),
})

function RouteComponent() {
  return (
    <>
      <PageHeader maxWidth="max-w-3xl">
        <PageHeader.Breadcrumbs>
          <PageHeader.Crumb>privacy</PageHeader.Crumb>
        </PageHeader.Breadcrumbs>
      </PageHeader>
      <div className="mx-auto w-full max-w-3xl p-4">
        <div className="prose prose-sm prose-neutral dark:prose-invert max-w-none">
          <h1>Privacy Policy</h1>

          <h2>Overview</h2>
          <p>
            This policy explains what data une.haus collects, how it's used, and
            who it's shared with.
          </p>

          <h2>Account Data</h2>
          <p>When you create an account, we collect:</p>
          <ul>
            <li>
              <strong>Email address</strong> — used for authentication (we send
              a verification code, no passwords are stored)
            </li>
            <li>
              <strong>Name</strong> — displayed on your profile
            </li>
          </ul>
          <p>You can optionally provide:</p>
          <ul>
            <li>Bio, avatar image, and riding disciplines</li>
            <li>
              Location (city/coordinates via Google Places — used for the
              community map)
            </li>
            <li>
              Social links (Instagram, YouTube, TikTok, Facebook, X, Spotify)
            </li>
          </ul>

          <h2>Content You Create</h2>
          <p>
            We store the content you choose to post, including videos, text
            posts, comments, trick submissions, game entries, and tournament
            participation. We also store engagement data like likes, follows,
            and votes.
          </p>

          <h2>Videos &amp; Images</h2>
          <p>
            Videos you upload are processed and hosted by{" "}
            <a
              href="https://www.mux.com/privacy"
              target="_blank"
              rel="noopener noreferrer"
            >
              Mux
            </a>
            . Avatar images and image media are stored via{" "}
            <a
              href="https://www.cloudflare.com/privacypolicy/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Cloudflare Images
            </a>
            .
          </p>

          <h2>Cookies &amp; Sessions</h2>
          <p>
            We use a single encrypted session cookie to keep you logged in (30
            days, rolling). We do not use analytics cookies, tracking pixels, or
            third-party ad trackers. There is no Google Analytics, Mixpanel, or
            similar tracking on this site.
          </p>

          <h2>Usage Counts</h2>
          <p>
            To see which parts of une.haus get used, we keep daily counts in our
            own database. We count views of each page type (for example "a vault
            video", not which video). For logged-in members, we count how many
            pages they view and how many actions they take in each feature per
            day. For each question asked on the ask page, we keep the day, the
            tools it used, its cost, and whether it failed. We never save the
            text of a question or an answer. These counts use no extra cookies
            and are never sent to a third party. Only the site admin can see
            them.
          </p>

          <h2>Traffic Numbers</h2>
          <p>
            The site runs on{" "}
            <a
              href="https://www.cloudflare.com/privacypolicy/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Cloudflare
            </a>
            , which serves every page. Cloudflare Web Analytics measures visits
            and page speed with a small script. It uses no cookies and keeps no
            profile of you. It reports totals only, such as visits per country,
            per browser and per referring site. Only the site admin can see
            them.
          </p>

          <h2>Ask</h2>
          <p>
            When you use the ask page, your question and the answers of the
            tools it uses (public site content such as riders, posts, tricks,
            videos and games) are sent to{" "}
            <a
              href="https://www.anthropic.com/legal/privacy"
              target="_blank"
              rel="noopener noreferrer"
            >
              Anthropic
            </a>{" "}
            to write the answer. Your name and user ID are included so "me" and
            "my" work; your email is never sent. We do not save the text of
            questions or answers, so do not put sensitive information in a
            question.
          </p>

          <h2>Connected Apps</h2>
          <p>
            You can let an outside AI app read une.haus as you. You approve each
            connection on a consent screen, and it gets read-only access to
            posts, riders, games and videos. That app handles what it reads
            under its own privacy policy, not ours.
          </p>

          <h2>Public Content &amp; Chat</h2>
          <p>
            Your profile, posts, comments, chat messages, game entries and
            location on the community map are visible to other visitors and
            members. Do not post anything you want to keep private.
          </p>

          <h2>Shop Waitlist</h2>
          <p>
            If you join the shop waitlist, we store that you did so, and other
            members can see who is on the list. Nothing is sold yet. If orders
            open, we will update this policy before we collect shipping or
            payment details.
          </p>

          <h2>Security</h2>
          <p>
            To limit abuse of sign-in, we use your IP address to rate-limit
            verification code requests.
          </p>

          <h2>Online Presence</h2>
          <p>
            We display a count of who's currently active on the site using a
            server-side polling system. No third-party service is involved. For
            logged-in users, your name and avatar are visible to other users in
            the "online" indicator. Presence data is held in server memory and
            discarded shortly after you leave the site.
          </p>

          <h2>Error Monitoring</h2>
          <p>
            We use{" "}
            <a
              href="https://sentry.io/privacy/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Sentry
            </a>{" "}
            to monitor application errors and performance. When an error occurs,
            Sentry may collect technical information such as your browser type,
            operating system, the URL you were visiting, stack traces, and your
            IP address. If you are logged in, your user ID and email address are
            associated with error reports. This data is used solely for
            debugging and improving the platform.
          </p>

          <h2>Emails</h2>
          <p>We send emails for:</p>
          <ul>
            <li>Authentication (verification codes)</li>
            <li>
              Notification digests (likes, comments, follows — configurable
              frequency)
            </li>
            <li>Game and trick reminders (opt-in)</li>
          </ul>
          <p>
            Emails are delivered via{" "}
            <a
              href="https://resend.com/legal/privacy-policy"
              target="_blank"
              rel="noopener noreferrer"
            >
              Resend
            </a>
            . You can unsubscribe from all non-authentication emails in your
            notification settings or via unsubscribe links.
          </p>

          <h2>Third-Party Services</h2>
          <p>
            Your data is shared with these services solely to operate the
            platform:
          </p>
          <ul>
            <li>
              <strong>Mux</strong> — video processing and streaming
            </li>
            <li>
              <strong>Cloudflare</strong> — hosting, image hosting and traffic
              numbers
            </li>
            <li>
              <strong>Resend</strong> — email delivery
            </li>
            <li>
              <strong>Google Maps API</strong> — location search (your search
              queries are sent to Google when you set your location)
            </li>
            <li>
              <strong>Sentry</strong> — error monitoring and performance
              tracking
            </li>
            <li>
              <strong>Anthropic</strong> — answers on the ask page
            </li>
          </ul>
          <p>
            We do not sell your data. We may share information to comply with
            legal obligations.
          </p>

          <h2>Data Retention &amp; Deletion</h2>
          <p>
            Your data is retained as long as your account exists. Authentication
            codes expire after 5 minutes. Sessions expire after 30 days. If you
            delete your account, all associated data is deleted (cascading).
          </p>
          <p>
            You can request access, correction, or deletion of your data by
            contacting us.
          </p>

          <h2>Children</h2>
          <p>This site is not intended for users under 13.</p>

          <h2>Changes</h2>
          <p>This policy may be updated. Check back periodically.</p>

          <h2>Contact</h2>
          <p>
            Questions? Reach out at{" "}
            <a href="mailto:colby@jrnxf.co">colby@jrnxf.co</a>.
          </p>
        </div>
      </div>
    </>
  )
}
