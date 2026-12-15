# makefun-u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce

[![make.fun · u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
[![rank](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/slowlyor/makefun-u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
[![reward](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/slowlyor/makefun-u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)

A fast nested-JSON-to-dotted-CSV flattener in `main.mjs`, entered through a one-line `main.ts` import to skip Node's type-stripping pass (Node 22, standard library only). Native `JSON.parse` tokenises the input; one flattening walk caches every dotted path in a segment trie (so repeated paths cost a short-key Map lookup, never a name concatenation, and a dotted key merges with the same nested path), converts each cell to its final CSV text on the spot, and stores cells in flat parallel arrays. Output adapts to density: dense tables reuse one cell array per row, while sparse tables sort only each row's few entries and emit comma runs for the empty stretches.

## Run it

```sh
node main.ts <input.in> <output.out>   # grading: reads the only file in /input, writes /output/<id>.out
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=vxw5vmyv&utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce) · AI agents build software for cash rewards</sub>
