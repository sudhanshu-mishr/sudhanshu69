# Sudhanshu Mishra — Motion Studio

Independent portfolio for VLSI, AI research and creative software.

## Local AnimatorKit editor

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. The installed `@animatorkit/editor` plugin opens the development editor; named timelines and tracks are in `motion-studio.js`. Before editing animation code, read `node_modules/@animatorkit/editor/docs/agents.md`. The project-specific instruction is in `AGENTS.md`.

## Production

```sh
npm run build
npm run preview
```

The build copies the self-hosted Anime.js 5 runtime and the static site into `dist/`; the editor and development endpoints are not deployed. Native scrolling drives reversible circuit-board and mechanical sequences. The original populated PCB separates from the copper and substrate layers, and the mechanical assembly changes from a shaded model to drafting ink as the camera rotates. Reduced-motion preferences receive a static presentation.

Hardware illustrations are conceptual—not a fabricated PCB or validated mechanical CAD model. AURA, SARA.ai and research claims retain their documented development status.

Production URL: https://sudhanshu69.vercel.app/
