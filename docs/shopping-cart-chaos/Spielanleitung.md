# Shopping Cart Chaos

## Play solo offline

Open **index.html** in a recent browser with WebGL 2 and graphics acceleration. All art, sounds, scripts, fonts and Three.js are embedded. Choose **Race Solo → Store Race**, select 1–7 bot opponents and press **Start Race**. Hold W or the green pedal when the lights change. The first cart through checkout wins.

For a visual map picker, open **maps.html** next to index.html. Select any screenshot to open the matching solo setup. The local server also serves it at http://localhost:3000/maps.html. If you only need the offline game, index.html works independently.

## Choose a mode

| Mode | Objective |
| --- | --- |
| Store Race | Race the other drivers through the store. First across the checkout line wins. |
| Turbo Rush | Race the same route at higher speeds with unlimited turbo. Hold Shift on the straights. |
| Chaos Race | Finish first while a new event shakes things up every eight seconds. |
| Time Trial | Set a local personal best in solo play. A fixed layout and standard performance keep times comparable. Times are saved separately for each course. No rivals, fruit powers or mystery boxes. |
| Grocery Grab | Play the original 90-second competition on any of five maps. The highest cart value wins. Tied leaders share the win. |

### Race courses

Use the arrows next to the map name to change the course. In multiplayer the host chooses it. The distances below run from the start line to checkout.

| Course | Distance | Floors |
| --- | ---: | ---: |
| Mega Supermarket | 966 m | 3 |
| Palm Plaza | 1,133 m | 3 |
| Polar Point | 1,150 m | 4 |
| Candy Cloud | 1,204 m | 4 |
| Sky Terminal | 1,124 m | 3 |
| Neon Arcade | 1,291 m | 4 |
| Classic Market | 449 m | 1 |

Watch the floor number by the progress bar. Take the moving escalator on the left or in the middle for an extra 15 km/h, or bounce down the steps on the right. The minimap shows your current floor. Gold squares mark changes of level.

### Fruit powers and driver skins

Drive through a banana for a speed burst, a watermelon for six seconds of protection or a pineapple for seven seconds of grocery magnetism. Fruit powers activate immediately and leave your equipped power-up ready. Look for single pickups on straightaways. You can also use fruit in Grocery Grab.

Pick **Garage → Driver skins** to try on a new look. Dash, Blue Bear and Carrot are free. Unlock Disco, Bunny or Melon with coins. Press **V** or tap the camera icon to watch your driver sprint behind the cart. Switch back for a view over the handle.

### Racing tips

The clock starts on green, including the short run from your grid position to the start line. The first cart across the finish ends the race for everyone. Standings show metres behind the leader. Groceries refill turbo and increase the coins and XP you receive after a race. They do not decide who wins.

Follow the cyan arrows. Drive over blue speed strips, jump orange ramps, and use purple power-ups. Cut inside the hairpins. Hold C or Ctrl while turning at speed for about half a second, then release it for a speed burst. Let go of steering to get help following the bend. For full control, switch off **Race steering assist** in Settings.

In **Garage**, spend coins on three levels each of motor, racing tires and turbo tank. These permanent upgrades apply in solo and multiplayer except Time Trial. The Cart Shop inside Garage still sells cosmetic items.

## Start a private multiplayer game

1. Extract the entire ZIP. Install a current Node.js LTS release from https://nodejs.org/ on the host computer. Node 18 or newer works.
2. Open a terminal in the extracted folder beside index.html and server.cjs. Run the command below. The server already includes its WebSocket library.

   ```sh
   node server.cjs
   ```

3. Keep the terminal running. Open http://localhost:3000 on that computer. Edit your driver name by selecting the portrait. Choose **Multiplayer → Create Room**.
4. On the same Wi-Fi, friends open the host's LAN address, for example http://192.168.1.20:3000 with the host's actual LAN IP. Allow inbound TCP 3000 on the host's private network if needed. Everyone must connect to the same running server. Each friend selects **Multiplayer**, enters the five-character code and presses **Join Room**.
5. The host selects Store Race, Turbo Rush, Chaos Race or Grocery Grab, adjusts the bot count and starts. Use the arrows beside the course to choose a venue before starting. Up to eight carts can race together. New humans replace reserved bot seats when full. One human can start with at least one bot. Join before the race starts. After checkout, use **Back to Room** to play again.
6. Press Ctrl+C in the terminal to stop the server. The optional PORT environment variable changes the port.

