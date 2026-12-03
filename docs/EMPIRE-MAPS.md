# Empire maps: painted, 3D-ish, with a castle in every Realm

The Stars & Stripes Empire has a painted Realm map (`kog-realm-map-kingdoms-v1.png`): a vintage illustrated map in a gold frame, each Realm in its own bold color, and one 3D miniature landmark standing in each Realm. Every other Empire gets the same treatment, with a **castle** in each Realm, themed on a real castle from that region.

**How a painting is made:** the reference map for the Empire (`KOG Images/Map references/map-reference-XX.png`, drawn by `tools/make_map_refs.py`) gives the exact country shape, Realm borders and Realm colors. The Stars & Stripes (US) painting gives the style. `tools/make_map_art.py` sends both, plus the Empire's prompt below, to the image API. Once a painting exists, it gets lined up with the Kingdom outlines so tapping Realms and Kingdoms works, the same way as the Stars & Stripes map.

Each Realm's color on the reference must stay that color in the painting (green #2fae7a, pink #e0528a, gold #e6b12e, orange #ec7a32, purple #8b7cf6, blue #3a9be0): that's how the app tells the Realms apart.

## The shared instructions (sent with every Empire)

```
Image 1 is the reference map for this Empire. Trace it: the country must keep EXACTLY the same outline, size, proportions and position as in image 1 (do not stretch, bend, enlarge or rearrange it; the painted map must line up with image 1 if laid on top of it). Follow its Realm borders and its Kingdom lines exactly, and keep EXACTLY the Realm colors shown on it (green #2fae7a, pink #e0528a, gold #e6b12e, orange #ec7a32, purple #8b7cf6, blue #3a9be0). Image 2 is our finished American map: paint in exactly its style. A vintage illustrated map with an ornate gold frame, a deep teal sea with soft clouds, each Realm raised slightly like a relief map in its own bold color with a light painted texture, thin dark lines between the Kingdoms, and ONE detailed 3D miniature castle for each Realm, with a little putting green and a flag beside it, standing in the middle of its Realm unless the Empire's own instructions below say where. Keep each castle with its own Realm and don't paint over the borders more than you need to. Landscape. No text, no labels, no letters, no logos.
```

## One prompt per Empire

**Empire of the Isles (Great Britain)** `GB`
```
EMPIRE OF THE ISLES (Great Britain). Six Realms, each with its castle:
- GREEN, Realm of the Thistle (Scotland): Edinburgh Castle high on its volcanic crag, purple thistles and heather, a seaside links green.
- PINK, Realm of the Red Dragon (Wales): Caernarfon Castle with its banded many-sided towers, a red dragon banner, green valleys.
- GOLD, Realm of the Roses (Northern England): Bamburgh Castle on its rock above the North Sea dunes, red and white roses.
- ORANGE, Realm of the Forge (the Midlands): Warwick Castle above a river, glowing forge chimneys and a canal with narrowboats.
- PURPLE, Realm of the Heath (London, the South East and East): the Tower of London's white keep with its four corner turrets, heather and pines.
- BLUE, Realm of the Cliffs (South West England): St Michael's Mount, the castle on a tidal island off a rocky cove.
```

**Shamrock Empire** `IE`
```
IRISH EMPIRE (the whole island of Ireland). Four Realms, each with its castle:
- GREEN, Realm of the Emerald Throne (Leinster): Kilkenny Castle with its round corner towers over a river and a parkland green.
- PINK, Realm of the Wild Atlantic (Munster): the Rock of Cashel, a stone castle-cathedral on a green hill, Atlantic waves on the coast.
- GOLD, Realm of the Stone Walls (Connacht): Ashford Castle on the shore of a lake, criss-crossing stone walls.
- ORANGE, Realm of the Causeway (Ulster): the clifftop ruins of Dunluce Castle above hexagonal basalt columns stepping into the sea.
```

