# typos.ai [![License][LicenseIMGURL]][LicenseURL] [![NPM version][NPMIMGURL]][NPMURL] [![Build Status][BuildStatusIMGURL]][BuildStatusURL] [![Coverage Status][CoverageIMGURL]][CoverageURL]

[NPMURL]: https://npmjs.org/package/typos.ai "npm"
[NPMIMGURL]: https://img.shields.io/npm/v/typos.ai.svg?style=flat
[BuildStatusURL]: https://github.com/coderaiser/typos.ai/actions?query=workflow%3A%22Node+CI%22 "Build Status"
[BuildStatusIMGURL]: https://github.com/coderaiser/typos.ai/workflows/Node%20CI/badge.svg
[LicenseURL]: https://tldrlegal.com/license/mit-license "MIT License"
[LicenseIMGURL]: https://img.shields.io/badge/license-MIT-317BF9.svg?style=flat
[CoverageURL]: https://coveralls.io/github/coderaiser/typos.ai?branch=master
[CoverageIMGURL]: https://coveralls.io/repos/coderaiser/typos.ai/badge.svg?branch=master&service=github

CLI tool to fix typos after [`typos`](https://github.com/crate-ci/typos), for cases like:

```
error: `Deply` should be `Deploy`, `Deeply`
  ╭▸ 1.md:1:1
  │
1 │ Deply the code to production
  ╰╴━━━━━
```

When context needed to figure out for the world should be placed instead.

## Install

```
npm i typos.ai -g
```

(installs `node-llama-cpp`, about 800 MB on Linux because it ships several GPU builds)

## Usage

```sh
typos --write-changes --format json | typos.ai
```

or let it run `typos` itself:

```sh
TYPOS_AI_RUN=1 typos.ai
```

`typos` fixes typos with a single correction. `typos.ai` resolves the rest with a small local
language model (SmolLM2-135M, ~105 MB, downloaded on first run to `~/.cache/typos.ai`). No API key,
no network inference. When the model is not confident (margin below `TYPOS_AI_MIN_MARGIN`), it rescores with more context (1, 3, then 6 lines each side) and uses the best candidate found. Typos without suggestions are skipped silently (set `TYPOS_AI_VERBOSE=1` to print them) and the exit code stays 0.

```sh
typos.ai models list|pull|path
```

| Env | Default | Meaning |
|---|---|---|
| `TYPOS_AI_HOME` | `~/.cache/typos.ai` | cache for the model |
| `TYPOS_AI_MODEL` | `smol` | registry name or path to a `.gguf` |
| `TYPOS_AI_MIN_MARGIN` | `3` | minimum score gap between best and second candidate |
| `TYPOS_AI_PREFIX` | see `DEFAULT_PREFIX` in `lib/engine/score.js` | text scored in front of every candidate; set to a space to effectively disable |
| `TYPOS_AI_VERBOSE` | | print skipped typos (no suggestions) |
| `TYPOS_AI_DRY` | unset | print decisions, do not write files |
| `TYPOS_AI_OFFLINE` | unset | never download |
| `TYPOS_AI_THREADS` | min(cpus, 4) | llama.cpp threads |
| `TYPOS_AI_RUN` | unset | run `typos --write-changes --format json` internally |

`TYPOS_AI_KEY` is no longer used (Groq was removed in 2.0.0).

## Benchmark

`bench/dataset.json` holds real ambiguous entries from the [`typos`](https://github.com/crate-ci/typos)
dictionary (typos with more than one possible correction), each paired with a short context sentence
that makes exactly one candidate correct. `bench/run.js` runs the actual `createEngine` / `pickCorrection`
/ `decide` pipeline against them and reports accuracy and score margins, so changes to the model, scoring,
or margin threshold can be checked against a fixed baseline instead of guessing.

```sh
npm run bench         # human-readable table + summary
npm run bench:json    # machine-readable report

# bench uses the same defaults as the CLI (DEFAULT_PREFIX, margin 3);
# compare against the old behavior with:
BENCH_PREFIX=' ' TYPOS_AI_MIN_MARGIN=1 npm run bench
```

The model is downloaded to the usual cache on first run.

The first run of this benchmark (50 cases) found that with no prefix and `TYPOS_AI_MIN_MARGIN=1`, the
model confidently (margin 4.5-11.8) confused the `install`/`uninstall` family every time - a systematic
bias, not noise, since avg margin on correct picks was 12.1 vs 5.1 on wrong ones. A generic, topic-neutral
prefix (`DEFAULT_PREFIX` in `lib/engine/score.js`) narrowed that margin enough that raising
`TYPOS_AI_MIN_MARGIN` to 3 turns those into safe skips instead of silent bad fixes - at the cost of
skipping more low-confidence cases overall (16% vs 4% of this set). Both are now the defaults; override
either env var to go back to the old behavior and compare. If accuracy is still too low for a typo family
after tuning both knobs, that's the point to consider a small fine-tune (e.g. LoRA) on domain text instead.

## License

MIT
