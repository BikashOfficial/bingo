# React + Vite

## Deploying room invites on Vercel

Deploy the Vite frontend on Vercel. The repository root and `client` both have a Vercel configuration for opening invite links directly, including after a refresh.

1. Run `npm start` from `server` on a Node.js host that keeps one Socket.IO process running. Room membership and game state live in that process, so hosts and guests must reach the same instance.
2. Set the server's `CLIENT_URL` to the public Vercel site origin, such as `https://your-app.vercel.app`. To allow additional frontend origins, enter them as a comma-separated list. Restart the room server after changing this value.
3. Set `VITE_SOCKET_URL` in the Vercel project to the room server's public HTTPS origin, then redeploy. Vite reads this value at build time. Set it for the Preview environment too if previews should support joining rooms.

Create a shared room on the deployed home page and copy its invite link. Open the link in a separate browser session and join with a different name. Both players can then open Bingo, Dots & Boxes, and Chat from the home page using the same room membership. Guests can also type the shared invitation code on the home page.

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