**Maple Leaf Empire** `CA`
```
CANADIAN EMPIRE. Four Realms, each with its castle:
- GREEN, Realm of the Lighthouse Coast (Atlantic Canada): the star-shaped Halifax Citadel fort with a red-and-white lighthouse on the rocks.
- PINK, Realm of the Maple Throne (Quebec and Ontario): Château Frontenac with its green copper roofs above a river, red maple trees.
- GOLD, Realm of the Golden Prairie (the Prairies): Lower Fort Garry's stone walls and bastions among golden wheat and tall grain elevators.
- ORANGE, Realm of the Northern Lights (British Columbia and the North): Hatley Castle among evergreens and snowy peaks under green northern lights.
```

**Golden Wattle Empire** `AU`
```
AUSTRALIAN EMPIRE. Three Realms, each with its castle:
- GREEN, Realm of the Coral Coast (Queensland, New South Wales and the ACT): the Spanish-style castle of Paronella Park in the rainforest by a waterfall, a turquoise reef offshore.
- PINK, Realm of the Southern Cross (Victoria, South Australia and Tasmania): a honey-colored sandstone castle among vineyards, the Southern Cross on its banner.
- GOLD, Realm of the Red Centre (Western Australia and the Northern Territory): a castle carved into a giant red rock rising from the desert, kangaroos nearby.
```

**Cherry Blossom Empire (Japan)** `JP`
```
CHERRY BLOSSOM EMPIRE (Japan). Japan is long and thin: keep the islands EXACTLY as thin as in image 1 and never widen them. Instead of standing on the land, each castle stands on its own small natural rocky islet (grey rock and green trees, NOT painted in a Realm color) in the sea right beside its own Realm, joined to it by a tiny arched bridge. Six Realms, each with its castle:
- GREEN, Realm of the Northern Snow (Hokkaido and Tohoku): Hirosaki Castle in snow with cherry blossoms, red-crowned cranes.
- PINK, Realm of the Eastern Capital (Kanto): Edo Castle's stone walls and gate with a city skyline behind, cherry blossoms.
- GOLD, Realm of the Sacred Mountain (Chubu): the black Matsumoto Castle over its moat, Mount Fuji behind.
- ORANGE, Realm of the Ancient Capital (Kansai): the white Himeji Castle, autumn maples.
- PURPLE, Realm of the Inland Sea (Chugoku and Shikoku): Matsuyama Castle on its hill above small islands and a red gate standing in the sea.
- BLUE, Realm of the Southern Isles (Kyushu and Okinawa): the red Shuri Castle on turquoise water, a smoking volcano behind.
```

**Black Eagle Empire (Germany)** `DE`
```
BLACK EAGLE EMPIRE (Germany). Four Realms, each with its castle:
- GREEN, Realm of the Northern Seas (Northern Germany): Schwerin Castle with its golden domes on an island in a lake, sailboats and North Sea dunes.
- PINK, Realm of the Rhine (Western Germany): Burg Eltz, the tall half-timbered castle in a wooded valley, vineyards on the Rhine.
- GOLD, Realm of the Linden Crown (Eastern Germany): the Wartburg on its forested hilltop, linden trees.
- ORANGE, Realm of the Alpine Castles (Southern Germany): Neuschwanstein's white towers before the snowy Alps.
```

**Three Crowns Empire (Sweden)** `SE`
```
THREE CROWNS EMPIRE (Sweden). Sweden is long and thin: keep the land EXACTLY as thin as in image 1 and never widen it. Instead of standing on the land, each castle stands on its own small natural rocky islet (grey rock and green trees, NOT painted in a Realm color) in the sea right beside its own Realm, joined to it by a tiny arched bridge. Three Realms, each with its castle:
- GREEN, Realm of the Midnight Sun (Norrland): a sparkling ice castle in the snow under the midnight sun, reindeer and pine forest.
- PINK, Realm of the Royal Lakes (Svealand): Gripsholm Castle's round red-brick towers on a lake shore.
- GOLD, Realm of the Rune Stones (Götaland): Kalmar Castle on the water with its round towers, rune stones in a green field.
```

