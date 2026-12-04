// The pictures behind the menu choices. Each choice has two or more, with the realistic Kings and Queens mixed
// together; one is picked at random each time the app opens (tools/make_menu_art.py paints them).
export const MENU_ART = {
  ranked: ['ranked-a', 'ranked-b'],
  casual: ['casual-a', 'casual-b'],
  'ranked-h2h': ['ranked-h2h-a', 'ranked-h2h-b'],
  'ranked-duos': ['ranked-duos-a', 'ranked-duos-b'],
  'casual-h2h': ['casual-h2h-a', 'casual-h2h-b'],
  'casual-duos': ['casual-duos-a', 'casual-duos-b'],
  remix: ['remix-a', 'remix-b'],
  compass: ['compass-a', 'compass-b'],
};
export const menuFiles = () => Object.values(MENU_ART).flat().map((n) => `assets/menu/${n}.webp`);

const chosen = Object.fromEntries(Object.entries(MENU_ART).map(([k, list]) => [k, list[Math.floor(Math.random() * list.length)]]));
/** The picture for a menu choice this visit, like 'assets/menu/ranked-b.webp'. */
export const menuArt = (k) => `assets/menu/${chosen[k]}.webp`;

// The stylesheet reads them as --art-ranked, --art-casual, … (full addresses, so they work from any page).
for (const k of Object.keys(MENU_ART)) {
  document.documentElement.style.setProperty(`--art-${k}`, `url("${new URL(menuArt(k), document.baseURI).href}")`);
}
