# Sudhanshu Mishra — portfolio

An independent portfolio for VLSI, AI research and creative software. Static HTML, CSS and JavaScript; no build step or runtime dependencies.

## Run locally

Run `python -m http.server 8000` in this directory and open `http://localhost:8000`.

## Design and motion

- Native page scrolling with one sticky AURA assembly scene. Its components and normalized SVG paths respond to scroll progress, including reverse scrolling.
- Independent entrance sequences for typography, speech illustrations, project artwork and off-duty objects.
- Motion can be paused in the navigation. Device reduced-motion preferences present complete, static content.
- Scroll work uses a single queued animation frame. Layout measurements are refreshed on size and content changes. Ambient animations pause outside the viewport.
- Portrait and a subset of Manrope are served locally; there are no external scripts, font requests or analytics. Manrope's OFL license is in `assets/manrope-OFL.txt`.

## Content

AURA execution and verification are ongoing; pipeline, SoC integration and physical design are roadmap work. Hardware artwork illustrates the architecture concept. SARA's data preparation pipeline is distinguished from future model training. The Outsourced Mind is an unpublished research direction.

## Deployment

The Vercel project `sudhanshu69` deploys the `main` branch. Production URL: https://sudhanshu69.vercel.app/
