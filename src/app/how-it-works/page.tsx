import type { Metadata } from "next";
import Link from "next/link";
import { pageMetadata } from "@/lib/page-metadata";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { CARD, DOT, DOTS, H1, H2, HIGHLIGHT, KICKER, LABEL, LEDE, SHELL, WRAP } from "@/components/desk";
import { SloCard } from "./SloCard";

export const metadata: Metadata = pageMetadata({
  title: "How this site works",
  description:
    "The system design behind jayhemnani.in: caching, rate limits, a circuit breaker and an SLO, with the code for each, and what was left out on purpose.",
  path: "/how-it-works",
});

const REPO = "https://github.com/jayhemnani9910/personal-website/blob/main/";

// What POST /api/fde-sim does, in order. Keep in step with the route.
const STEPS = [
  { name: "Rate limit", what: "8 runs a minute per visitor" },
  { name: "Cache", what: "the same brief gets its saved answer" },
  { name: "Circuit breaker", what: "skips a model that keeps failing" },
  { name: "Daily budget", what: "200 runs a day, for everyone" },
  { name: "Gemini", what: "up to two tries, 55 seconds in all" },
  { name: "Check and stream", what: "each section is checked, then sent" },
];

const PATTERNS = [
  {
    name: "Rate limiting",
    file: "src/lib/ratelimit.ts",
    how: "A counter in Redis per visitor per minute. The counter's key is a hash, so no IP address is stored.",
    cost: "A fixed window lets a burst through at the edge of two minutes. A sliding window would fix that, for more Redis work than this traffic deserves.",
  },
  {
    name: "Caching",
    file: "src/app/api/fde-sim/route.ts",
    how: "Pages come from Vercel's CDN. Model answers are saved in Redis for 30 days under a hash of the brief, the prompt and the model.",
    cost: "Changing the prompt empties the cache in one go. That beats serving answers from an old prompt.",
  },
  {
    name: "Circuit breaker",
    file: "src/lib/breaker.ts",
    how: "Five provider failures in a row stop calls for 60 seconds. Then one run goes through as a test, and its result decides.",
    cost: "At low traffic, five in a row can take a while to add up. A lower number would trip on ordinary bad luck.",
  },
  {
    name: "Retries with a deadline",
    file: "src/app/api/fde-sim/route.ts",
    how: "One retry, only for failures a retry can fix, and only before anything has reached the browser. Both tries share one deadline.",
    cost: "An answer that breaks halfway stays broken. Retrying then would mix two different answers on one screen.",
  },
  {
    name: "Graceful degradation",
    file: "src/components/fde/FdeConsole.tsx",
    how: "If the model is down or over budget, you are offered the closest prepared example, labelled as a demo. If Redis is down, the limits switch off and the site keeps working.",
    cost: "With Redis down, nothing here caps the model bill. I chose a working page over a strict limit.",
  },
  {
    name: "Metrics",
    file: "src/lib/fde-metrics.ts",
    how: "Every run records its outcome, why any try failed, how long it took and the tokens it used. The numbers are public at /api/fde-sim.",
    cost: "One more Redis round trip per run, sent after the answer so you do not wait for it.",
  },
  {
    name: "Health checks",
    file: ".github/workflows/uptime.yml",
    how: "Every six hours a scheduled job requests the main pages and one API route. If any fails, I get an email.",
    cost: "An outage can go unseen for up to six hours. Fine for a portfolio, not for a product.",
  },
];

const LEFT_OUT = [
  { name: "Sharding and read replicas", why: "All the data is a few counters, saved answers and a guestbook. One small Redis holds it." },
  { name: "Message queues", why: "Nothing here is slow enough to need one. Small jobs run right after the response is sent." },
  { name: "Microservices, service mesh", why: "One person, one deploy. Splitting it would add network calls and nothing else." },
  { name: "Logins, OAuth, JWT", why: "There are no accounts, so there is nothing to sign in to." },
  { name: "WebSockets", why: "The simulator only sends one way, so a plain streamed response does the job." },
  { name: "Leader election, consensus", why: "No server here holds state that others must agree on. Redis is the one place they share." },
];

