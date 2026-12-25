# Phase 17.7 performance testing

Run `npm run verify:performance` from the project root after installing dependencies and starting MongoDB on 127.0.0.1 port 27017. No application server or provider key is needed. The runner starts Express on an ephemeral loopback port and creates a unique local database. It removes that database during normal teardown.

## Workload

The runner prepares 102 catalog recipes, ten synthetic accounts, 24 pantry batches and 40 scan records per account. It excludes registration, seeding and one warm-up cycle from the measured traffic. Each client runs ten cycles with one outstanding request at a time and no pause between requests. Each cycle reads the dashboard, pantry with summary, compact scan history and recipe matches, then consumes one unit of stock. Starting positions vary by account.

The client runs in a separate Node process. Each request has an eight-second timeout. The command fails on request errors, unexpected response data, missing requests or incorrect persisted quantities or versions. It reports timings without imposing an unapproved production service target. A failed stage stops the ramp.

The latest aggregate report is written to `backend/performance-results/latest.json` and excluded from Git. HTTP times include reading and parsing response bodies. Percentiles use nearest rank. MongoDB times come from successful driver commands and can include network and scheduling delays. Server CPU and sampled memory exclude the client and MongoDB processes. Peak RSS and heap are sampled every 50 ms. The server remains warm between stages.

## Local observations

On Windows with Node 26.14.0, the final run completed all 800 requests, including 160 verified stock writes, with zero failures.

| Users | Requests | Successful requests/s | Median ms | p95 ms | p99 ms | MongoDB p95 ms | Peak RSS MiB |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 50 | 86.85 | 7.60 | 21.50 | 55.44 | 3 | 172.89 |
| 5 | 250 | 166.82 | 24.97 | 51.10 | 75.26 | 8 | 191.00 |
| 10 | 500 | 154.92 | 55.04 | 113.25 | 143.77 | 20 | 216.16 |

At ten users, recipe matching had the highest route p95 at 143.77 ms. Stock updates were next at 88.93 ms. Peak JavaScript heap reached 94.34 MiB and event-loop delay p95 was 24.46 ms. An earlier run under different local load measured 205.89 ms overall p95 and 106.71 successful requests/s at ten users. Repeat measurements under comparable conditions before interpreting changes.

These short, closed-loop runs do not establish production capacity or rule out memory leaks. They exclude external network latency, live AI calls, login load and sustained traffic. Run `npm run verify:backend` for query-plan and metrics regression tests and `npm run verify:frontend` for client bundle budgets.