**Jade Dragon Empire (China)** `CN`
```
JADE DRAGON EMPIRE (China). Six Realms, each with its castle:
- GREEN, Realm of the Great Wall (North China): a Great Wall watchtower on a mountain ridge, red palace gates behind.
- PINK, Realm of the Ice Lanterns (Northeast China): a glowing castle made of carved ice blocks in the snow.
- GOLD, Realm of the Eastern Pearl (East China): the Zhonghua Gate fortress of Nanjing's city wall, a garden pagoda and canals.
- ORANGE, Realm of the Pearl River (Central and South China): the many-roofed Yellow Crane Tower among tall green karst hills and a river.
- PURPLE, Realm of the Misty Mountains (Southwest China): a mountain fortress with curved roofs among misty peaks, pandas in bamboo.
- BLUE, Realm of the Silk Road (Northwest China): the Jiayuguan Pass fortress in the desert, a camel caravan.
```

**Fleur-de-Lis Empire (France)** `FR`
```
FLEUR-DE-LIS EMPIRE (France). Five Realms, each with its castle:
- GREEN, Realm of the Seine (Paris and the North): Mont-Saint-Michel on its tidal island, a river winding inland.
- PINK, Realm of Champagne (the East): Haut-Kœnigsbourg on a forested hill above rows of vineyards.
- GOLD, Realm of the Loire Castles (the West): Château de Chambord with its forest of chimneys and turrets beside a river.
- ORANGE, Realm of the Pyrenees (the South West): the walled city of Carcassonne with its pointed towers, mountains behind.
- PURPLE, Realm of the Riviera (the South East and Corsica): the Palais des Papes in Avignon, lavender fields and the blue sea.
```

**Tulip Empire (Netherlands)** `NL`
```
TULIP EMPIRE (Netherlands). Four Realms, each with its castle:
- GREEN, Realm of the Wadden (the North): the moated Menkemaborg manor-castle, seals on the tidal mudflats.
- PINK, Realm of the Canals (Holland and Utrecht): the moated Muiderslot castle with its four round towers, canal houses.
- GOLD, Realm of the Veluwe (the East): Doorwerth Castle on the river, purple heath and deer.
- ORANGE, Realm of the Dikes (the South): Heeswijk Castle, windmills along a dike, tulip fields.
```

**Silver Fern Empire (New Zealand)** `NZ`
```
SILVER FERN EMPIRE (New Zealand). New Zealand is long and thin: keep the land EXACTLY as thin as in image 1 and never widen it. Instead of standing on the land, each castle stands on its own small natural rocky islet (grey rock and green trees, NOT painted in a Realm color) in the sea right beside its own Realm, joined to it by a tiny arched bridge. Three Realms, each with its castle:
- GREEN, Realm of the Kauri Coast (upper North Island): a wooden castle among giant kauri trees, a harbor and green islands.
- PINK, Realm of the Fire Mountains (lower North Island): a stone castle on the slopes of a snow-capped volcano, geothermal steam.
- GOLD, Realm of the Southern Alps (South Island): Larnach Castle on its hill, the snowy Southern Alps and a fiord behind.
```

**Golden Sun Empire (Spain)** `ES`
```
GOLDEN SUN EMPIRE (Spain). Four Realms, each with its castle:
- GREEN, Realm of the Green Coast (the North): the Royal Palace of Olite's towers among green hills, the Atlantic coast.
- PINK, Realm of the Castles (the Centre): the Alcázar of Segovia on its rocky point like a ship's prow, golden plains.
- GOLD, Realm of the Mediterranean (the East and the Balearics): Peñíscola Castle on its rock in the sea, orange groves.
- ORANGE, Realm of the Alhambra (Andalusia and the Canaries): the Alhambra's red walls before the snowy Sierra Nevada, a volcano island offshore.
```

