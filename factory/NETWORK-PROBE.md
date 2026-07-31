# Network probe — outbound reachability from this build environment

**Date:** 2026-07-31 · **Probed from:** the agent build container (`/home/user/Trip-Planner`)
**Method:** `curl` with `--max-time 10`, no retries, one attempt per host.

## Verdict

**Every external endpoint on the Phase 0 verification list is blocked.** Not by the
targets — by this environment's egress proxy, which refuses the `CONNECT` tunnel outright.
The failure is `curl: (56) CONNECT tunnel failed, response 403` with `http_code=000`,
meaning **no TLS session was ever established and no request reached the target host**. We
learned nothing about the endpoints themselves, only about our own network position.

The proxy's own status endpoint confirms it, naming each host and the reason:

```
$ curl -sS "$HTTPS_PROXY/__agentproxy/status"
"recentRelayFailures": [
  { "kind": "connect_rejected",
    "detail": "gateway answered 403 to CONNECT (policy denial or upstream failure)",
    "host": "api.apify.com:443" },
  ... same for boards-api.greenhouse.io:443, api.lever.co:443,
      sam.gov:443, api.usaspending.gov:443
]
```

A control probe rules out "the network is simply down": hosts on the proxy's `no_proxy`
allowlist work fine.

## Results

| Endpoint | Reachable | HTTP code | Implication |
|---|---|---|---|
| `api.apify.com/v2/store` | **Blocked** (proxy 403 on CONNECT) | `000` — no response | **Diligence #0 in PLAN.md §3 cannot be executed here.** The store earnings-distribution pull, and the monthly payout-pool-vs-catalog tripwire, must run from the founder's machine or a CI runner with open egress. This is a scheduling dependency, not a design problem. |
| `boards-api.greenhouse.io/v1/boards/stripe/jobs` | **Blocked** (proxy 403 on CONNECT) | `000` | ATS feed shape cannot be confirmed from here. Job-feed actors must be built against **captured fixtures**, which is the model the harness already assumes. The ToS review (×6 ATS vendors) is a reading task and is unaffected. |
| `api.lever.co/v0/postings/netflix?mode=json` | **Blocked** (proxy 403 on CONNECT) | `000` | Same as Greenhouse. Note both are documented public JSON APIs — no scraping needed once egress exists, which keeps these among the cheapest actors to build and the least likely to break. |
| `sam.gov` | **Blocked** (proxy 403 on CONNECT) | `000` | The SAM.gov prospect-list download that Surface 2's distribution plan leans on (PLAN.md §3) is a founder-machine task. |
| `api.usaspending.gov` | **Blocked** (proxy 403 on CONNECT) | `000` | Same. Federal spend data is a public bulk API; nothing about the block suggests it is unavailable in general. |
| *(control)* `registry.npmjs.org` | Reachable | `200` | Confirms the block is a per-host policy allowlist, not a dead network. npm, PyPI, crates.io and a few others are explicitly in `no_proxy`. |

## What this changes about the factory's design

**Nothing — by construction.** The offline-first design in `/factory/harness` predates this
probe and holds independently of it:

1. **The harness runs extraction against stored HTML fixtures.** No network, no Docker, no
   Apify account, no `node_modules`. Everything in `/factory` is stdlib-only Node.
2. **The repair loop verifies against the same fixtures.** A repair loop that needs the
   live internet to confirm a fix cannot run unattended at 3am — which is exactly when
   upstream sites change and exactly when the target may be the thing that is down. Offline
   verification is the correct design even in an environment with open egress.
3. **The breakage generator synthesises its corpus locally**, so the Phase 1 fix-rate gate
   can be measured here.

The parts of Phase 0 that genuinely need the network are the parts that need the founder
anyway (see `/factory/README.md` § "Founder-gated vs local"): publishing an actor, payout
setup, and pulling live store analytics.

## Reproducing

```bash
for url in \
  "https://api.apify.com/v2/store?limit=1" \
  "https://boards-api.greenhouse.io/v1/boards/stripe/jobs" \
  "https://api.lever.co/v0/postings/netflix?mode=json" \
  "https://sam.gov/" \
  "https://api.usaspending.gov/api/v2/references/agency/456/" ; do
  curl -sS -o /dev/null -w "%{http_code} $url\n" --max-time 10 "$url" || true
done
```

Do not "fix" this by disabling TLS verification or unsetting `HTTPS_PROXY`. If these hosts
need to be reachable from an agent environment, they must be added to the proxy's
allowlist; until then, fixtures are the interface to the outside world.
