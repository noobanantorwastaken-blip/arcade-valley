# Pixazy: Elderglen

Pixazy is a browser-based 3D pixelated fantasy survival adventure. The world is rendered as a low-resolution voxel scene with an angled orthographic camera and crisp nearest-neighbour scaling.

## Features
- 3D voxel terrain, blocky trees, rocks, berry bushes, crystals, mushrooms and an adventurer.
- A generated 72×72 wilderness with meadows, shorelines, forest paths and hidden ponds.
- Resource gathering: wood, fiber, stone, berries, mushrooms and glowshards.
- Spirit, hunger and energy survival meters.
- Craftable campfires, tents, glow lanterns and forest picnics.
- Day/night lighting, glowing dusk wisps, campfire lights and lantern light.
- Field journal quests, minimap and local autosave.

## Controls
WASD / arrow keys to move; Shift to hustle; E to gather or interact; C to craft; Q to eat; L to toggle lantern; Esc to pause.

## Hosting
Static HTML, CSS and JavaScript. Three.js is loaded as an ES module from jsDelivr. No build command or local install is required.
Cloudflare Pages: Framework preset None, build command blank, output directory /.

## Save data
The current world save is stored in browser local storage on the current device. It is not uploaded to a server. Clearing browser site data may remove the save.
