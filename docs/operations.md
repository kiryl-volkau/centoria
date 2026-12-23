# Operating one world

## First launch

Build for one local machine. Start with a single documented command, persistent named volumes and loopback-only administration. Detect occupied ports, an unavailable container daemon, architecture mismatches and missing optional providers. Report what is missing. Never overwrite an existing configuration or connect a previous run's accounts automatically. Use a local password with a secure hash and an expiring session. Local sign-in does not authorize provider usage.

Start paused. The Keeper reviews the board, initial food, population, available providers, profiles and actual usage limits. Connect inference only through a supported opt-in route. Voice and external product access are separate. Default external use is zero. A missing connection yields a visible setup state. Never populate a world with staged conversation while waiting.

## Provisional resource envelope

These are starting ceilings for a machine with 64 GiB of memory. They are not benchmarks, simultaneous guarantees or a reason to claim capacity. Use separate accounting for host services and the container budget. Reserve headroom for the OS, browser and coding tools. Make limits editable before observation.

| Workload | Initial ceiling | What happens when full |
| --- | --- | --- |
| Simulation, database and physics | 2 CPU cores and 3 GiB | Lower requested acceleration, then pause at a consistent event boundary |
| Two occupied desks including browser, editor and terminal | 1 CPU core and 2 GiB each | Queue another occupant locally. Stop abandoned displays without killing deployed software |
| Per-island repository, library, feed and internal routing | 1 CPU core and 2 GiB combined per island | Show degraded service, retain files and backlog within limits |
| Build pool | One job at a time, 1 CPU core, 1 GiB and 90 wall seconds | Report job error, keep the previous healthy release |
| Hosted applications | Two active slots per island, each 0.25 CPU, 256 MiB and 64 processes | Refuse a new deployment explicitly or let an authorized maintainer choose what to stop |
| Firmware | 256 KiB source and 32 KiB durable state per board, 8 MiB guest heap, aggregate workers 512 MiB | Bound wake rate and instruction time. Stop a faulty controller visibly without freezing the world |

Start with a 16 GiB total container ceiling if available. Keep the simulation outside that pool when running on the host. Check actual capacity before provisioning. If the machine has less headroom, reduce active desktops or app slots explicitly. Keep separate per-island storage quotas. Begin with 2 GiB per desk, 2 GiB shared service storage per island and 256 MiB writable state per hosted application. Warn at 80% of a quota. Keep at least 15 GiB free on the host. Pause new writes before exhaustion. Never delete resident work or history automatically to free space.

## Time and limits

Offer pause, human time, one simulated day per minute, a week per minute and maximum safe pace. Display target, achieved simulated days per minute, population, decisions waiting, active mechanisms, pending service calls and current limiter. A week per minute means 10,080 times normal speed. A continuously active 60 Hz scene would demand 604,800 physics steps per real second. Update sleeping things at their next threshold. Never skip a possible witness, interruption, contact, signal or irreversible health event.

Reserve each external call against remaining wall-clock caps before dispatch. Track turns, tokens, concurrency, retries, session totals and an optional monetary cap only where units and prices are known. Apply both per-run and rolling real-time limits. No fallback billing. If cost cannot be bounded for a required money limit, disable that route. Set a stop date, a wall deadline and a maximum population. Pause on disconnect of an essential provider, unmet authority, storage pressure or exhausted allowance. Report which limit stopped the run and where to resume.

## Away and recovery

Explicitly enable away mode. After the last visitor leaves and a short grace period expires, keep the service alive at the selected pace. Unheard speech is text plus duration. No client rendering or voice synthesis. Active controllers, social posts, jobs, households and health still matter. Closing a tab alone never authorizes new spending. An awake server is required. Do not treat machine sleep or a host restart as elapsed civilization. No catch-up births, losses or injuries during an outage.

Rotate consistent checkpoints with a journal cursor and service volume manifest. Keep two recovery checkpoints plus the most recent clean stop, within a configured reserve. Freeze new mutations, drain or record outstanding receipts, then checkpoint. Validate compatible board and schema versions before resuming. Always reopen paused. Never erase a world to solve a failed migration.

## Keeper's first observation

For an initial observation, use the small board and a finite short horizon. Extend it when the operator chooses. The Keeper can leave a world unattended, return, read the [chronicle](experience.md#returning-after-a-long-absence) and inspect the reasons for any pause. Before a long run expose food availability, population viability, disk headroom and real usage projection based on observed calls. No invented throughput or projections from missing data.
