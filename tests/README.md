# Tests

Headless-Chrome checks for each part of the app (demo mode, no database needed).

1. From the project folder, serve the app: `python -m http.server 8765`
2. In this folder: `npm install`
3. Point to Chrome if it isn't at `/usr/bin/google-chrome`, e.g. on Windows (PowerShell):
   `$env:CHROME="C:\Program Files\Google\Chrome\Application\chrome.exe"`
4. Run one suite: `node tv.js http://localhost:8765 out`, or all: `npm test`

Screenshots go to `out/`. `fixtures/` holds the sample timetable photos and mosque CSV used by the tests.
