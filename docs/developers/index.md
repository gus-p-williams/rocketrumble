# Developers

The apps are static web pages written as plain ES modules, with no build step: what is in
`docs/app/` is what the browser runs. MkDocs builds these guides, copies `docs/app/`
unchanged, and GitHub Actions publishes both to GitHub Pages. Much of the code is adapted
from the [Shake project](https://github.com/gus-p-williams/utahshake).

```bash
mkdocs serve          # full site: http://127.0.0.1:8000/
node tools/serve.mjs  # apps only: http://127.0.0.1:8001/app/
npm test              # unit tests (Node 22+)
node tools/smoke-check.mjs site   # after mkdocs build -d site: the apps in headless Chrome
```

Project context, constraints and status are in `CLAUDE.md` at the top of the repository.

- [Architecture](architecture.md): the files, how the Launch Explorer works, running and
  checking locally.
- [Data sources](data-sources.md): data centers, the DataSource interface, units, launches,
  the offline samples and credits.
- [Adding an app](adding-an-app.md): the steps and the checks.
