# Pixazy

Pixazy is a browser-based pixel-art creation studio. Draw on a crisp pixel canvas, experiment with a colour palette, save your pieces to a private local gallery and export transparent PNGs.

## Pixel editor

- Pencil, eraser, fill bucket, colour picker, line, rectangle and ellipse tools.
- Brush sizes from 1 to 5 pixels, optional filled shapes and a toggleable pixel grid.
- Canvas sizes from 16×16 to 64×64.
- Undo and redo, image import, PNG export and three starter artworks.
- Save and reopen artwork in the local gallery. Artwork is stored in the current browser on the current device.

## Hosting

- Static HTML, CSS and JavaScript. No build command or local install is required.
- Cloudflare Pages framework preset: **None**.
- Build command: leave blank.
- Build output directory: **/** (repository root).

## Privacy and storage

Saved artworks stay in the browser's local storage. They are not uploaded to a server and are not visible to other users. Export a PNG to share an artwork or keep a backup. Clearing browser site data may remove locally saved artwork.

The repository retains the original Arcade Valley game editor source files, but the Pixazy homepage now loads only the pixel-art editor.