**Morning Calm Empire (South Korea)** `KR`
```
MORNING CALM EMPIRE (South Korea). Four Realms, each with its castle:
- GREEN, Realm of the Han River (Seoul and the capital area): Hwaseong Fortress's walls and gate, the Han River and a city tower behind.
- PINK, Realm of the Diamond Mountains (Gangwon and Chungcheong): Gongsanseong mountain fortress walls winding over rocky peaks.
- GOLD, Realm of the Silla Crown (Gyeongsang): Bulguksa's palace-like halls and stone stairs, round royal tomb mounds.
- ORANGE, Realm of the Bamboo Groves (Jeolla and Jeju): the walled Naganeupseong fortress village in a bamboo grove, Jeju's volcano offshore.
```

## The second wave

**Protea Empire (South Africa)** `ZA`
```
PROTEA EMPIRE (South Africa). The small country inside it (Lesotho) is not part of the Empire: paint it as plain, uncolored highland. Three Realms, each with its castle:
- GREEN, Realm of the Two Oceans (the Cape): the star-shaped Castle of Good Hope with Table Mountain behind, pink protea flowers, two seas meeting.
- PINK, Realm of the Gold Reef (the Highveld): a stone fort on a golden ridge with an old gold-mine headframe, grassland.
- GOLD, Realm of the Big Five (the Bushveld and KwaZulu-Natal): a thatched stone fort among acacia trees, an elephant and a lion nearby, the Drakensberg mountains.
```

**Jaguar Empire (Mexico)** `MX`
```
JAGUAR EMPIRE (Mexico). Five Realms, each with its castle:
- GREEN, Realm of the Copper Canyon (the North): a desert fortress on the rim of a deep red canyon, tall saguaro cacti.
- PINK, Realm of the Agave (the West and the Bajío): a colonial hacienda-castle among blue agave fields, a colorful hillside town.
- GOLD, Realm of the Pyramids (the Centre): Chapultepec Castle on its wooded hill, the Pyramid of the Sun behind.
- ORANGE, Realm of the Cloud Forest (the South): the San Juan de Ulúa sea fortress on the coast, misty green mountains behind.
- PURPLE, Realm of the Maya Coast (the Yucatán Peninsula): the clifftop castle-temple of Tulum above a turquoise sea, jungle.
```

**Gaucho Empire (Argentina)** `AR`
```
GAUCHO EMPIRE (Argentina). Argentina is long and thin: keep the land EXACTLY as thin as in image 1 and never widen it. Five Realms, each with its castle:
- GREEN, Realm of the Pampas (Buenos Aires and the Pampas): a grand estancia castle on the flat green grassland, a gaucho on horseback.
- PINK, Realm of the Painted Hills (the Northwest): an adobe fortress before the striped many-colored mountains, tall cardón cacti.
- GOLD, Realm of the Falls (the Northeast): a stone tower beside the thundering Iguazú waterfalls in the jungle.
- ORANGE, Realm of the Vineyards (Cuyo): a winery castle among rows of vines, the snowy peak of Aconcagua behind.
- PURPLE, Realm of the Glaciers (Patagonia): a lighthouse-castle on a rocky shore, a blue glacier and jagged granite peaks behind.
```

**Lotus Empire (India)** `IN`
```
LOTUS EMPIRE (India). Trace India's outline EXACTLY as in image 1 (same width, same coastline, same position): don't stretch it or move any Realm border, and keep each state in its own Realm's color from image 1 even where a castle scene is painted. Six Realms, each with its castle:
- GREEN, Realm of the Himalayas (North India): a white mountain palace on a slope below snowy Himalayan peaks.
- PINK, Realm of the Desert Forts (West India): the golden sandstone Jaisalmer Fort rising from the desert, camels.
- GOLD, Realm of the Ganges (Central India): the red sandstone Gwalior Fort on its hill, a river with lotus flowers.
- ORANGE, Realm of the Bengal Tiger (East India): a stone river fort in mangrove forest, a Bengal tiger.
- PURPLE, Realm of the Tea Hills (Northeast India): a hill fort among terraced green tea gardens and mist.
- BLUE, Realm of the Spice Coast (South India): the Mysore Palace with its domes, palm-lined backwaters and a houseboat.
```

