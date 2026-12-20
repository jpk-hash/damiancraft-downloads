/* Set enabled only after the public backend passes the multiplayer checks. */
window.WebgamesMultiplayer = Object.freeze({
  enabled: false,
  baseUrl: "",
  endpoint(game) {
    if (!this.enabled || !this.baseUrl)
      throw Error("Der Mehrspieler-Server ist noch nicht freigeschaltet.");
    const u = new URL("/v1/" + game, this.baseUrl);
    u.protocol = u.protocol === "https:" ? "wss:" : "ws:";
    return u.href;
  },
});

if (
  window.WebgamesMultiplayer.enabled &&
  /\/worldglitch\//.test(location.pathname)
) {
  const m =
    document.querySelector('meta[name="wg-server"]') ||
    document.head.appendChild(document.createElement("meta"));
  m.name = "wg-server";
  m.content = window.WebgamesMultiplayer.endpoint("worldglitch") + "/ws";
}
