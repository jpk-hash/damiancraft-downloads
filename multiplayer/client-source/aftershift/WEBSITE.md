# Put AFTERSHIFT on your website

Use the **Website kit** for static hosting. It contains the built solo game, a sample page that embeds it, and these instructions. The full project download includes the Node.js multiplayer server.

## Install the solo game

1. Unzip the Website kit on your computer.
2. Upload the entire `aftershift/` folder to a directory on your site such as `/games/aftershift/`. Keep its files and folders together.
3. Visit `/games/aftershift/` on your site to play. Serve it over HTTP or HTTPS. Opening `index.html` directly from your file manager can block the JavaScript modules.

Keep the trailing slash in the URL when linking to the folder. The web build loads its code, fonts, textures, and artwork relative to that folder.

## Embed the solo game

Use the included `example.html` as a starting point. If you use a website builder, paste this in a custom HTML block and update the `src` and link if your folder has a different name.

```html
<iframe
  src="/games/aftershift/"
  title="AFTERSHIFT — The World After Midnight"
  allow="fullscreen"
  allowfullscreen
  loading="lazy"
  style="display:block;width:100%;height:clamp(420px,78svh,960px);border:0;border-radius:12px;background:#101819">
</iframe>
<p><a href="/games/aftershift/">Open AFTERSHIFT full screen</a></p>
```

If your site builder adds an iframe sandbox, it must allow scripts and same-origin access for the game and its autosave. Adding `allow-pointer-lock` enables mouse capture. The game also supports drag-to-look and touch controls. Use a browser with WebGL 2 and hardware acceleration. High graphics enables ambient occlusion and bloom on supported hardware. Auto and Low are available for slower devices.

Solo saves are stored in the browser for the site's origin. Playing on another domain starts a separate local save.

## Host multiplayer

Use the full project download on a machine or service that runs Node.js 22.12+ and supports WebSocket upgrades. Run these commands in the extracted project directory:

```sh
npm ci
npm test
npm run build
PORT=3000 npm start
```

Use your site's HTTPS reverse proxy to direct the game origin to that service, including WebSocket upgrades on `/multiplayer`. A dedicated host such as `play.example.com` lets you keep your main website on static hosting and embed the game as an iframe. Players use the same game origin before sharing a room code.

The Node build serves solo and multiplayer. Rooms and player kits live in server memory. A server restart clears active rooms. Browser-local solo saves carry no server account requirement.

## Verify your upload

- Launch Survival, check that the safehouse and radio load, then answer Dispatch.
- Open the city map, set a waypoint, and search for supplies in a house. Check that the hotbar icons load. Equip a foundation with **6**, place it, then undo it with **Z**.
- Try the embedded game on a touch device, and test its full-screen link.
- For multiplayer, create a private room and join it from a second browser.

## Rebuild the standalone folder from source

```sh
npm ci
VITE_SOLO_PREVIEW=true VITE_WEBSITE_KIT=true npm run build -- --outDir dist-website
```

Upload the contents of `dist-website/` as the game folder.
