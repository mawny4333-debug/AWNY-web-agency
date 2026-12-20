# AWNY web backend

## Run locally
1. Install Node.js 20+.
2. `cd backend && npm install`
3. Copy `.env.example` to `.env` and configure values.
4. `npm start`

## Deploy
Deploy this folder as a Node web service (for example Render). Add environment variables from `.env.example`. Set `FRONTEND_ORIGIN` to the exact GitHub Pages origin `https://mawny4333-debug.github.io`. Keep `OPENAI_API_KEY` only on the backend; never put it in frontend files.

After deployment, set `window.AWNY_CONFIG.API_BASE_URL` in the site's `config.js` to the backend URL. GitHub Pages serves the frontend only; it does not run this Node backend. The chat stores messages in SQLite on the backend host. Confirm that the chosen host provides persistent disk storage before relying on SQLite persistence.
