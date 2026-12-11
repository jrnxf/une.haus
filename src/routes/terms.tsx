import { createFileRoute } from "@tanstack/react-router"

import { PageHeader } from "~/components/page-header"
import { seo } from "~/lib/seo"

export const Route = createFileRoute("/terms")({
  component: RouteComponent,
  head: () =>
    seo({
      title: "terms of service",
      description: "terms of service for une.haus",
      path: "/terms",
    }),
})

function RouteComponent() {
  return (
    <>
      <PageHeader maxWidth="max-w-3xl">
        <PageHeader.Breadcrumbs>
          <PageHeader.Crumb>terms</PageHeader.Crumb>
        </PageHeader.Breadcrumbs>
      </PageHeader>
      <div className="mx-auto w-full max-w-3xl p-4">
        <div className="prose prose-sm prose-neutral dark:prose-invert max-w-none">
          <h1>Terms of Service</h1>

          <h2>Overview</h2>
          <p>
            By accessing or using une.haus, you agree to be bound by these Terms
            of Service.
          </p>

          <h2>Use of Service</h2>
          <p>
            You agree to use the service only for lawful purposes and in
            accordance with these terms. You are responsible for maintaining the
            confidentiality of your account credentials.
          </p>

          <h2>User Content</h2>
          <p>
            You retain ownership of content you submit. By posting content, you
            grant une.haus a non-exclusive license to use, display, and
            distribute that content within the platform.
          </p>

          <h2>Eligibility</h2>
          <p>
            You must be at least 13 years old to use une.haus. Your use is also
            governed by our <a href="/privacy">privacy policy</a>.
          </p>

          <h2>Public Content</h2>
          <p>
            Profiles, posts, comments, chat messages, videos, game entries and
            trick submissions are visible to others. Trick and glossary
            submissions may be reviewed, edited, or rejected. Only post content
            you have the right to share, including videos of other riders.
          </p>

          <h2>Riding Is Risky</h2>
          <p>
            Unicycling and the tricks, games and challenges on une.haus carry a
            risk of injury. You take part at your own risk and are responsible
            for your own safety.
          </p>

          <h2>Ask &amp; AI Answers</h2>
          <p>
            Answers on the ask page are written by an AI model and may be wrong.
            Check anything that matters. Use of ask may be limited per day.
            Outside apps you connect to une.haus can only read content, and you
            are responsible for the apps you approve.
          </p>

          <h2>Acceptable Use</h2>
          <p>You agree not to:</p>
          <ul>
            <li>Violate any applicable laws or regulations</li>
            <li>Harass, abuse, or harm other users</li>
            <li>Upload malicious software or interfere with the service</li>
            <li>
              Attempt to gain unauthorized access to any part of the service
            </li>
            <li>Spam, scrape the service, or abuse its rate limits</li>
            <li>Post content that infringes someone else's rights</li>
          </ul>

          <h2>Termination</h2>
          <p>
            We reserve the right to suspend or terminate your account at any
            time for violations of these terms or for any other reason at our
            discretion.
          </p>

          <h2>Disclaimer</h2>
          <p>
            The service is provided &quot;as is&quot; without warranties of any
            kind, either express or implied.
          </p>

          <h2>Changes</h2>
          <p>
            We may update these terms from time to time. Continued use of the
            service after changes constitutes acceptance of the updated terms.
          </p>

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
