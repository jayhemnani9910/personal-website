# 0019. A circuit breaker and an SLO for the LLM route

- **Status:** Accepted
- **Date:** 2026-12-23
- **Related:** [ADR 0010](0010-operational-counters-for-the-llm-route.md) (the counters both of these read), [ADR 0013](0013-retry-a-streamed-simulation-while-nothing-has-been-sent.md) (the retry the breaker sits in front of)

## Context

When Gemini is down, every visitor waits through up to two attempts, as long as
55 seconds, to be offered the prepared example they could have had at once. Each
of those runs also spends one of the day's 200.

ADR 0010 recorded the failures a breaker would read and left the breaker for
later. It also noted that its counters are lifetime totals, so nothing could say
whether the route is doing well this month.

## Decision

**A breaker in `src/lib/breaker.ts`.** Five provider failures in a row (`http_429`,
`http_5xx`, `timeout`, `network`) open it for 60 seconds. After that one run is
let through as a probe, and its result closes or reopens the breaker. A bad
answer or a rejected key does not count: the provider is up.

It is checked after the cache, so saved answers still work during an outage, and
before the daily budget, so a skipped run costs nothing. State is in Redis, since
function instances do not share memory. With no store it lets every call through,
the same rule as the rate limiter.

**An SLO in `src/lib/fde-slo.ts`.** 95% of the runs that need the model get an
answer, over 30 days, from one good and one bad counter per UTC day. Cache hits
are left out, because they would pass with the model down. Runs the breaker skips
count as bad, because otherwise an outage would improve the number.

**A page, `/how-it-works`,** shows both live, next to the other patterns, their
trade-offs and what was left out.

## Consequences

During an outage visitors are told at once and pointed at the prepared example.

The breaker adds one Redis read before each model call, and a few commands after
the answer has been sent.

At this traffic five failures can take a while to collect, so the first few
visitors of an outage still wait. A streak older than ten minutes is forgotten.

At low volume the SLO is jumpy: one failure in ten runs reads as 90%. The page
shows the run count beside the rate for that reason. It starts from zero on the
day this ships, because the old counters have no dates.

## Compliance

`src/lib/breaker.test.ts` covers opening, the single probe, both probe results and
failing open. `src/lib/fde-slo.test.ts` covers the window and what counts.
`route.test.ts` drives the real handler until the breaker opens, and checks that
the model is not called and the budget is not spent.

## Notes

The page reads the numbers in the browser from the existing `GET /api/fde-sim`,
so it stays static.