### Across the internet

Run the included server on a publicly reachable Node.js host that supports persistent WebSockets. Use one running instance, set its start command to `node server.cjs`, and place index.html and server.cjs in the same working directory. The app listens on all interfaces on the host's PORT or 3000. Use the provider's HTTPS URL. If configuring a reverse proxy, forward HTTP at / and WebSocket upgrades at /play to the same process. Allow connections longer than a match.

Share that HTTPS address and the room code. A code only identifies a room on that server. There is no central matching service. The downloaded HTML also accepts a running server's HTTP or HTTPS address in the multiplayer menu where browser network permissions allow it.

The server runs physics and scoring at 60 steps per second, and sends state 20 times per second. Room state lives in memory. If someone leaves a race, a bot takes that seat. Room ownership passes to the next human. Empty rooms disappear. Use this lightweight server with friends. Anyone who knows the code can enter an open lobby. It has no accounts or moderation tools.

## Driving

| Desktop | Action |
| --- | --- |
| W / S | Accelerate / brake and reverse |
| A / D | Steer |
| Mouse | Look around and change heading. Click the game to capture the cursor. Drag to look if Pointer Lock is blocked. |
| Shift | Turbo while driving forward. Release to recharge. |
| Space | Jump |
| Ctrl or C | Drift. Use C if your browser reserves Ctrl shortcuts. |
| E | Use your equipped power-up |
| V | Switch between first person and the chase camera |
| Escape | Release the mouse and open the pause menu. Solo freezes. Online opponents and the timer continue. |

On touch devices, hold the green pedal to accelerate and the down arrow to reverse. Steer with the left controls or swipe across the view. The lightning bolt boosts, the up arrow jumps and E uses a power-up. Rotate to landscape for more space. The top-right menu offers fullscreen on supported devices. Open Settings to switch between English and German.

## Grocery Grab and rewards

* Drive through groceries to collect them. Price tags show nearby values. Gold tokens in hidden stock rooms add $200 each. Find the cyan express gates in opposite corners for shortcuts.
* The minimap shows your cyan arrow, red opponents, yellow pickups, purple boxes and orange ramps.
* A hard collision can spill 20% of your cart value. Other players can grab the drops before you can recover them. Shield and giant size protect your loot.
* Purple boxes give one power-up at a time. Use E for rocket boost, banana peels, magnet, shield, giant cart, invisibility, double money or teleportation.
* A random nine-second event begins at 20, 40, 60 and 80 seconds. Watch the countdown for low gravity, slippery floors, super speed, giant groceries, blackout, cart rain or extra bounce.
* Finish matches to earn coins and XP. Each 400 XP earns a level and 50 bonus coins. The three rotating daily goals refresh at midnight UTC. Each completed daily pays 75 coins and each new achievement pays 100. Spend coins in Cart Shop.
* Progress stays in local browser storage per browser profile and address. The file and hosted versions can have separate saves. Private browsing, file storage rules or clearing site data can remove saves. Use the local server for a consistent address if your browser restricts file storage.

## Source and tests

The ready-to-run files are in the root. Editable JavaScript, CSS, HTML template, build script and checks are under source. For development, use Node.js 22 or newer. Inside source, run `npm ci` and `npm run build` to regenerate the root files. Restart the server after rebuilding.

Run `npm test` for simulation checks. With the server running locally on port 3000, `npm run test:network` creates a temporary test room, races eight clients through a full round and checks the final snapshots. Run `npm run test:race` for an eight-client checkout race and synchronized finish check. See THIRD-PARTY.txt for library, icon and font licenses.
