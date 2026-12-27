import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Navigation } from "@/components/landing/navigation";
import { Button } from "@/components/ui/button";

/**
 * Privacy Policy for the website and the SDA Kawangware mobile app.
 *
 * Google Play rejects a policy that is not clearly labelled, so the page opens
 * with a "Privacy Policy" heading. The mobile app's Profile → Privacy Policy
 * button opens this page, and the Play Console listing should use this URL.
 * The "#delete-account" section is the account deletion URL for Play.
 */

const PRIVACY_LAST_UPDATED = "27 December 2026";
const PRIVACY_CONTACT_EMAIL = "admin@sdakawangware.org";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "Privacy Policy for the SDA Church Kawangware website and mobile app: what we collect, why, who we share it with, and how to delete your data.",
  alternates: { canonical: "/privacy" },
};

function Section({ id, title, children }: { id?: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="space-y-3 scroll-mt-24">
      <h2 className="text-xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export default function PrivacyPolicyPage() {
  const mail = `mailto:${PRIVACY_CONTACT_EMAIL}`;
  return (
    <div className="min-h-screen">
      <Navigation />
      <main className="container mx-auto px-4 pt-8 pb-16">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Home
          </Link>
        </Button>

        <article className="max-w-3xl mx-auto mt-6 space-y-8 text-sm leading-relaxed md:text-base">
          <header className="space-y-2">
            <h1 className="text-3xl md:text-4xl font-bold">Privacy Policy</h1>
            <p className="text-muted-foreground">Last updated: {PRIVACY_LAST_UPDATED}</p>
            <p>
              This Privacy Policy explains how Seventh-day Adventist Church Kawangware (&ldquo;the
              church&rdquo;, &ldquo;we&rdquo;) handles your personal information when you use the
              website www.sdakawangware.org and the SDA Kawangware mobile app (together, &ldquo;the
              service&rdquo;). We follow the Kenya Data Protection Act, 2019.
            </p>
          </header>

          <Section title="Information we collect">
            <ul className="list-disc pl-6 space-y-2">
              <li>
                <strong>Account details:</strong> your name and phone number, and your email
                address if you give it. We use your phone number to sign you in with a one-time
                code.
              </li>
              <li>
                <strong>Giving records:</strong> the amount, date, giving category, M-Pesa
                transaction code and paying phone number of each contribution, and pledges you make
                to church campaigns.
              </li>
              <li>
                <strong>Church membership:</strong> your departments, roles, family members you
                add (including children you give for), event registrations and prayer requests you
                send.
              </li>
              <li>
                <strong>Device information (app):</strong> a notification token so we can send you
                church notices, and crash reports that help us fix errors. Crash reports do not
                include your contribution details.
              </li>
              <li>
                <strong>Website usage:</strong> anonymous page-visit statistics.
              </li>
            </ul>
            <p>The app does not collect your location, contacts, photos or files.</p>
          </Section>

          <Section title="How we use your information">
            <ul className="list-disc pl-6 space-y-2">
              <li>To sign you in and keep your account secure.</li>
              <li>To record your giving, send you receipts and show you your giving history and statements.</li>
              <li>To keep the church&rsquo;s financial books and reports.</li>
              <li>To send announcements, event reminders and campaign updates you choose to receive.</li>
              <li>To run church departments and campaigns you take part in.</li>
            </ul>
            <p>We do not sell your information or use it for advertising.</p>
          </Section>

          <Section title="Who we share it with">
            <p>
              We share information only with services that help us run the church&rsquo;s systems,
              and only what each one needs:
            </p>
            <ul className="list-disc pl-6 space-y-2">
              <li>Safaricom M-Pesa, to process payments.</li>
              <li>Our SMS and WhatsApp providers, to send sign-in codes, receipts and notices.</li>
              <li>Google Firebase, to deliver app notifications.</li>
              <li>Our hosting and error-reporting providers, to run the service and fix problems.</li>
            </ul>
            <p>
              Church treasurers, administrators and department leaders can see the records they
              need for their role. We may disclose information if the law requires it.
            </p>
          </Section>

          <Section title="How we protect it">
            <p>
              All data is sent over encrypted HTTPS connections. Access to records is limited by
              role, and money screens in the app cannot be captured in screenshots.
            </p>
          </Section>

          <Section title="How long we keep it">
            <p>
              We keep your account while you are a member or use the service. Giving records are
              part of the church&rsquo;s financial books, so we keep them for as long as the law and
              church accounting rules require, even after an account is closed.
            </p>
          </Section>

          <Section title="Children">
            <p>
              The service is meant for adults. Parents and guardians may record giving for their
              children; children do not need their own account. If you believe a child has given
              us personal information, contact us and we will remove it.
            </p>
          </Section>

          <Section title="Your rights">
            <p>
              You can ask to see, correct or delete your personal information, or object to how we
              use it. You can turn notifications off at any time in the app settings or on your
              phone.
            </p>
          </Section>

          <Section id="delete-account" title="Delete your account and data">
            <p>
              To delete your account, email{" "}
              <a href={mail} className="font-medium text-primary underline">
                {PRIVACY_CONTACT_EMAIL}
              </a>{" "}
              with your name and registered phone number, asking for account deletion. We delete your account, profile, family members, prayer
              requests and notification tokens within 30 days. Giving records are kept as described
              above, but are no longer linked to an account you can sign in to.
            </p>
          </Section>

          <Section title="Changes to this policy">
            <p>
              We will post any changes on this page and update the date at the top.
            </p>
          </Section>

          <Section title="Contact us">
            <p>
              Seventh-day Adventist Church Kawangware, Nairobi, Kenya.
              <br />
              Email:{" "}
              <a href={mail} className="font-medium text-primary underline">
                {PRIVACY_CONTACT_EMAIL}
              </a>
            </p>
          </Section>
        </article>
      </main>
    </div>
  );
}
