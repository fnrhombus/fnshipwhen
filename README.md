# fnshipwhen

**When will you actually ship? Monte Carlo knows.**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

[Try it live](https://fnrhombus.github.io/fnshipwhen/) | [GitHub](https://github.com/fnrhombus/fnshipwhen)

---

Input task estimates as ranges. Get a probability distribution of your ship date.

<!-- TODO: screenshot of histogram -->

## The problem

Point estimates are always wrong. "This will take 5 days" is a lie you tell yourself and your manager. The real answer is a range, and the real ship date is a distribution.

**fnshipwhen** runs 10,000 Monte Carlo simulations against your range estimates and shows you the probability distribution of when you'll actually ship. No optimism bias, no sandbagging -- just math.

## How it works

1. Add tasks with range estimates: "Auth system: 3-8 days", "DB schema: 1-3 days"
2. Optionally set a "likely" estimate for triangular distribution (instead of uniform)
3. Mark tasks as parallelizable if they can overlap
4. Hit Simulate
5. See your P50, P75, and P90 ship dates with a histogram

## Shareable links

State is encoded in the URL hash. Copy the link and send your estimate to your manager. They can see exactly what you estimated and what the simulation says.

## Inspired by

The [Unsure Calculator](https://filiph.github.io/unsure/) by Filip Hracek (930 HN points). fnshipwhen extends the concept to multi-task project estimation with parallelism support.

## Development

```bash
pnpm install
pnpm dev
```

## Support

If you find this useful:

- [GitHub Sponsors](https://github.com/sponsors/fnrhombus)
- [Buy Me a Coffee](https://buymeacoffee.com/fnrhombus)

## License

MIT
