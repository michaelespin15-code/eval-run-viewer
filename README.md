# Eval run viewer

I changed my agent. Which test callers got better, which got worse, and what
exactly did the agent say?

This page opens two saved eval runs of a dental-office booking agent side by
side. It lists every test case with its pass count in each run, puts the cases
that changed first, and lets you open any case to read the caller and the agent
as a conversation, with the tool calls and each failed check in words.

![Run A and run B for one case, side by side](docs/screenshot.png)

The runs are real saved results of an agent that used gpt-4o-mini, with three
repeats per case. Everyone in them is invented. They were copied from the
`evals` branch of my booking-agent project (commit f06c4a4).

## Run it

You need Node 22. There is no server, no key and no network call at run time.

    npm ci
    npm run dev        # http://127.0.0.1:5173
    npm test           # unit and component tests
    npm run build      # static site in dist/, serve it with any static host
    npm run preview    # http://127.0.0.1:4173

Other commands: `npm run typecheck`, `npm run lint`.

To refresh the data from a booking-agent checkout:
`npm run data -- <path to booking-agent>`.

## How it decides

- A run of a case passes only if the file says `passed` is true and its
  `status` is "finished". A crashed or timed-out run never counts as a pass.
- Any comparison counts only the cases both runs have. A case in one run only is
  listed on its own and is never called better or worse.
- Per case, A and B are pass counts such as 2 of 3. Same count: "same".
  A move of one run (1 of 3 to 2 of 3): "one run apart", because with three
  repeats one run can be chance. A move of two or more: "better" or "worse".
  If the two runs have a different number of repeats, the pass rates are
  compared and a gap smaller than one run of the larger side is "one run apart".
- The summary names the parts that differ between the two runs (prompt, rules,
  case file, graders and so on), from the hashes the eval runner saves. It warns
  when the cases or graders changed, because then the test moved too.
- "Changed" shows better, worse and one run apart. "Failing" shows a case where
  any repeat did not pass in either run.
- The page address holds the two runs, the case and the repeat, for example
  `#a=before-fixes&b=after-fixes&case=rule_double_booking&repeat=2`. Back and
  forward work.

You can also open your own `results.json` as run A or run B. The file is checked
first. If something is wrong, the page says which field and what it found, for
example `cases[0].runs[0].passed should be true or false but is the text "yes"`.

The saved runs include one agent run twice with nothing changed. On the 24 cases
both cover, two are one run apart and none is called better or worse. That is
one pair of runs, so it supports the rule and does not prove it.

## Limits

- It reads one results format, the one the booking-agent eval runner writes: a
  list of cases, each with its repeats. Other formats are refused with a message.
- Three repeats cannot prove a small change. "Better" on 0 of 3 to 2 of 3 is a
  signal to look at, not a measurement of how much better.
- The caller's lines come from the current case file. If a case was edited after
  an old run, the old run would show the new wording.
- A file opened from your computer is not saved and cannot be put in a link.
- The page fetches its data files, so open it through a static server, not as a
  file from disk.

## Code

TypeScript with `strict` and `noUncheckedIndexedAccess`, React and Vite. The
only runtime dependencies are `react` and `react-dom`. Logic lives in `src/lib`
(parse, compare, filter, link state) and is tested apart from the components.
