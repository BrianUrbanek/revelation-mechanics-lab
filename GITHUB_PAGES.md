# Publishing Revelation Mechanics Lab on GitHub Pages

This is the v0.2 **static** mechanics tabletop workbench, with original SVG placeholder art, draggable dice and Approach/Operation cards. No backend is required.

## Repository bootstrap

1. Create a repository named `revelation-mechanics-lab` in the GitHub account that can be accessed from ChatGPT. An initial README is fine.
2. Add the files in this package **at the repository root** (not in a nested `site/` folder). In a connected ChatGPT session, the assistant can commit the files after the repository exists and is accessible.
3. Open your repository's **Settings → Pages**.
4. Under **Build and deployment**, set **Source** to **Deploy from a branch**; select **main** and **/(root)**, then save.
5. When GitHub finishes publishing, the site should be at `https://<owner>.github.io/revelation-mechanics-lab/` for that exact repository name. Verify the live URL from the Pages settings rather than assuming it is already active.

GitHub Pages serves static assets. It does not compile TypeScript. That is why the compiled `dist/` directory is intentionally checked into this prototype repository.

## Update process

1. Modify `src/` and content definitions.
2. Run `npm install` (first time) and `npm test`, which compiles and tests the engine.
3. Commit changed source **and** generated `dist/` files together.
4. Pushing to `main` automatically triggers a GitHub Pages republish (after Pages is enabled).

The `index.html` references `./style.css` and `./dist/main.js` with **relative paths**, so the project works at a Pages subpath without hardcoding a domain or repository name.

## Notes

- This release is a design experiment, not the production Godot game.
- Keep the GDD and TDD under `docs/` versioned alongside the code.
- Browser localStorage persists experiments **per origin and path**. The localhost version and the GitHub Pages version won't automatically share saved workspaces. Export/import JSON to transfer experiments.
- On GitHub Pages, all deployed HTML, JS, and CSS is publicly retrievable. Treat content stored here as publishable.
- GitHub Pages publishing settings may be unavailable for private repositories on some account plans; check your desired repository visibility before publishing.
