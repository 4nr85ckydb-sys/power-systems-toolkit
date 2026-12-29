# Contributing

Thanks for considering a contribution.

1. Open an issue describing the engineering problem or proposed improvement.
2. Include equations, units, assumptions, and a trustworthy reference where relevant.
3. Add tests for normal cases, boundary cases, and invalid inputs.
4. Keep public functions typed and document units in docstrings.
5. Run `pytest` before opening a pull request.

Do not present an output as code-compliant unless the relevant standard, edition,
installation conditions, and calculation method are explicitly implemented and verified.

## Check GridLab

Install the Python development extras and Node.js 22+ before running
`python -m pytest`. Without Node, the JavaScript test is skipped.

For a full browser pass, run these commands from the repository root.

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node web/smoke.cjs
```

The browser test checks four viewport sizes, edited demand, fault phasors,
CSV and Excel downloads, cable screening, relay grading and reference checks. Pass a deployed site
URL as the final argument to check a deployment.

## Publish the static site

The Pages source is the root of the separate `gh-pages` branch. After
verifying changes on main, copy only the HTML, production CSS and JS,
LICENSE.txt and NOTICE.txt from web/ to that branch. Preserve .nojekyll.
Check the deployed site before announcing it.
