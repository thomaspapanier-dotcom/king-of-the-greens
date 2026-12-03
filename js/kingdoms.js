// Kingdoms, Realms and Empires. Every player belongs to a Kingdom (the state, province, county or
// prefecture they sign up in), Kingdoms are grouped into Realms, and the Realms of a country make up its Empire.
// Leaderboards and challenges compare them.
//
// Kingdom codes: U.S. states use their two letters (FL); everywhere else the code starts with the Empire
// (GB-surrey, IE-kerry, CA-ON, AU-NSW, JP-13, DE-BY, FR-IDF, KR-11). Outlines: js/usmap.js (U.S.) and js/empiremaps.js (the rest).

export const STATES = {
  AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut',
  DE: 'Delaware', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa',
  KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan',
  MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire',
  NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma',
  OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee',
  TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming',
};

// The six Realms of the Stars & Stripes Empire. All 50 states are covered exactly once.
export const REALMS = [
  { id: 'ivy', name: 'Realm of the Ivy Crown', region: 'Northeast', suit: 'spades', states: ['CT', 'DE', 'ME', 'MD', 'MA', 'NH', 'NJ', 'NY', 'PA', 'RI', 'VT'] },
  { id: 'magnolia', name: 'Realm of the Magnolia Throne', region: 'Southeast', suit: 'hearts', states: ['AL', 'AR', 'FL', 'GA', 'KY', 'LA', 'MS', 'NC', 'SC', 'TN', 'VA', 'WV'] },
  { id: 'plains', name: 'Realm of the Golden Plains', region: 'Midwest', suit: 'clubs', states: ['IL', 'IN', 'IA', 'KS', 'MI', 'MN', 'MO', 'NE', 'ND', 'OH', 'SD', 'WI'] },
  { id: 'desert', name: 'Realm of the Desert Sun', region: 'Southwest', suit: 'diamonds', states: ['AZ', 'NM', 'OK', 'TX'] },
  { id: 'peaks', name: 'Realm of the High Peaks', region: 'Mountain West', suit: 'spades', states: ['CO', 'ID', 'MT', 'NV', 'UT', 'WY'] },
  { id: 'pacific', name: 'Realm of the Pacific Tide', region: 'West Coast', suit: 'clubs', states: ['AK', 'CA', 'HI', 'OR', 'WA'] },
];