const ROW = "grid gap-2 border-t-[1.5px] border-dashed border-tr-hairline py-5 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)] sm:gap-6";
const BODY = "text-[15px] leading-[var(--tr-lh-body)] text-tr-text-mute";
const LINK = "underline hover:text-tr-text";

export default function HowItWorksPage() {
  return (
    <>
      <SiteHeader />
      <main id="main-content" className="bg-tr-bg text-tr-text">
        <section className={`${WRAP} ${SHELL} pb-10 pt-[clamp(40px,6vw,72px)]`}>
          <p className={`${KICKER} mb-4`}>/how-it-works · the system design</p>
          <h1 className={H1}>
            Small site, <span className={HIGHLIGHT}>real failure modes.</span>
          </h1>
          <p className={`${LEDE} mt-6 max-w-[60ch]`}>
            This site gets about 25 page views a day, so most of system design does not apply to it. One part does: the{" "}
            <Link href="/fde" className={LINK}>
              FDE simulator
            </Link>{" "}
            calls an AI model that is slow, costs money and sometimes fails. Here is how it copes, with the code, and what I
            left out.
          </p>
        </section>

        <section aria-labelledby="path-h2" className={`${WRAP} ${SHELL} pb-12`}>
          <h2 id="path-h2" className={`${H2} mb-4`}>
            What happens when you press run
          </h2>
          <p className={`${LEDE} mb-6 max-w-[60ch]`}>Each step can end the run early, and the cheap ones come first.</p>
          <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {STEPS.map((step, i) => (
              <li key={step.name} className={`${CARD} p-5`}>
                <p className="flex items-center gap-2.5 text-[17px] font-bold leading-snug">
                  <span className={DOT} style={{ background: DOTS[i % DOTS.length] }} aria-hidden="true" />
                  <span>
                    {i + 1}. {step.name}
                  </span>
                </p>
                <p className={`${BODY} mt-2`}>{step.what}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="slo-h2" className={`${WRAP} ${SHELL} pb-12`}>
          <h2 id="slo-h2" className={`${H2} mb-4`}>
            The promise, and how it is going
          </h2>
          <p className={`${LEDE} mb-6 max-w-[60ch]`}>
            The target: 95% of runs that need the model get an answer, over 30 days. Cached answers do not count, because they
            would hide an outage. Runs the breaker skips count as failures.
          </p>
          <SloCard />
        </section>

        <section aria-labelledby="patterns-h2" className={`${WRAP} ${SHELL} pb-12`}>
          <h2 id="patterns-h2" className={`${H2} mb-4`}>
            The patterns, and what each one costs
          </h2>
          <ul>
            {PATTERNS.map((p) => (
              <li key={p.name} className={ROW}>
                <div>
                  <h3 className="text-[17px] font-bold leading-snug">{p.name}</h3>
                  <a className={`${LINK} mt-1.5 inline-block font-mono text-[12px] text-tr-text-mute`} href={`${REPO}${p.file}`}>
                    {p.file.split("/").slice(-2).join("/")}
                  </a>
                </div>
                <div className={`${BODY} space-y-2`}>
                  <p>{p.how}</p>
                  <p>
                    <span className={LABEL}>trade-off</span> {p.cost}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="left-out-h2" className={`${WRAP} ${SHELL} pb-[clamp(4rem,8vw,6rem)]`}>
          <h2 id="left-out-h2" className={`${H2} mb-4`}>
            What I left out
          </h2>
          <ul>
            {LEFT_OUT.map((x) => (
              <li key={x.name} className={ROW}>
                <h3 className="text-[17px] font-bold leading-snug">{x.name}</h3>
                <p className={BODY}>{x.why}</p>
              </li>
            ))}
          </ul>
          <p className={`${LEDE} mt-6 max-w-[60ch]`}>
            The longer reasoning is in the{" "}
            <a className={LINK} href="https://github.com/jayhemnani9910/personal-website/tree/main/docs/adr">
              decision records
            </a>
            . For a problem that does need queues, replicas and retries, see{" "}
            <Link className={LINK} href="/projects/webhook-relay">
              Webhook Relay
            </Link>
            .
          </p>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
