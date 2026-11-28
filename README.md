# North Elm household book

A static household budget for November 2026. Open it from `app/` with no build and no network:

```sh
node serve.ts
```

Then visit http://localhost:8080. The sample month (North Elm: plan, ledger, bills, and jars) is in the page. Edits stay in this browser. Plan has "Restore the November sample".

`main.ts` copies `app/` and `screenshots/` and writes `dossier.json` for the make.fun hand-in. Set `MAKEFUN_OUTPUT_DIR` when you are not running in the grader.

MIT License.