// ---------- the other Empires ----------
const NAMES = {
  // Great Britain (counties; Northern Ireland plays in the Shamrock Empire, like golf does)
  'GB-highland': 'Highland', 'GB-moray': 'Moray', 'GB-aberdeenshire': 'Aberdeenshire', 'GB-angus': 'Angus', 'GB-perthshire': 'Perthshire',
  'GB-fife': 'Fife', 'GB-stirlingshire': 'Stirlingshire', 'GB-east-lothian': 'East Lothian', 'GB-lothians': 'Edinburgh & the Lothians',
  'GB-clyde': 'Glasgow & the Clyde', 'GB-ayrshire': 'Ayrshire', 'GB-dumfries': 'Dumfries & Galloway', 'GB-borders': 'Scottish Borders',
  'GB-argyll': 'Argyll & Bute', 'GB-isles': 'The Scottish Isles',
  'GB-gwynedd': 'Gwynedd', 'GB-clwyd': 'Clwyd', 'GB-powys': 'Powys', 'GB-dyfed': 'Dyfed', 'GB-glamorgan': 'Glamorgan', 'GB-gwent': 'Gwent',
  'GB-northumberland': 'Northumberland', 'GB-tyne-wear': 'Tyne & Wear', 'GB-durham': 'County Durham', 'GB-north-yorkshire': 'North Yorkshire',
  'GB-east-yorkshire': 'East Yorkshire', 'GB-south-yorkshire': 'South Yorkshire', 'GB-west-yorkshire': 'West Yorkshire', 'GB-cumbria': 'Cumbria',
  'GB-lancashire': 'Lancashire', 'GB-merseyside': 'Merseyside', 'GB-manchester': 'Greater Manchester', 'GB-cheshire': 'Cheshire',
  'GB-lincolnshire': 'Lincolnshire', 'GB-derbyshire': 'Derbyshire', 'GB-nottinghamshire': 'Nottinghamshire', 'GB-leicestershire': 'Leicestershire & Rutland',
  'GB-northamptonshire': 'Northamptonshire', 'GB-staffordshire': 'Staffordshire', 'GB-shropshire': 'Shropshire', 'GB-herefordshire': 'Herefordshire',
  'GB-worcestershire': 'Worcestershire', 'GB-warwickshire': 'Warwickshire', 'GB-west-midlands': 'West Midlands',
  'GB-london': 'London', 'GB-kent': 'Kent', 'GB-surrey': 'Surrey', 'GB-east-sussex': 'East Sussex', 'GB-west-sussex': 'West Sussex',
  'GB-hampshire': 'Hampshire', 'GB-isle-of-wight': 'Isle of Wight', 'GB-berkshire': 'Berkshire', 'GB-oxfordshire': 'Oxfordshire',
  'GB-buckinghamshire': 'Buckinghamshire', 'GB-bedfordshire': 'Bedfordshire', 'GB-hertfordshire': 'Hertfordshire', 'GB-essex': 'Essex',
  'GB-cambridgeshire': 'Cambridgeshire', 'GB-norfolk': 'Norfolk', 'GB-suffolk': 'Suffolk',
  'GB-cornwall': 'Cornwall', 'GB-devon': 'Devon', 'GB-somerset': 'Somerset', 'GB-dorset': 'Dorset', 'GB-wiltshire': 'Wiltshire',
  'GB-gloucestershire': 'Gloucestershire', 'GB-bristol': 'Bristol',
  // Ireland (the whole island: 32 counties)
  'IE-dublin': 'Dublin', 'IE-wicklow': 'Wicklow', 'IE-wexford': 'Wexford', 'IE-kilkenny': 'Kilkenny', 'IE-carlow': 'Carlow', 'IE-kildare': 'Kildare',
  'IE-meath': 'Meath', 'IE-louth': 'Louth', 'IE-westmeath': 'Westmeath', 'IE-longford': 'Longford', 'IE-offaly': 'Offaly', 'IE-laois': 'Laois',
  'IE-cork': 'Cork', 'IE-kerry': 'Kerry', 'IE-limerick': 'Limerick', 'IE-clare': 'Clare', 'IE-tipperary': 'Tipperary', 'IE-waterford': 'Waterford',
  'IE-galway': 'Galway', 'IE-mayo': 'Mayo', 'IE-sligo': 'Sligo', 'IE-leitrim': 'Leitrim', 'IE-roscommon': 'Roscommon',
  'IE-donegal': 'Donegal', 'IE-cavan': 'Cavan', 'IE-monaghan': 'Monaghan', 'IE-antrim': 'Antrim', 'IE-down': 'Down', 'IE-armagh': 'Armagh',
  'IE-londonderry': 'Londonderry', 'IE-tyrone': 'Tyrone', 'IE-fermanagh': 'Fermanagh',
  // Canada
  'CA-NL': 'Newfoundland and Labrador', 'CA-NS': 'Nova Scotia', 'CA-NB': 'New Brunswick', 'CA-PE': 'Prince Edward Island', 'CA-QC': 'Quebec',
  'CA-ON': 'Ontario', 'CA-MB': 'Manitoba', 'CA-SK': 'Saskatchewan', 'CA-AB': 'Alberta', 'CA-BC': 'British Columbia', 'CA-YT': 'Yukon',
  'CA-NT': 'Northwest Territories', 'CA-NU': 'Nunavut',
  // Australia
  'AU-QLD': 'Queensland', 'AU-NSW': 'New South Wales', 'AU-ACT': 'Australian Capital Territory', 'AU-VIC': 'Victoria', 'AU-SA': 'South Australia',
  'AU-TAS': 'Tasmania', 'AU-WA': 'Western Australia', 'AU-NT': 'Northern Territory',
  // Japan (prefectures)
  'JP-01': 'Hokkaido', 'JP-02': 'Aomori', 'JP-03': 'Iwate', 'JP-04': 'Miyagi', 'JP-05': 'Akita', 'JP-06': 'Yamagata', 'JP-07': 'Fukushima',
  'JP-08': 'Ibaraki', 'JP-09': 'Tochigi', 'JP-10': 'Gunma', 'JP-11': 'Saitama', 'JP-12': 'Chiba', 'JP-13': 'Tokyo', 'JP-14': 'Kanagawa',
  'JP-15': 'Niigata', 'JP-16': 'Toyama', 'JP-17': 'Ishikawa', 'JP-18': 'Fukui', 'JP-19': 'Yamanashi', 'JP-20': 'Nagano', 'JP-21': 'Gifu',
  'JP-22': 'Shizuoka', 'JP-23': 'Aichi', 'JP-24': 'Mie', 'JP-25': 'Shiga', 'JP-26': 'Kyoto', 'JP-27': 'Osaka', 'JP-28': 'Hyogo', 'JP-29': 'Nara',
  'JP-30': 'Wakayama', 'JP-31': 'Tottori', 'JP-32': 'Shimane', 'JP-33': 'Okayama', 'JP-34': 'Hiroshima', 'JP-35': 'Yamaguchi', 'JP-36': 'Tokushima',
  'JP-37': 'Kagawa', 'JP-38': 'Ehime', 'JP-39': 'Kochi', 'JP-40': 'Fukuoka', 'JP-41': 'Saga', 'JP-42': 'Nagasaki', 'JP-43': 'Kumamoto',
  'JP-44': 'Oita', 'JP-45': 'Miyazaki', 'JP-46': 'Kagoshima', 'JP-47': 'Okinawa',
  // Germany (states)
  'DE-SH': 'Schleswig-Holstein', 'DE-HH': 'Hamburg', 'DE-HB': 'Bremen', 'DE-NI': 'Lower Saxony', 'DE-MV': 'Mecklenburg-Vorpommern',
  'DE-NW': 'North Rhine-Westphalia', 'DE-HE': 'Hesse', 'DE-RP': 'Rhineland-Palatinate', 'DE-SL': 'Saarland',
  'DE-BE': 'Berlin', 'DE-BB': 'Brandenburg', 'DE-SN': 'Saxony', 'DE-ST': 'Saxony-Anhalt', 'DE-TH': 'Thuringia',
  'DE-BY': 'Bavaria', 'DE-BW': 'Baden-Württemberg',
  // Sweden (counties)
  'SE-BD': 'Norrbotten', 'SE-AC': 'Västerbotten', 'SE-Y': 'Västernorrland', 'SE-Z': 'Jämtland', 'SE-X': 'Gävleborg',
  'SE-AB': 'Stockholm', 'SE-C': 'Uppsala', 'SE-D': 'Södermanland', 'SE-U': 'Västmanland', 'SE-T': 'Örebro', 'SE-S': 'Värmland',
  'SE-W': 'Dalarna', 'SE-O': 'Västra Götaland', 'SE-N': 'Halland', 'SE-E': 'Östergötland', 'SE-F': 'Jönköping', 'SE-G': 'Kronoberg',
  'SE-H': 'Kalmar', 'SE-I': 'Gotland', 'SE-K': 'Blekinge', 'SE-M': 'Skåne',
  // China (provinces, regions and cities)
  'CN-BJ': 'Beijing', 'CN-TJ': 'Tianjin', 'CN-HE': 'Hebei', 'CN-SX': 'Shanxi', 'CN-NM': 'Inner Mongolia',
  'CN-LN': 'Liaoning', 'CN-JL': 'Jilin', 'CN-HL': 'Heilongjiang',
  'CN-SH': 'Shanghai', 'CN-JS': 'Jiangsu', 'CN-ZJ': 'Zhejiang', 'CN-AH': 'Anhui', 'CN-FJ': 'Fujian', 'CN-JX': 'Jiangxi', 'CN-SD': 'Shandong',
  'CN-HA': 'Henan', 'CN-HB': 'Hubei', 'CN-HN': 'Hunan', 'CN-GD': 'Guangdong', 'CN-GX': 'Guangxi', 'CN-HI': 'Hainan',
  'CN-CQ': 'Chongqing', 'CN-SC': 'Sichuan', 'CN-GZ': 'Guizhou', 'CN-YN': 'Yunnan', 'CN-XZ': 'Tibet',
  'CN-SN': 'Shaanxi', 'CN-GS': 'Gansu', 'CN-QH': 'Qinghai', 'CN-NX': 'Ningxia', 'CN-XJ': 'Xinjiang',
  // France (regions)
  'FR-IDF': 'Île-de-France', 'FR-HDF': 'Hauts-de-France', 'FR-NOR': 'Normandy', 'FR-GES': 'Grand Est', 'FR-BFC': 'Burgundy-Franche-Comté',
  'FR-BRE': 'Brittany', 'FR-PDL': 'Pays de la Loire', 'FR-CVL': 'Centre-Val de Loire', 'FR-NAQ': 'Nouvelle-Aquitaine', 'FR-OCC': 'Occitanie',
  'FR-ARA': 'Auvergne-Rhône-Alpes', 'FR-PAC': 'Provence-Alpes-Côte d’Azur', 'FR-COR': 'Corsica',
  // Netherlands (provinces)
  'NL-GR': 'Groningen', 'NL-FR': 'Friesland', 'NL-DR': 'Drenthe', 'NL-NH': 'North Holland', 'NL-ZH': 'South Holland', 'NL-UT': 'Utrecht',
  'NL-OV': 'Overijssel', 'NL-GE': 'Gelderland', 'NL-FL': 'Flevoland', 'NL-ZE': 'Zeeland', 'NL-NB': 'North Brabant', 'NL-LI': 'Limburg',
  // New Zealand (regions)
  'NZ-NTL': 'Northland', 'NZ-AUK': 'Auckland', 'NZ-WKO': 'Waikato', 'NZ-BOP': 'Bay of Plenty', 'NZ-GIS': 'Gisborne',
  'NZ-HKB': 'Hawke’s Bay', 'NZ-TKI': 'Taranaki', 'NZ-MWT': 'Manawatū-Whanganui', 'NZ-WGN': 'Wellington',
  'NZ-TAS': 'Tasman', 'NZ-NSN': 'Nelson', 'NZ-MBH': 'Marlborough', 'NZ-WTC': 'West Coast', 'NZ-CAN': 'Canterbury', 'NZ-OTA': 'Otago', 'NZ-STL': 'Southland',
  // Spain (autonomous communities)
  'ES-GA': 'Galicia', 'ES-AS': 'Asturias', 'ES-CB': 'Cantabria', 'ES-PV': 'Basque Country', 'ES-NA': 'Navarre', 'ES-LO': 'La Rioja',
  'ES-MD': 'Madrid', 'ES-CL': 'Castile and León', 'ES-CM': 'Castilla-La Mancha', 'ES-EX': 'Extremadura',
  'ES-CT': 'Catalonia', 'ES-AR': 'Aragon', 'ES-VC': 'Valencia', 'ES-PM': 'Balearic Islands', 'ES-MU': 'Murcia',
  'ES-AN': 'Andalusia', 'ES-CN': 'Canary Islands',
  // South Korea (provinces and cities)
  'KR-11': 'Seoul', 'KR-28': 'Incheon', 'KR-41': 'Gyeonggi', 'KR-42': 'Gangwon', 'KR-43': 'North Chungcheong', 'KR-44': 'South Chungcheong',
  'KR-30': 'Daejeon', 'KR-50': 'Sejong', 'KR-26': 'Busan', 'KR-27': 'Daegu', 'KR-31': 'Ulsan', 'KR-47': 'North Gyeongsang',
  'KR-48': 'South Gyeongsang', 'KR-29': 'Gwangju', 'KR-45': 'North Jeolla', 'KR-46': 'South Jeolla', 'KR-49': 'Jeju',
  // ---- the second wave ----
  // South Africa (provinces)
  'ZA-WC': 'Western Cape', 'ZA-EC': 'Eastern Cape', 'ZA-NC': 'Northern Cape', 'ZA-GT': 'Gauteng', 'ZA-NW': 'North West',
  'ZA-FS': 'Free State', 'ZA-LP': 'Limpopo', 'ZA-MP': 'Mpumalanga', 'ZA-NL': 'KwaZulu-Natal',
  // Mexico (states)
  'MX-BCN': 'Baja California', 'MX-BCS': 'Baja California Sur', 'MX-SON': 'Sonora', 'MX-CHH': 'Chihuahua', 'MX-COA': 'Coahuila',
  'MX-NLE': 'Nuevo León', 'MX-TAM': 'Tamaulipas', 'MX-SIN': 'Sinaloa', 'MX-DUR': 'Durango',
  'MX-JAL': 'Jalisco', 'MX-NAY': 'Nayarit', 'MX-COL': 'Colima', 'MX-MIC': 'Michoacán', 'MX-GUA': 'Guanajuato', 'MX-AGU': 'Aguascalientes',
  'MX-ZAC': 'Zacatecas', 'MX-QUE': 'Querétaro', 'MX-SLP': 'San Luis Potosí',
  'MX-CMX': 'Mexico City', 'MX-MEX': 'State of Mexico', 'MX-HID': 'Hidalgo', 'MX-MOR': 'Morelos', 'MX-PUE': 'Puebla', 'MX-TLA': 'Tlaxcala',
  'MX-GRO': 'Guerrero', 'MX-OAX': 'Oaxaca', 'MX-CHP': 'Chiapas', 'MX-VER': 'Veracruz',
  'MX-YUC': 'Yucatán', 'MX-ROO': 'Quintana Roo', 'MX-CAM': 'Campeche', 'MX-TAB': 'Tabasco',
  // Argentina (provinces)
  'AR-B': 'Buenos Aires Province', 'AR-C': 'Buenos Aires City', 'AR-S': 'Santa Fe', 'AR-E': 'Entre Ríos', 'AR-L': 'La Pampa', 'AR-X': 'Córdoba',
  'AR-A': 'Salta', 'AR-Y': 'Jujuy', 'AR-T': 'Tucumán', 'AR-K': 'Catamarca', 'AR-G': 'Santiago del Estero', 'AR-F': 'La Rioja',
  'AR-N': 'Misiones', 'AR-W': 'Corrientes', 'AR-H': 'Chaco', 'AR-P': 'Formosa',
  'AR-M': 'Mendoza', 'AR-J': 'San Juan', 'AR-D': 'San Luis',
  'AR-Q': 'Neuquén', 'AR-R': 'Río Negro', 'AR-U': 'Chubut', 'AR-Z': 'Santa Cruz', 'AR-V': 'Tierra del Fuego',
  // India (states and territories)
  'IN-JK': 'Jammu and Kashmir', 'IN-LA': 'Ladakh', 'IN-HP': 'Himachal Pradesh', 'IN-PB': 'Punjab', 'IN-CH': 'Chandigarh',
  'IN-HR': 'Haryana', 'IN-DL': 'Delhi', 'IN-UT': 'Uttarakhand',
  'IN-RJ': 'Rajasthan', 'IN-GJ': 'Gujarat', 'IN-MH': 'Maharashtra', 'IN-GA': 'Goa', 'IN-DH': 'Dadra, Nagar Haveli, Daman and Diu',
  'IN-UP': 'Uttar Pradesh', 'IN-MP': 'Madhya Pradesh', 'IN-CT': 'Chhattisgarh',
  'IN-BR': 'Bihar', 'IN-JH': 'Jharkhand', 'IN-OR': 'Odisha', 'IN-WB': 'West Bengal',
  'IN-AS': 'Assam', 'IN-AR': 'Arunachal Pradesh', 'IN-ML': 'Meghalaya', 'IN-MN': 'Manipur', 'IN-MZ': 'Mizoram', 'IN-NL': 'Nagaland',
  'IN-TR': 'Tripura', 'IN-SK': 'Sikkim',
  'IN-AP': 'Andhra Pradesh', 'IN-TG': 'Telangana', 'IN-KA': 'Karnataka', 'IN-KL': 'Kerala', 'IN-TN': 'Tamil Nadu', 'IN-PY': 'Puducherry',
  'IN-LD': 'Lakshadweep', 'IN-AN': 'Andaman and Nicobar Islands',
  // Thailand (provinces)
  'TH-10': 'Bangkok', 'TH-11': 'Samut Prakan', 'TH-12': 'Nonthaburi', 'TH-13': 'Pathum Thani', 'TH-14': 'Ayutthaya', 'TH-15': 'Ang Thong',
  'TH-16': 'Lopburi', 'TH-17': 'Sing Buri', 'TH-18': 'Chai Nat', 'TH-19': 'Saraburi', 'TH-20': 'Chonburi', 'TH-21': 'Rayong',
  'TH-22': 'Chanthaburi', 'TH-23': 'Trat', 'TH-24': 'Chachoengsao', 'TH-25': 'Prachinburi', 'TH-26': 'Nakhon Nayok', 'TH-27': 'Sa Kaeo',
  'TH-30': 'Nakhon Ratchasima', 'TH-31': 'Buriram', 'TH-32': 'Surin', 'TH-33': 'Sisaket', 'TH-34': 'Ubon Ratchathani', 'TH-35': 'Yasothon',
  'TH-36': 'Chaiyaphum', 'TH-37': 'Amnat Charoen', 'TH-38': 'Bueng Kan', 'TH-39': 'Nong Bua Lamphu', 'TH-40': 'Khon Kaen',
  'TH-41': 'Udon Thani', 'TH-42': 'Loei', 'TH-43': 'Nong Khai', 'TH-44': 'Maha Sarakham', 'TH-45': 'Roi Et', 'TH-46': 'Kalasin',
  'TH-47': 'Sakon Nakhon', 'TH-48': 'Nakhon Phanom', 'TH-49': 'Mukdahan', 'TH-50': 'Chiang Mai', 'TH-51': 'Lamphun', 'TH-52': 'Lampang',
  'TH-53': 'Uttaradit', 'TH-54': 'Phrae', 'TH-55': 'Nan', 'TH-56': 'Phayao', 'TH-57': 'Chiang Rai', 'TH-58': 'Mae Hong Son',
  'TH-60': 'Nakhon Sawan', 'TH-61': 'Uthai Thani', 'TH-62': 'Kamphaeng Phet', 'TH-63': 'Tak', 'TH-64': 'Sukhothai', 'TH-65': 'Phitsanulok',
  'TH-66': 'Phichit', 'TH-67': 'Phetchabun', 'TH-70': 'Ratchaburi', 'TH-71': 'Kanchanaburi', 'TH-72': 'Suphan Buri', 'TH-73': 'Nakhon Pathom',
  'TH-74': 'Samut Sakhon', 'TH-75': 'Samut Songkhram', 'TH-76': 'Phetchaburi', 'TH-77': 'Prachuap Khiri Khan', 'TH-80': 'Nakhon Si Thammarat',
  'TH-81': 'Krabi', 'TH-82': 'Phang Nga', 'TH-83': 'Phuket', 'TH-84': 'Surat Thani', 'TH-85': 'Ranong', 'TH-86': 'Chumphon',
  'TH-90': 'Songkhla', 'TH-91': 'Satun', 'TH-92': 'Trang', 'TH-93': 'Phatthalung', 'TH-94': 'Pattani', 'TH-95': 'Yala', 'TH-96': 'Narathiwat',
  // United Arab Emirates (emirates)
  'AE-AZ': 'Abu Dhabi', 'AE-DU': 'Dubai', 'AE-SH': 'Sharjah', 'AE-AJ': 'Ajman', 'AE-UQ': 'Umm Al Quwain', 'AE-RK': 'Ras Al Khaimah',
  'AE-FU': 'Fujairah',
  // Italy (regions)
  'IT-21': 'Piedmont', 'IT-23': 'Aosta Valley', 'IT-25': 'Lombardy', 'IT-42': 'Liguria',
  'IT-32': 'Trentino-South Tyrol', 'IT-34': 'Veneto', 'IT-36': 'Friuli-Venezia Giulia', 'IT-45': 'Emilia-Romagna',
  'IT-52': 'Tuscany', 'IT-55': 'Umbria', 'IT-57': 'Marche', 'IT-62': 'Lazio',
  'IT-65': 'Abruzzo', 'IT-67': 'Molise', 'IT-72': 'Campania', 'IT-75': 'Apulia', 'IT-77': 'Basilicata', 'IT-78': 'Calabria',
  'IT-82': 'Sicily', 'IT-88': 'Sardinia',
  // Denmark (regions)
  'DK-81': 'North Jutland', 'DK-82': 'Central Jutland', 'DK-83': 'Southern Denmark', 'DK-84': 'Capital Region', 'DK-85': 'Zealand',
  // Norway (counties)
  'NO-03': 'Oslo', 'NO-31': 'Østfold', 'NO-32': 'Akershus', 'NO-33': 'Buskerud', 'NO-34': 'Innlandet', 'NO-39': 'Vestfold',
  'NO-40': 'Telemark', 'NO-42': 'Agder', 'NO-11': 'Rogaland', 'NO-46': 'Vestland', 'NO-15': 'Møre og Romsdal',
  'NO-50': 'Trøndelag', 'NO-18': 'Nordland', 'NO-55': 'Troms', 'NO-56': 'Finnmark',
};
// Countries without an Empire yet: their players play in the Open Lands and rank on the World board
// until enough of them join for the country to become an Empire. Codes: OL- and the country's two letters.
export const OPEN_LANDS = { PT: 'Portugal', BR: 'Brazil', KE: 'Kenya', PH: 'Philippines', FI: 'Finland', CL: 'Chile', MA: 'Morocco', SG: 'Singapore' };
export const isOpenLand = (code) => code.startsWith('OL-');
const R = (id, name, region, suit, states) => ({ id, name, region, suit, states });
const jp = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => `JP-${String(a + i).padStart(2, '0')}`);
const gb = (s) => s.split(' ').map((k) => `GB-${k}`);
const ie = (s) => s.split(' ').map((k) => `IE-${k}`);
/** 'DE', 'SH HH HB' -> ['DE-SH', 'DE-HH', 'DE-HB'] */
const ks = (empire, s) => s.split(' ').map((k) => `${empire}-${k}`);