**White Elephant Empire (Thailand)** `TH`
```
WHITE ELEPHANT EMPIRE (Thailand). Keep the long thin southern peninsula EXACTLY as thin as in image 1 and never widen it: the BLUE Realm's castle stands on its own small natural rocky islet (grey rock and green trees, NOT painted in a Realm color) in the sea beside it, joined by a tiny arched bridge. Six Realms, each with its castle:
- GREEN, Realm of the Teak Forests (the North): a golden hilltop temple-palace among misty teak forest.
- PINK, Realm of the Mekong (the Northeast): the stone Khmer castle of Phanom Rung on an old volcano, the Mekong River.
- GOLD, Realm of the River of Kings (Bangkok and the Centre): the Grand Palace with its gold spires beside a river with long boats.
- ORANGE, Realm of the Gem Coast (the East): a seaside fort on a sapphire bay with fruit orchards.
- PURPLE, Realm of the River Kwai (the West): a riverside fortress beside a bridge, jungle waterfalls, a white elephant.
- BLUE, Realm of the Andaman Sea (the South): a palace on limestone karst islands rising from an emerald sea, a long-tail boat.
```

**Falcon Empire (United Arab Emirates)** `AE`
```
FALCON EMPIRE (United Arab Emirates). Three Realms, each with its castle:
- GREEN, Realm of the Desert Pearl (Abu Dhabi): the white Qasr Al Hosn fort, golden dunes and a falcon.
- PINK, Realm of the Sky Towers (Dubai): the Al Fahidi Fort with its wind tower, a single very tall glittering tower behind.
- GOLD, Realm of the Mountain Coast (the Northern Emirates): the Fujairah Fort below the rugged Hajar Mountains by the sea.
```

**Laurel Empire (Italy)** `IT`
```
LAUREL EMPIRE (Italy). Five Realms, each with its castle:
- GREEN, Realm of the Alpine Lakes (the North West): Castello Sforzesco's tower, a blue Alpine lake and snowy peaks.
- PINK, Realm of the Lagoon (the North East): the Doge's Palace on the Venice lagoon, gondolas and the Dolomites behind.
- GOLD, Realm of the Seven Hills (the Centre): Castel Sant'Angelo by a river, Tuscan cypress hills and the Colosseum.
- ORANGE, Realm of the Volcano (the South): Castel dell'Ovo on the Bay of Naples, Mount Vesuvius smoking behind, lemon groves.
- PURPLE, Realm of the Two Islands (Sicily and Sardinia): a Norman castle above the sea, Mount Etna and a stone nuraghe tower.
```

**Viking Empire (Denmark)** `DK`
```
VIKING EMPIRE (Denmark). Keep every island EXACTLY where it is in image 1, with the same shape and size: Funen, Zealand, Lolland, Falster and Bornholm must not move, grow or merge, and the sea channels between them stay open. Paint the castles small, inside their own Realm, without covering the coastline. Two Realms, each with its castle:
- GREEN, Realm of the Longships (Jutland and Funen): Egeskov Castle on its lake, Viking longships on the sea and sand dunes.
- PINK, Realm of the Copper Spires (Zealand and Copenhagen): Kronborg Castle with its green copper spires by the sea, Frederiksborg behind.
```

**Fjord Empire (Norway)** `NO`
```
FJORD EMPIRE (Norway). Norway is long and thin: keep the land EXACTLY as thin as in image 1, in EXACTLY the same position and size, and never widen, shrink or shift it. Southern Norway must be fully visible in its own colors, never covered by an islet. Instead of standing on the land, each castle stands on its own small natural rocky islet (grey rock and green trees, NOT painted in a Realm color) in the open sea to the right of its own Realm, joined to it by a tiny arched bridge, and never overlapping any land. Three Realms, each with its castle:
- GREEN, Realm of the Ski Jumps (Eastern Norway): Akershus Fortress by the harbor, a ski jump on a snowy hill.
- PINK, Realm of the Pulpit Rock (Southern and Western Norway): Bergenhus Fortress beside a deep fjord, the flat-topped Pulpit Rock cliff.
- GOLD, Realm of the Aurora (Central and Northern Norway): Steinvikholm Castle on its islet, red fishing cabins and green northern lights.
```