// The Empires (countries) and their Realms.
export const EMPIRES = {
  US: { code: 'US', name: 'Stars & Stripes Empire', country: 'United States', realms: REALMS },
  GB: {
    code: 'GB', name: 'Empire of the Isles', country: 'Great Britain', realms: [
      R('gb-thistle', 'Realm of the Thistle', 'Scotland', 'spades', gb('highland moray aberdeenshire angus perthshire fife stirlingshire east-lothian lothians clyde ayrshire dumfries borders argyll isles')),
      R('gb-dragon', 'Realm of the Red Dragon', 'Wales', 'hearts', gb('gwynedd clwyd powys dyfed glamorgan gwent')),
      R('gb-roses', 'Realm of the Roses', 'Northern England', 'clubs', gb('northumberland tyne-wear durham north-yorkshire east-yorkshire south-yorkshire west-yorkshire cumbria lancashire merseyside manchester cheshire')),
      R('gb-forge', 'Realm of the Forge', 'The Midlands', 'diamonds', gb('lincolnshire derbyshire nottinghamshire leicestershire northamptonshire staffordshire shropshire herefordshire worcestershire warwickshire west-midlands')),
      R('gb-heath', 'Realm of the Heath', 'London, the South East and East', 'spades', gb('london kent surrey east-sussex west-sussex hampshire isle-of-wight berkshire oxfordshire buckinghamshire bedfordshire hertfordshire essex cambridgeshire norfolk suffolk')),
      R('gb-cliffs', 'Realm of the Cliffs', 'South West England', 'clubs', gb('cornwall devon somerset dorset wiltshire gloucestershire bristol')),
    ],
  },
  IE: {
    code: 'IE', name: 'Shamrock Empire', country: 'Ireland (the whole island)', realms: [
      R('ie-leinster', 'Realm of the Emerald Throne', 'Leinster', 'spades', ie('dublin wicklow wexford kilkenny carlow kildare meath louth westmeath longford offaly laois')),
      R('ie-munster', 'Realm of the Wild Atlantic', 'Munster', 'hearts', ie('cork kerry limerick clare tipperary waterford')),
      R('ie-connacht', 'Realm of the Stone Walls', 'Connacht', 'clubs', ie('galway mayo sligo leitrim roscommon')),
      R('ie-ulster', 'Realm of the Causeway', 'Ulster', 'diamonds', ie('donegal cavan monaghan antrim down armagh londonderry tyrone fermanagh')),
    ],
  },
  CA: {
    code: 'CA', name: 'Maple Leaf Empire', country: 'Canada', realms: [
      R('ca-atlantic', 'Realm of the Lighthouse Coast', 'Atlantic Canada', 'spades', ['CA-NL', 'CA-NS', 'CA-NB', 'CA-PE']),
      R('ca-maple', 'Realm of the Maple Throne', 'Quebec and Ontario', 'hearts', ['CA-QC', 'CA-ON']),
      R('ca-prairie', 'Realm of the Golden Prairie', 'The Prairies', 'clubs', ['CA-MB', 'CA-SK', 'CA-AB']),
      R('ca-north', 'Realm of the Northern Lights', 'British Columbia and the North', 'diamonds', ['CA-BC', 'CA-YT', 'CA-NT', 'CA-NU']),
    ],
  },
  AU: {
    code: 'AU', name: 'Golden Wattle Empire', country: 'Australia', realms: [
      R('au-coral', 'Realm of the Coral Coast', 'Queensland, New South Wales and the ACT', 'spades', ['AU-QLD', 'AU-NSW', 'AU-ACT']),
      R('au-southern', 'Realm of the Southern Cross', 'Victoria, South Australia and Tasmania', 'hearts', ['AU-VIC', 'AU-SA', 'AU-TAS']),
      R('au-outback', 'Realm of the Red Centre', 'Western Australia and the Northern Territory', 'diamonds', ['AU-WA', 'AU-NT']),
    ],
  },
  JP: {
    code: 'JP', name: 'Cherry Blossom Empire', country: 'Japan', realms: [
      R('jp-snow', 'Realm of the Northern Snow', 'Hokkaido and Tohoku', 'spades', jp(1, 7)),
      R('jp-capital', 'Realm of the Eastern Capital', 'Kanto', 'hearts', jp(8, 14)),
      R('jp-fuji', 'Realm of the Sacred Mountain', 'Chubu', 'clubs', jp(15, 23)),
      R('jp-kansai', 'Realm of the Ancient Capital', 'Kansai', 'diamonds', jp(24, 30)),
      R('jp-inland', 'Realm of the Inland Sea', 'Chugoku and Shikoku', 'spades', jp(31, 39)),
      R('jp-isles', 'Realm of the Southern Isles', 'Kyushu and Okinawa', 'hearts', jp(40, 47)),
    ],
  },
  DE: {
    code: 'DE', name: 'Black Eagle Empire', country: 'Germany', realms: [
      R('de-north', 'Realm of the Northern Seas', 'Northern Germany', 'spades', ks('DE', 'SH HH HB NI MV')),
      R('de-rhine', 'Realm of the Rhine', 'Western Germany', 'hearts', ks('DE', 'NW HE RP SL')),
      R('de-linden', 'Realm of the Linden Crown', 'Eastern Germany', 'clubs', ks('DE', 'BE BB SN ST TH')),
      R('de-alps', 'Realm of the Alpine Castles', 'Southern Germany', 'diamonds', ks('DE', 'BY BW')),
    ],
  },
  SE: {
    code: 'SE', name: 'Three Crowns Empire', country: 'Sweden', realms: [
      R('se-norrland', 'Realm of the Midnight Sun', 'Norrland', 'spades', ks('SE', 'BD AC Y Z X')),
      R('se-svealand', 'Realm of the Royal Lakes', 'Svealand', 'hearts', ks('SE', 'AB C D U T S W')),
      R('se-gotaland', 'Realm of the Rune Stones', 'Götaland', 'clubs', ks('SE', 'O N E F G H I K M')),
    ],
  },
  CN: {
    code: 'CN', name: 'Jade Dragon Empire', country: 'China', realms: [
      R('cn-wall', 'Realm of the Great Wall', 'North China', 'spades', ks('CN', 'BJ TJ HE SX NM')),
      R('cn-ice', 'Realm of the Ice Lanterns', 'Northeast China', 'hearts', ks('CN', 'LN JL HL')),
      R('cn-east', 'Realm of the Eastern Pearl', 'East China', 'clubs', ks('CN', 'SH JS ZJ AH FJ JX SD')),
      R('cn-south', 'Realm of the Pearl River', 'Central and South China', 'diamonds', ks('CN', 'HA HB HN GD GX HI')),
      R('cn-mist', 'Realm of the Misty Mountains', 'Southwest China', 'spades', ks('CN', 'CQ SC GZ YN XZ')),
      R('cn-silk', 'Realm of the Silk Road', 'Northwest China', 'hearts', ks('CN', 'SN GS QH NX XJ')),
    ],
  },
  FR: {
    code: 'FR', name: 'Fleur-de-Lis Empire', country: 'France', realms: [
      R('fr-seine', 'Realm of the Seine', 'Paris and the North', 'spades', ks('FR', 'IDF HDF NOR')),
      R('fr-champagne', 'Realm of Champagne', 'The East', 'hearts', ks('FR', 'GES BFC')),
      R('fr-loire', 'Realm of the Loire Castles', 'The West', 'clubs', ks('FR', 'BRE PDL CVL')),
      R('fr-pyrenees', 'Realm of the Pyrenees', 'The South West', 'diamonds', ks('FR', 'NAQ OCC')),
      R('fr-riviera', 'Realm of the Riviera', 'The South East and Corsica', 'spades', ks('FR', 'ARA PAC COR')),
    ],
  },
  NL: {
    code: 'NL', name: 'Tulip Empire', country: 'Netherlands', realms: [
      R('nl-wadden', 'Realm of the Wadden', 'The North', 'spades', ks('NL', 'GR FR DR')),
      R('nl-canals', 'Realm of the Canals', 'Holland and Utrecht', 'hearts', ks('NL', 'NH ZH UT')),
      R('nl-veluwe', 'Realm of the Veluwe', 'The East', 'clubs', ks('NL', 'OV GE FL')),
      R('nl-dikes', 'Realm of the Dikes', 'The South', 'diamonds', ks('NL', 'ZE NB LI')),
    ],
  },
  NZ: {
    code: 'NZ', name: 'Silver Fern Empire', country: 'New Zealand', realms: [
      R('nz-kauri', 'Realm of the Kauri Coast', 'Upper North Island', 'spades', ks('NZ', 'NTL AUK WKO BOP GIS')),
      R('nz-fire', 'Realm of the Fire Mountains', 'Lower North Island', 'hearts', ks('NZ', 'HKB TKI MWT WGN')),
      R('nz-alps', 'Realm of the Southern Alps', 'South Island', 'clubs', ks('NZ', 'TAS NSN MBH WTC CAN OTA STL')),
    ],
  },
  ES: {
    code: 'ES', name: 'Golden Sun Empire', country: 'Spain', realms: [
      R('es-green', 'Realm of the Green Coast', 'The North', 'spades', ks('ES', 'GA AS CB PV NA LO')),
      R('es-castles', 'Realm of the Castles', 'The Centre', 'hearts', ks('ES', 'MD CL CM EX')),
      R('es-med', 'Realm of the Mediterranean', 'The East and the Balearics', 'clubs', ks('ES', 'CT AR VC PM MU')),
      R('es-alhambra', 'Realm of the Alhambra', 'Andalusia and the Canaries', 'diamonds', ks('ES', 'AN CN')),
    ],
  },
  KR: {
    code: 'KR', name: 'Morning Calm Empire', country: 'South Korea', realms: [
      R('kr-han', 'Realm of the Han River', 'Seoul and the capital area', 'spades', ks('KR', '11 28 41')),
      R('kr-diamond', 'Realm of the Diamond Mountains', 'Gangwon and Chungcheong', 'hearts', ks('KR', '42 43 44 30 50')),
      R('kr-silla', 'Realm of the Silla Crown', 'Gyeongsang', 'clubs', ks('KR', '26 27 31 47 48')),
      R('kr-bamboo', 'Realm of the Bamboo Groves', 'Jeolla and Jeju', 'diamonds', ks('KR', '29 45 46 49')),
    ],
  },
  // ---- the second wave ----
  ZA: {
    code: 'ZA', name: 'Protea Empire', country: 'South Africa', realms: [
      R('za-cape', 'Realm of the Two Oceans', 'The Cape', 'spades', ks('ZA', 'WC EC NC')),
      R('za-reef', 'Realm of the Gold Reef', 'The Highveld', 'hearts', ks('ZA', 'GT NW FS')),
      R('za-bush', 'Realm of the Big Five', 'The Bushveld and KwaZulu-Natal', 'clubs', ks('ZA', 'LP MP NL')),
    ],
  },
  MX: {
    code: 'MX', name: 'Jaguar Empire', country: 'Mexico', realms: [
      R('mx-canyon', 'Realm of the Copper Canyon', 'The North', 'spades', ks('MX', 'BCN BCS SON CHH COA NLE TAM SIN DUR')),
      R('mx-agave', 'Realm of the Agave', 'The West and the Bajío', 'hearts', ks('MX', 'JAL NAY COL MIC GUA AGU ZAC QUE SLP')),
      R('mx-pyramids', 'Realm of the Pyramids', 'The Centre', 'clubs', ks('MX', 'CMX MEX HID MOR PUE TLA')),
      R('mx-cloud', 'Realm of the Cloud Forest', 'The South', 'diamonds', ks('MX', 'GRO OAX CHP VER')),
      R('mx-maya', 'Realm of the Maya Coast', 'The Yucatán Peninsula', 'spades', ks('MX', 'YUC ROO CAM TAB')),
    ],
  },
  AR: {
    code: 'AR', name: 'Gaucho Empire', country: 'Argentina', realms: [
      R('ar-pampas', 'Realm of the Pampas', 'Buenos Aires and the Pampas', 'spades', ks('AR', 'B C S E L X')),
      R('ar-hills', 'Realm of the Painted Hills', 'The Northwest', 'hearts', ks('AR', 'A Y T K G F')),
      R('ar-falls', 'Realm of the Falls', 'The Northeast', 'clubs', ks('AR', 'N W H P')),
      R('ar-vines', 'Realm of the Vineyards', 'Cuyo', 'diamonds', ks('AR', 'M J D')),
      R('ar-glaciers', 'Realm of the Glaciers', 'Patagonia', 'spades', ks('AR', 'Q R U Z V')),
    ],
  },
  IN: {
    code: 'IN', name: 'Lotus Empire', country: 'India', realms: [
      R('in-himalaya', 'Realm of the Himalayas', 'North India', 'spades', ks('IN', 'JK LA HP PB CH HR DL UT')),
      R('in-forts', 'Realm of the Desert Forts', 'West India', 'hearts', ks('IN', 'RJ GJ MH GA DH')),
      R('in-ganges', 'Realm of the Ganges', 'Central India', 'clubs', ks('IN', 'UP MP CT')),
      R('in-tiger', 'Realm of the Bengal Tiger', 'East India', 'diamonds', ks('IN', 'BR JH OR WB')),
      R('in-tea', 'Realm of the Tea Hills', 'Northeast India', 'spades', ks('IN', 'AS AR ML MN MZ NL TR SK')),
      R('in-spice', 'Realm of the Spice Coast', 'South India', 'hearts', ks('IN', 'AP TG KA KL TN PY LD AN')),
    ],
  },
  TH: {
    code: 'TH', name: 'White Elephant Empire', country: 'Thailand', realms: [
      R('th-teak', 'Realm of the Teak Forests', 'The North', 'spades', ks('TH', '50 51 52 53 54 55 56 57 58')),
      R('th-mekong', 'Realm of the Mekong', 'The Northeast (Isan)', 'hearts', ks('TH', '30 31 32 33 34 35 36 37 38 39 40 41 42 43 44 45 46 47 48 49')),
      R('th-kings', 'Realm of the River of Kings', 'Bangkok and the Centre', 'clubs', ks('TH', '10 11 12 13 14 15 16 17 18 19 60 61 62 64 65 66 67 72 73 74 75')),
      R('th-gems', 'Realm of the Gem Coast', 'The East', 'diamonds', ks('TH', '20 21 22 23 24 25 26 27')),
      R('th-kwai', 'Realm of the River Kwai', 'The West', 'spades', ks('TH', '63 70 71 76 77')),
      R('th-andaman', 'Realm of the Andaman Sea', 'The South', 'hearts', ks('TH', '80 81 82 83 84 85 86 90 91 92 93 94 95 96')),
    ],
  },
  AE: {
    code: 'AE', name: 'Falcon Empire', country: 'United Arab Emirates', realms: [
      R('ae-pearl', 'Realm of the Desert Pearl', 'Abu Dhabi', 'spades', ks('AE', 'AZ')),
      R('ae-towers', 'Realm of the Sky Towers', 'Dubai', 'hearts', ks('AE', 'DU')),
      R('ae-mountain', 'Realm of the Mountain Coast', 'The Northern Emirates', 'clubs', ks('AE', 'SH AJ UQ RK FU')),
    ],
  },
  IT: {
    code: 'IT', name: 'Laurel Empire', country: 'Italy', realms: [
      R('it-lakes', 'Realm of the Alpine Lakes', 'The North West', 'spades', ks('IT', '21 23 25 42')),
      R('it-lagoon', 'Realm of the Lagoon', 'The North East', 'hearts', ks('IT', '32 34 36 45')),
      R('it-hills', 'Realm of the Seven Hills', 'The Centre', 'clubs', ks('IT', '52 55 57 62')),
      R('it-volcano', 'Realm of the Volcano', 'The South', 'diamonds', ks('IT', '65 67 72 75 77 78')),
      R('it-islands', 'Realm of the Two Islands', 'Sicily and Sardinia', 'spades', ks('IT', '82 88')),
    ],
  },
  DK: {
    code: 'DK', name: 'Viking Empire', country: 'Denmark', realms: [
      R('dk-longships', 'Realm of the Longships', 'Jutland and Funen', 'spades', ks('DK', '81 82 83')),
      R('dk-spires', 'Realm of the Copper Spires', 'Zealand and Copenhagen', 'hearts', ks('DK', '84 85')),
    ],
  },
  NO: {
    code: 'NO', name: 'Fjord Empire', country: 'Norway', realms: [
      R('no-capital', 'Realm of the Ski Jumps', 'Eastern Norway', 'spades', ks('NO', '03 31 32 33 34 39 40')),
      R('no-pulpit', 'Realm of the Pulpit Rock', 'Southern and Western Norway', 'hearts', ks('NO', '42 11 46 15')),
      R('no-aurora', 'Realm of the Aurora', 'Central and Northern Norway', 'clubs', ks('NO', '50 18 55 56')),
    ],
  },
};
for (const e of Object.values(EMPIRES)) for (const r of e.realms) r.empire = e.code;

/** Every Realm in every Empire. */
export const ALL_REALMS = Object.values(EMPIRES).flatMap((e) => e.realms);
const KINGDOM = { ...STATES, ...NAMES };
/** Every Kingdom code, Empire by Empire. */
export const ALL_KINGDOMS = ALL_REALMS.flatMap((r) => r.states);

/** 'FL' -> 'US', 'CA-ON' -> 'CA'. */
export const empireOf = (code) => (code.includes('-') ? code.split('-')[0] : 'US');
export const kingdomName = (code) => (isOpenLand(code) ? `${OPEN_LANDS[code.slice(3)]}, the Open Lands` : `${KINGDOM[code]} Kingdom`);
/** The Kingdom's plain name: 'Florida', 'Ontario', 'Fife'. */
export const kingdomPlain = (code) => (isOpenLand(code) ? OPEN_LANDS[code.slice(3)] : KINGDOM[code]);
export const realmOf = (code) => ALL_REALMS.find((r) => r.states.includes(code));
export const realmById = (id) => ALL_REALMS.find((r) => r.id === id);
/** "CT, DE, ME …" for a realm, used in challenge descriptions. */
export const realmStateList = (id) => realmById(id).states.map((c) => KINGDOM[c]).join(', ');
