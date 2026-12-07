export type ContinentId =
  | 'Afrique'
  | 'Amériques'
  | 'Asie'
  | 'Europe'
  | 'Océanie';

export interface CountryEntry {
  code: string;
  name: string;
  capital: string;
  continent: ContinentId;
  lat: number;
  lon: number;
  museum: string;
  treasure: string;
}

export interface WorldLandmark {
  id: string;
  name: string;
  country: string;
  city: string;
  lat: number;
  lon: number;
  kind: 'museum' | 'monument';
  description: string;
  modelType:
    | 'louvre'
    | 'eiffel'
    | 'liberty'
    | 'pyramids'
    | 'colosseum'
    | 'tajmahal'
    | 'british'
    | 'tokyo'
    | 'sydney'
    | 'christ'
    | 'beijing'
    | 'dubai';
}

export interface MuseumArtifact {
  id: string;
  name: string;
  museum: string;
  country: string;
  era: string;
  description: string;
  position: [number, number, number];
}

// Accurate simplified continental coastlines [lon, lat] for crisp procedural Earth rendering
export const CONTINENT_POLYGONS: Array<{
  land: Array<[number, number]>;
  tone: string;
}> = [
  // North America
  {
    tone: '#4e7c50',
    land: [
      [-168, 65], [-162, 70], [-140, 70], [-125, 72], [-105, 70], [-82, 68],
      [-65, 60], [-53, 52], [-60, 46], [-70, 42], [-76, 35], [-81, 25],
      [-83, 30], [-90, 29], [-97, 26], [-96, 19], [-87, 21], [-88, 16],
      [-83, 10], [-78, 8], [-80, 9], [-85, 11], [-93, 15], [-105, 20],
      [-110, 24], [-117, 32], [-124, 41], [-125, 49], [-136, 58], [-152, 60],
      [-162, 55], [-166, 60],
    ],
  },
  // Greenland
  {
    tone: '#cfdbe4',
    land: [
      [-52, 60], [-42, 60], [-30, 68], [-18, 76], [-28, 83], [-52, 82],
      [-70, 77], [-58, 68],
    ],
  },
  // South America
  {
    tone: '#467a48',
    land: [
      [-78, 9], [-72, 12], [-62, 10], [-50, 1], [-35, -6], [-38, -14],
      [-41, -22], [-48, -28], [-54, -34], [-62, -40], [-67, -50], [-68, -55],
      [-74, -52], [-73, -42], [-71, -30], [-70, -18], [-77, -12], [-81, -5],
      [-79, 2],
    ],
  },
  // Europe
  {
    tone: '#598453',
    land: [
      [-9, 37], [-9, 43], [-2, 43], [-5, 48], [2, 51], [8, 54], [10, 58],
      [5, 61], [14, 68], [28, 71], [42, 68], [58, 68], [60, 52], [48, 45],
      [40, 43], [29, 41], [26, 38], [22, 37], [19, 40], [16, 38], [12, 42],
      [9, 44], [3, 43], [-1, 38], [-5, 36],
    ],
  },
  // Great Britain & Ireland
  {
    tone: '#5c8a56',
    land: [[-6, 50], [1.5, 51], [1.5, 53], [-2, 58], [-6, 57], [-5, 52]],
  },
  {
    tone: '#5c8a56',
    land: [[-10, 52], [-6, 52], [-6, 55], [-9.5, 55]],
  },
  // Africa
  {
    tone: '#8f844e',
    land: [
      [-6, 36], [10, 37], [12, 33], [25, 32], [33, 31], [43, 12], [51, 12],
      [45, 2], [40, -10], [35, -24], [28, -33], [18, -35], [14, -22],
      [12, -12], [9, 4], [2, 6], [-8, 5], [-17, 15], [-16, 23], [-10, 30],
    ],
  },
  // Madagascar
  {
    tone: '#6b854b',
    land: [[44, -25], [47, -25], [50, -15], [49, -12], [44, -17]],
  },
  // Asia & Middle East
  {
    tone: '#6d824f',
    land: [
      [27, 41], [36, 37], [35, 31], [43, 13], [59, 22], [56, 26], [50, 29],
      [54, 24], [62, 25], [68, 24], [73, 19], [77, 8], [82, 16], [88, 22],
      [96, 16], [100, 13], [103, 2], [104, 10], [109, 13], [108, 21],
      [114, 22], [121, 25], [122, 31], [119, 36], [122, 39], [126, 38],
      [129, 35], [131, 43], [141, 52], [160, 60], [178, 66], [168, 70],
      [130, 72], [100, 75], [72, 72], [60, 68], [58, 52], [48, 45], [38, 44],
    ],
  },
  // Japan
  {
    tone: '#55804e',
    land: [[130, 31], [136, 34], [141, 38], [145, 44], [141, 45], [137, 37], [131, 34]],
  },
  // Indonesia / SE Islands
  {
    tone: '#4a7a47',
    land: [[96, 5], [105, -6], [115, -8], [117, -4], [106, -2], [99, 2]],
  },
  {
    tone: '#4a7a47',
    land: [[109, 2], [118, 5], [118, -3], [110, -3]],
  },
  // Australia
  {
    tone: '#a67b4d',
    land: [
      [114, -22], [122, -17], [130, -12], [136, -12], [142, -11], [146, -18],
      [153, -27], [150, -37], [141, -38], [131, -32], [115, -34], [113, -26],
    ],
  },
  // New Zealand
  {
    tone: '#4e7c50',
    land: [[167, -46], [174, -41], [178, -37], [173, -35], [170, -42]],
  },
  // Antarctica band
  {
    tone: '#e2e8f0',
    land: [
      [-180, -72], [-120, -73], [-60, -68], [0, -71], [60, -69], [120, -68],
      [180, -72], [180, -89], [-180, -89],
    ],
  },
];

// Comprehensive dataset covering 195 countries across all continents
const RAW_COUNTRIES: Array<
  [string, string, string, ContinentId, number, number, string, string]
> = [
  // Europe (44)
  ['FR', 'France', 'Paris', 'Europe', 48.8566, 2.3522, 'Musée du Louvre', 'La Joconde & Victoire de Samothrace'],
  ['GB', 'Royaume-Uni', 'Londres', 'Europe', 51.5074, -0.1278, 'British Museum', 'Pierre de Rosette'],
  ['IT', 'Italie', 'Rome', 'Europe', 41.9028, 12.4964, 'Musées du Vatican & Colisée', 'La Naissance de Vénus'],
  ['ES', 'Espagne', 'Madrid', 'Europe', 40.4168, -3.7038, 'Musée du Prado', 'Les Ménines de Velázquez'],
  ['DE', 'Allemagne', 'Berlin', 'Europe', 52.52, 13.405, 'Île aux Musées', 'Buste de Néfertiti'],
  ['PT', 'Portugal', 'Lisbonne', 'Europe', 38.7223, -9.1393, 'Musée Calouste Gulbenkian', 'Astrolabes maritimes'],
  ['NL', 'Pays-Bas', 'Amsterdam', 'Europe', 52.3676, 4.9041, 'Rijksmuseum', 'La Ronde de nuit'],
  ['BE', 'Belgique', 'Bruxelles', 'Europe', 50.8503, 4.3517, 'Musées royaux des Beaux-Arts', 'Œuvres de Brueghel & Magritte'],
  ['CH', 'Suisse', 'Berne', 'Europe', 46.948, 7.4474, 'Kunsthaus Zürich', 'Horlogerie astronomique'],
  ['AT', 'Autriche', 'Vienne', 'Europe', 48.2082, 16.3738, 'Kunsthistorisches Museum', 'Salière de Cellini'],
  ['GR', 'Grèce', 'Athènes', 'Europe', 37.9838, 23.7275, 'Musée de l’Acropole', 'Amphores & Marbres antiques'],
  ['PL', 'Pologne', 'Varsovie', 'Europe', 52.2297, 21.0122, 'Musée national de Varsovie', 'Trésors de Wawel'],
  ['SE', 'Suède', 'Stockholm', 'Europe', 59.3293, 18.0686, 'Musée Vasa', 'Navire royal Vasa'],
  ['NO', 'Norvège', 'Oslo', 'Europe', 59.9139, 10.7522, 'Musée Munch', 'Drakkar d’Oseberg'],
  ['DK', 'Danemark', 'Copenhague', 'Europe', 55.6761, 12.5683, 'Musée national du Danemark', 'Char solaire de Trundholm'],
  ['FI', 'Finlande', 'Helsinki', 'Europe', 60.1699, 24.9384, 'Ateneum', 'Design nordique & verre soufflé'],
  ['IE', 'Irlande', 'Dublin', 'Europe', 53.3498, -6.2603, 'Trinity College & National Museum', 'Livre de Kells'],
  ['CZ', 'Tchéquie', 'Prague', 'Europe', 50.0755, 14.4378, 'Galerie nationale de Prague', 'Cristal de Bohême'],
  ['HU', 'Hongrie', 'Budapest', 'Europe', 47.4979, 19.0402, 'Musée des Beaux-Arts', 'Couronne de Saint-Étienne'],
  ['RO', 'Roumanie', 'Bucarest', 'Europe', 44.4268, 26.1025, 'Musée national d’art', 'Sculptures de Brâncuși'],
  ['BG', 'Bulgarie', 'Sofia', 'Europe', 42.6977, 23.3219, 'Musée national d’histoire', 'Trésor d’or de Panagyurishte'],
  ['HR', 'Croatie', 'Zagreb', 'Europe', 45.815, 15.9819, 'Musée Mimara', 'Apoxyomène de Croatie'],
  ['RS', 'Serbie', 'Belgrade', 'Europe', 44.7866, 20.4489, 'Musée national de Serbie', 'Archives de Nikola Tesla'],
  ['UA', 'Ukraine', 'Kyiv', 'Europe', 50.4501, 30.5234, 'Musée national d’histoire', 'Pectoral d’or scythe'],
  ['RU', 'Russie', 'Moscou', 'Europe', 55.7558, 37.6173, 'Musée de l’Ermitage', 'Œufs de Fabergé'],
  ['TR', 'Turquie', 'Ankara', 'Europe', 39.9334, 32.8597, 'Palais de Topkapı', 'Céramiques d’Iznik'],
  ['IS', 'Islande', 'Reykjavik', 'Europe', 64.1466, -21.9426, 'Musée national d’Islande', 'Manuscrits des sagas'],
  ['SK', 'Slovaquie', 'Bratislava', 'Europe', 48.1486, 17.1077, 'Galerie nationale slovaque', 'Couronnes des Carpates'],
  ['SI', 'Slovénie', 'Ljubljana', 'Europe', 46.0569, 14.5058, 'Musée national de Slovénie', 'Flûte de Divje Babe'],
  ['LT', 'Lituanie', 'Vilnius', 'Europe', 54.6872, 25.2797, 'Palais des Grands-Ducs', 'Ambre baltique sculpté'],
  ['LV', 'Lettonie', 'Riga', 'Europe', 56.9496, 24.1052, 'Musée national d’art', 'Bijoux en argent baltes'],
  ['EE', 'Estonie', 'Tallinn', 'Europe', 59.437, 24.7536, 'Musée d’art Kumu', 'Horloge astronomique de Tallinn'],
  ['LU', 'Luxembourg', 'Luxembourg', 'Europe', 49.6116, 6.1319, 'Mudam', 'Sculptures contemporaines'],
  ['MC', 'Monaco', 'Monaco', 'Europe', 43.7384, 7.4246, 'Musée océanographique', 'Instruments marins historiques'],
  ['MT', 'Malte', 'La Valette', 'Europe', 35.8989, 14.5146, 'Musée national d’archéologie', 'Statuettes néolithiques'],
  ['CY', 'Chypre', 'Nicosie', 'Europe', 35.1856, 33.3823, 'Musée de Chypre', 'Idoles antiques en terre cuite'],
  ['AL', 'Albanie', 'Tirana', 'Europe', 41.3275, 19.8187, 'Musée national historique', 'Mosaïques d’Apollonia'],
  ['BA', 'Bosnie-Herzégovine', 'Sarajevo', 'Europe', 43.8563, 18.4131, 'Musée national de Bosnie', 'Haggadah de Sarajevo'],
  ['MK', 'Macédoine du Nord', 'Skopje', 'Europe', 41.9973, 21.428, 'Musée archéologique', 'Masque d’or de Trebeništa'],
  ['ME', 'Monténégro', 'Podgorica', 'Europe', 42.4304, 19.2594, 'Musée national du Monténégro', 'Icônes byzantines'],
  ['MD', 'Moldavie', 'Chișinău', 'Europe', 47.0105, 28.8638, 'Musée national d’histoire', 'Poterie de Cucuteni'],
  ['BY', 'Biélorussie', 'Minsk', 'Europe', 53.9006, 27.559, 'Musée national des Beaux-Arts', 'Ceintures de Slutsk'],
  ['AD', 'Andorre', 'Andorre-la-Vieille', 'Europe', 42.5063, 1.5218, 'Musée Carmen Thyssen', 'Art roman pyrénéen'],
  ['SM', 'Saint-Marin', 'Saint-Marin', 'Europe', 43.9424, 12.4578, 'Musée d’État', 'Monnaies anciennes'],

  // Afrique (54)
  ['DZ', 'Algérie', 'Alger', 'Afrique', 36.7538, 3.0588, 'Musée national du Bardo', 'Mosaïques romaines & art kabyle'],
  ['MA', 'Maroc', 'Rabat', 'Afrique', 34.0209, -6.8416, 'Musée Mohammed VI', 'Zelliges & manuscrits de Fès'],
  ['TN', 'Tunisie', 'Tunis', 'Afrique', 36.8065, 10.1815, 'Musée national du Bardo', 'Mosaïques de Carthage'],
  ['EG', 'Égypte', 'Le Caire', 'Afrique', 30.0444, 31.2357, 'Grand Musée égyptien', 'Masque d’or de Toutânkhamon'],
  ['LY', 'Libye', 'Tripoli', 'Afrique', 32.8872, 13.1913, 'Musée du Château Rouge', 'Statues de Leptis Magna'],
  ['SN', 'Sénégal', 'Dakar', 'Afrique', 14.7167, -17.4677, 'Musée des Civilisations noires', 'Masques & tissus manjak'],
  ['CI', 'Côte d’Ivoire', 'Yamoussoukro', 'Afrique', 6.8276, -5.2893, 'Musée des Civilisations', 'Poids à peser l’or Akan'],
  ['ML', 'Mali', 'Bamako', 'Afrique', 12.6392, -8.0029, 'Musée national du Mali', 'Manuscrits de Tombouctou'],
  ['NG', 'Nigeria', 'Abuja', 'Afrique', 9.0765, 7.3986, 'Musée national de Lagos', 'Bronzes du Bénin & têtes d’Ife'],
  ['GH', 'Ghana', 'Accra', 'Afrique', 5.6037, -0.187, 'Musée national du Ghana', 'Étoffes royales Kente'],
  ['CM', 'Cameroun', 'Yaoundé', 'Afrique', 3.848, 11.5021, 'Musée national du Cameroun', 'Trônes sculptés Bamoun'],
  ['ET', 'Éthiopie', 'Addis-Abeba', 'Afrique', 9.032, 38.7469, 'Musée national d’Éthiopie', 'Couronnes d’Axoum & stèles'],
  ['KE', 'Kenya', 'Nairobi', 'Afrique', -1.2921, 36.8219, 'Musée national de Nairobi', 'Objets swahilis de Lamu'],
  ['TZ', 'Tanzanie', 'Dodoma', 'Afrique', -6.163, 35.7516, 'Musée national de Dar es Salam', 'Portes sculptées de Zanzibar'],
  ['ZA', 'Afrique du Sud', 'Pretoria', 'Afrique', -25.7479, 28.2293, 'Iziko South African Museum', 'Rhinocéros d’or de Mapungubwe'],
  ['CD', 'RD Congo', 'Kinshasa', 'Afrique', -4.4419, 15.2663, 'Musée national de la RDC', 'Statues royales Kuba'],
  ['CG', 'Congo', 'Brazzaville', 'Afrique', -4.2634, 15.2429, 'Musée du Bassin du Congo', 'Masques Kwele'],
  ['GA', 'Gabon', 'Libreville', 'Afrique', 0.4162, 9.4673, 'Musée national des Arts', 'Reliquaires Fang'],
  ['BJ', 'Bénin', 'Porto-Novo', 'Afrique', 6.4969, 2.6289, 'Musée historique d’Abomey', 'Tapisseries royales du Dahomey'],
  ['TG', 'Togo', 'Lomé', 'Afrique', 6.1256, 1.2254, 'Musée national du Togo', 'Terres cuites ancestrales'],
  ['BF', 'Burkina Faso', 'Ouagadougou', 'Afrique', 12.3714, -1.5197, 'Musée national du Burkina', 'Masques Bwa'],
  ['NE', 'Niger', 'Niamey', 'Afrique', 13.5116, 2.1254, 'Musée Boubou-Hama', 'Croix d’Agadez en argent'],
  ['TD', 'Tchad', 'N’Djaména', 'Afrique', 12.1348, 15.0557, 'Musée national du Tchad', 'Bronzes Sao'],
  ['SD', 'Soudan', 'Khartoum', 'Afrique', 15.5007, 32.5599, 'Musée national du Soudan', 'Pyramides & bijoux de Méroé'],
  ['SS', 'Soudan du Sud', 'Djouba', 'Afrique', 4.8594, 31.5713, 'Archives culturelles nationales', 'Artisanat du Nil'],
  ['UG', 'Ouganda', 'Kampala', 'Afrique', 0.3476, 32.5825, 'Musée de l’Ouganda', 'Tambours royaux Buganda'],
  ['RW', 'Rwanda', 'Kigali', 'Afrique', -1.9441, 30.0619, 'Musée ethnographique', 'Vannerie géométrique Agaseke'],
  ['BI', 'Burundi', 'Gitega', 'Afrique', -3.4271, 29.9246, 'Musée national de Gitega', 'Tambours sacrés Karyenda'],
  ['MG', 'Madagascar', 'Antananarivo', 'Afrique', -18.8792, 47.5079, 'Palais de la Reine (Rova)', 'Soieries Lamba royales'],
  ['MU', 'Maurice', 'Port-Louis', 'Afrique', -20.1609, 57.5012, 'Blue Penny Museum', 'Timbres historiques de Maurice'],
  ['SC', 'Seychelles', 'Victoria', 'Afrique', -4.6191, 55.4513, 'Musée national d’histoire', 'Cartes maritimes de l’océan Indien'],
  ['KM', 'Comores', 'Moroni', 'Afrique', -11.7172, 43.2473, 'Musée national des Comores', 'Coffres sculptés swahilis'],
  ['AO', 'Angola', 'Luanda', 'Afrique', -8.839, 13.2894, 'Musée national d’anthropologie', 'Statuette Le Penseur Chokwe'],
  ['MZ', 'Mozambique', 'Maputo', 'Afrique', -25.9692, 32.5732, 'Musée national d’art', 'Sculptures Makonde'],
  ['ZM', 'Zambie', 'Lusaka', 'Afrique', -15.3875, 28.3228, 'Musée de Livingstone', 'Cuivre travaillé ancien'],
  ['ZW', 'Zimbabwe', 'Harare', 'Afrique', -17.8252, 31.0335, 'Musée des sciences humaines', 'Oiseau sculpté du Grand Zimbabwe'],
  ['BW', 'Botswana', 'Gaborone', 'Afrique', -24.6282, 25.9231, 'Musée national du Botswana', 'Peintures rupestres de Tsodilo'],
  ['NA', 'Namibie', 'Windhoek', 'Afrique', -22.5609, 17.0658, 'Musée de l’Indépendance', 'Météorite de Gibeon'],
  ['MR', 'Mauritanie', 'Nouakchott', 'Afrique', 18.0735, -15.9582, 'Musée national de Mauritanie', 'Manuscrits de Chinguetti'],
  ['GM', 'Gambie', 'Banjul', 'Afrique', 13.4549, -16.579, 'Musée national de Gambie', 'Cercles mégalithiques'],
  ['GW', 'Guinée-Bissau', 'Bissau', 'Afrique', 11.8817, -15.6178, 'Musée ethnographique', 'Masques Bijagos'],
  ['GN', 'Guinée', 'Conakry', 'Afrique', 9.6412, -13.5784, 'Musée national de Sandervalia', 'Masques Nimba Baga'],
  ['SL', 'Sierra Leone', 'Freetown', 'Afrique', 8.4657, -13.2317, 'Musée national de Sierra Leone', 'Sculptures en stéatite Nomoli'],
  ['LR', 'Liberia', 'Monrovia', 'Afrique', 6.3156, -10.8074, 'Musée national du Liberia', 'Masques Dan'],
  ['CV', 'Cap-Vert', 'Praia', 'Afrique', 14.933, -23.5133, 'Musée de la Tabanka', 'Instruments de morna'],
  ['ST', 'Sao Tomé-et-Principe', 'São Tomé', 'Afrique', 0.3365, 6.7273, 'Musée national São Sebastião', 'Art colonial & maritime'],
  ['GQ', 'Guinée équatoriale', 'Malabo', 'Afrique', 3.7504, 8.7371, 'Musée d’art moderne', 'Sculptures Bubi'],
  ['CF', 'Centrafrique', 'Bangui', 'Afrique', 4.3947, 18.5582, 'Musée Boganda', 'Harpes traditionnelles Kundi'],
  ['ER', 'Érythrée', 'Asmara', 'Afrique', 15.3229, 38.9251, 'Musée national d’Érythrée', 'Stèles d’Adulis'],
  ['DJ', 'Djibouti', 'Djibouti', 'Afrique', 11.5721, 43.1456, 'Institut des sciences', 'Perles maritimes de la mer Rouge'],
  ['SO', 'Somalie', 'Mogadiscio', 'Afrique', 2.0469, 45.3182, 'Musée national de Somalie', 'Art rupestre de Laas Geel'],
  ['MW', 'Malawi', 'Lilongwe', 'Afrique', -13.9626, 33.7741, 'Musée du Malawi', 'Trônes sculptés Chewa'],
  ['LS', 'Lesotho', 'Maseru', 'Afrique', -29.3167, 27.4833, 'Morija Museum', 'Chapeaux Mokorotlo'],
  ['SZ', 'Eswatini', 'Mbabane', 'Afrique', -26.3054, 31.1367, 'Musée national d’Eswatini', 'Boucliers royaux'],

  // Amériques (35)
  ['US', 'États-Unis', 'Washington', 'Amériques', 40.7128, -74.006, 'Metropolitan Museum & Smithsonian', 'Statue de la Liberté & Module Apollo'],
  ['CA', 'Canada', 'Ottawa', 'Amériques', 45.4215, -75.6972, 'Musée canadien de l’histoire', 'Totems sculptés Haïda'],
  ['MX', 'Mexique', 'Mexico', 'Amériques', 19.4326, -99.1332, 'Musée national d’anthropologie', 'Pierre du Soleil aztèque'],
  ['BR', 'Brésil', 'Brasilia', 'Amériques', -22.9068, -43.1729, 'Musée de Demain (Rio)', 'Christ Rédempteur & plumes amazoniennes'],
  ['AR', 'Argentine', 'Buenos Aires', 'Amériques', -34.6037, -58.3816, 'MALBA', 'Art latino-américain & fossiles de Patagonie'],
  ['CL', 'Chili', 'Santiago', 'Amériques', -33.4489, -70.6693, 'Musée chilien d’art précolombien', 'Moaïs de l’île de Pâques'],
  ['PE', 'Pérou', 'Lima', 'Amériques', -12.0464, -77.0428, 'Musée Larco', 'Orfèvrerie Inca & Machu Picchu'],
  ['CO', 'Colombie', 'Bogota', 'Amériques', 4.711, -74.0721, 'Musée de l’Or', 'Radeau d’or Muisca'],
  ['EC', 'Équateur', 'Quito', 'Amériques', -0.1807, -78.4678, 'Musée Casa del Alabado', 'Céramiques Valdivia'],
  ['BO', 'Bolivie', 'La Paz', 'Amériques', -16.4897, -68.1193, 'Musée national d’archéologie', 'Porte du Soleil de Tiwanaku'],
  ['VE', 'Venezuela', 'Caracas', 'Amériques', 10.4806, -66.9036, 'Musée d’art contemporain', 'Sculptures cinétiques de Soto'],
  ['UY', 'Uruguay', 'Montevideo', 'Amériques', -34.9011, -56.1645, 'Musée Torres García', 'Art constructiviste'],
  ['PY', 'Paraguay', 'Asuncion', 'Amériques', -25.2637, -57.5759, 'Musée del Barro', 'Dentelle Ñandutí & céramiques'],
  ['CU', 'Cuba', 'La Havane', 'Amériques', 23.1136, -82.3666, 'Musée national des Beaux-Arts', 'Peintures de Wifredo Lam'],
  ['DO', 'République dominicaine', 'Saint-Domingue', 'Amériques', 18.4861, -69.9312, 'Musée de l’Homme dominicain', 'Sculptures Taïnos'],
  ['HT', 'Haïti', 'Port-au-Prince', 'Amériques', 18.5944, -72.3074, 'Musée du Panthéon national', 'Ancre de la Santa María'],
  ['JM', 'Jamaïque', 'Kingston', 'Amériques', 18.0179, -76.8099, 'National Gallery of Jamaica', 'Statues Taïnos en bois'],
  ['GT', 'Guatemala', 'Guatemala', 'Amériques', 14.6349, -90.5069, 'Musée national d’archéologie', 'Masques de jade mayas'],
  ['CR', 'Costa Rica', 'San José', 'Amériques', 9.9281, -84.0907, 'Musée de l’Or précolombien', 'Sphères de pierre du Diquís'],
  ['PA', 'Panama', 'Panama', 'Amériques', 8.9824, -79.5199, 'Biomuseo', 'Trésors d’or de Sitio Conte'],
  ['HN', 'Honduras', 'Tegucigalpa', 'Amériques', 14.0723, -87.1921, 'Musée de Copán', 'Stèles sculptées mayas'],
  ['NI', 'Nicaragua', 'Managua', 'Amériques', 12.115, -86.2362, 'Palais national de la Culture', 'Statues basaltiques de Zapatera'],
  ['SV', 'Salvador', 'San Salvador', 'Amériques', 13.6929, -89.2182, 'MUNA', 'Joya de Cerén'],
  ['BZ', 'Belize', 'Belmopan', 'Amériques', 17.251, -88.759, 'Museum of Belize', 'Tête de jade de Kinich Ahau'],
  ['BS', 'Bahamas', 'Nassau', 'Amériques', 25.048, -77.3554, 'Pompey Museum', 'Cartes des Caraïbes'],
  ['BB', 'Barbade', 'Bridgetown', 'Amériques', 13.1132, -59.5988, 'Barbados Museum', 'Objets maritimes caribéens'],
  ['TT', 'Trinité-et-Tobago', 'Port-d’Espagne', 'Amériques', 10.6596, -61.5086, 'National Museum', 'Steelpans historiques'],
  ['GY', 'Guyana', 'Georgetown', 'Amériques', 6.8013, -58.1551, 'Walter Roth Museum', 'Artisanat amérindien'],
  ['SR', 'Suriname', 'Paramaribo', 'Amériques', 5.852, -55.2038, 'Musée du Suriname', 'Panneaux sculptés Marrons'],
  ['AG', 'Antigua-et-Barbuda', 'Saint John’s', 'Amériques', 17.1274, -61.8468, 'Museum of Antigua', 'Céramiques arawaks'],
  ['DM', 'Dominique', 'Roseau', 'Amériques', 15.3092, -61.3794, 'Dominica Museum', 'Paniers Kalinago'],
  ['GD', 'Grenade', 'Saint-Georges', 'Amériques', 12.0561, -61.7488, 'Grenada National Museum', 'Pétroglyphes caribéens'],
  ['KN', 'Saint-Christophe-et-Niévès', 'Basseterre', 'Amériques', 17.3026, -62.7177, 'National Museum', 'Maquettes de forteresses'],
  ['LC', 'Sainte-Lucie', 'Castries', 'Amériques', 14.0101, -60.9875, 'Folk Research Centre', 'Objets maritimes'],
  ['VC', 'Saint-Vincent-et-les-Grenadines', 'Kingstown', 'Amériques', 13.1579, -61.2248, 'National Museum', 'Reliques caraïbes'],

  // Asie (48)
  ['JP', 'Japon', 'Tokyo', 'Asie', 35.6762, 139.6503, 'Musée national de Tokyo', 'Armure de samouraï & estampes'],
  ['CN', 'Chine', 'Pékin', 'Asie', 39.9042, 116.4074, 'Cité interdite (Musée du Palais)', 'Vase Ming & armée de terre cuite'],
  ['KR', 'Corée du Sud', 'Séoul', 'Asie', 37.5665, 126.978, 'Musée national de Corée', 'Couronne d’or de Silla'],
  ['IN', 'Inde', 'New Delhi', 'Asie', 27.1751, 78.0421, 'Taj Mahal & Musée national', 'Bronzes Chola & joyaux moghols'],
  ['AE', 'Émirats arabes unis', 'Abou Dabi', 'Asie', 24.4539, 54.3773, 'Louvre Abou Dabi & Burj Khalifa', 'Astrolabes arabes en laiton'],
  ['SA', 'Arabie saoudite', 'Riyad', 'Asie', 24.7136, 46.6753, 'Musée national d’Arabie saoudite', 'Stèles antiques d’Al-Ula'],
  ['QA', 'Qatar', 'Doha', 'Asie', 25.2854, 51.531, 'Musée d’Art islamique', 'Astrolabes & calligraphies enluminées'],
  ['TH', 'Thaïlande', 'Bangkok', 'Asie', 13.7563, 100.5018, 'Musée national de Bangkok', 'Chars royaux dorés'],
  ['VN', 'Viêt Nam', 'Hanoï', 'Asie', 21.0278, 105.8342, 'Musée d’histoire du Viêt Nam', 'Tambours de bronze Dong Son'],
  ['ID', 'Indonésie', 'Jakarta', 'Asie', -6.2088, 106.8456, 'Musée national d’Indonésie', 'Kriss royaux & sculptures de Java'],
  ['MY', 'Malaisie', 'Kuala Lumpur', 'Asie', 3.139, 101.6869, 'Musée d’Art islamique', 'Textiles Songket dorés'],
  ['SG', 'Singapour', 'Singapour', 'Asie', 1.3521, 103.8198, 'National Gallery & ArtScience', 'Trésors maritimes de Tang'],
  ['PH', 'Philippines', 'Manille', 'Asie', 14.5995, 120.9842, 'National Museum of Philippines', 'Or précolonial de Butuan'],
  ['PK', 'Pakistan', 'Islamabad', 'Asie', 33.6844, 73.0479, 'Musée de Lahore', 'Sculptures du Gandhara'],
  ['BD', 'Bangladesh', 'Dacca', 'Asie', 23.8103, 90.4125, 'Musée national du Bangladesh', 'Mousseline royale de Dacca'],
  ['IR', 'Iran', 'Téhéran', 'Asie', 35.6892, 51.389, 'Musée national d’Iran', 'Bas-reliefs de Persépolis'],
  ['IQ', 'Irak', 'Bagdad', 'Asie', 33.3152, 44.3661, 'Musée national d’Irak', 'Harpe d’or d’Ur & tablettes'],
  ['JO', 'Jordanie', 'Amman', 'Asie', 31.9454, 35.9284, 'Musée de Jordanie', 'Statues d’Ain Ghazal & Pétra'],
  ['LB', 'Liban', 'Beyrouth', 'Asie', 33.8938, 35.5018, 'Musée national de Beyrouth', 'Sarcophage d’Ahiram phénicien'],
  ['SY', 'Syrie', 'Damas', 'Asie', 33.5138, 36.2765, 'Musée national de Damas', 'Alphabet ougaritique'],
  ['IL', 'Israël', 'Jérusalem', 'Asie', 31.7683, 35.2137, 'Musée d’Israël', 'Manuscrits de la mer Morte'],
  ['PS', 'Palestine', 'Ramallah', 'Asie', 31.9038, 35.2034, 'Musée palestinien', 'Broderies Tatreez & céramiques'],
  ['OM', 'Oman', 'Mascate', 'Asie', 23.588, 58.3829, 'Musée national d’Oman', 'Dagues Khanjar & boutres'],
  ['KW', 'Koweït', 'Koweït', 'Asie', 29.3759, 47.9774, 'Musée national du Koweït', 'Perles du Golfe & astrolabes'],
  ['BH', 'Bahreïn', 'Manama', 'Asie', 26.2285, 50.586, 'Musée national de Bahreïn', 'Sceaux de Dilmun'],
  ['YE', 'Yémen', 'Sanaa', 'Asie', 15.3694, 44.191, 'Musée national du Yémen', 'Statues sabéennes de bronze'],
  ['KZ', 'Kazakhstan', 'Astana', 'Asie', 51.1605, 71.4704, 'Musée national du Kazakhstan', 'Homme d’Or d’Issyk'],
  ['UZ', 'Ouzbékistan', 'Tachkent', 'Asie', 41.2995, 69.2401, 'Musée d’État de Samarcande', 'Céramiques bleues de Timur'],
  ['KG', 'Kirghizistan', 'Bichkek', 'Asie', 42.8746, 74.5698, 'Musée national d’histoire', 'Tapis Shyrdak des nomades'],
  ['TJ', 'Tadjikistan', 'Douchanbé', 'Asie', 38.5598, 68.787, 'Musée national des Antiquités', 'Trésor de l’Oxus'],
  ['TM', 'Turkménistan', 'Achgabat', 'Asie', 37.9601, 58.3261, 'Musée des tapis turkmènes', 'Tapis tissés géants'],
  ['AF', 'Afghanistan', 'Kaboul', 'Asie', 34.5553, 69.2075, 'Musée de Kaboul', 'Or de Bactriane'],
  ['NP', 'Népal', 'Katmandou', 'Asie', 27.7172, 85.324, 'Musée du Patan Durbar', 'Bronzes dorés himalayens'],
  ['BT', 'Bhoutan', 'Thimphou', 'Asie', 27.4728, 89.639, 'Musée national du Bhoutan', 'Thangkas sacrés'],
  ['LK', 'Sri Lanka', 'Colombo', 'Asie', 6.9271, 79.8612, 'Musée national de Colombo', 'Trône royal de Kandy'],
  ['MV', 'Maldives', 'Malé', 'Asie', 4.1755, 73.5093, 'Musée national des Maldives', 'Objets en corail sculpté'],
  ['MM', 'Birmanie', 'Naypyidaw', 'Asie', 19.7633, 96.0785, 'Musée national de Yangon', 'Trône du Lion doré'],
  ['KH', 'Cambodge', 'Phnom Penh', 'Asie', 11.5564, 104.9282, 'Musée national du Cambodge', 'Statues khmères d’Angkor'],
  ['LA', 'Laos', 'Vientiane', 'Asie', 17.9757, 102.6331, 'Musée national du Laos', 'Jarres mégalithiques'],
  ['MN', 'Mongolie', 'Oulan-Bator', 'Asie', 47.8864, 106.9057, 'Musée Gengis Khan', 'Selles & arcs mongols'],
  ['KP', 'Corée du Nord', 'Pyongyang', 'Asie', 39.0392, 125.7625, 'Musée central d’histoire', 'Céladons de Goryeo'],
  ['AM', 'Arménie', 'Erevan', 'Asie', 40.1872, 44.5152, 'Matenadaran', 'Manuscrits médiévaux enluminés'],
  ['GE', 'Géorgie', 'Tbilissi', 'Asie', 41.7151, 44.8271, 'Musée national de Géorgie', 'Orfèvrerie de Colchide'],
  ['AZ', 'Azerbaïdjan', 'Bakou', 'Asie', 40.4093, 49.8671, 'Musée du tapis d’Azerbaïdjan', 'Tapis du Karabakh'],
  ['BN', 'Brunei', 'Bandar Seri Begawan', 'Asie', 4.9031, 114.9398, 'Royal Regalia Museum', 'Char royal doré'],
  ['TL', 'Timor oriental', 'Dili', 'Asie', -8.5569, 125.5603, 'Archives & Musée', 'Tissus traditionnels Tais'],
  ['TW', 'Taïwan', 'Taipei', 'Asie', 25.033, 121.5654, 'Musée national du Palais', 'Chou en jadéite sculpté'],
  ['HK', 'Hong Kong', 'Hong Kong', 'Asie', 22.3193, 114.1694, 'M+ & Palace Museum', 'Porcelaines impériales'],

  // Océanie (14)
  ['AU', 'Australie', 'Canberra', 'Océanie', -33.8688, 151.2093, 'Opéra de Sydney & National Museum', 'Art aborigène & coques marines'],
  ['NZ', 'Nouvelle-Zélande', 'Wellington', 'Océanie', -41.2865, 174.7762, 'Te Papa Tongarewa', 'Sculptures maories en néphrite'],
  ['PG', 'Papouasie-Nouvelle-Guinée', 'Port Moresby', 'Océanie', -9.4438, 147.1803, 'National Museum of PNG', 'Masques du fleuve Sepik'],
  ['FJ', 'Fidji', 'Suva', 'Océanie', -18.1416, 178.4419, 'Fiji Museum', 'Bateaux Drua traditionnels'],
  ['SB', 'Îles Salomon', 'Honiara', 'Océanie', -9.4456, 159.9729, 'National Museum', 'Pirogues nacrées'],
  ['VU', 'Vanuatu', 'Port-Vila', 'Océanie', -17.7333, 168.3273, 'Vanuatu Cultural Centre', 'Tambours fendus géants'],
  ['WS', 'Samoa', 'Apia', 'Océanie', -13.8507, -171.7514, 'Museum of Samoa', 'Étoffes Siapo battues'],
  ['TO', 'Tonga', 'Nukuʻalofa', 'Océanie', -21.1393, -175.2049, 'Tonga National Museum', 'Sculptures anciennes en os'],
  ['FM', 'Micronésie', 'Palikir', 'Océanie', 6.9147, 158.161, 'Nan Madol Heritage', 'Monnaies de pierre de Yap'],
  ['PW', 'Palaos', 'Ngerulmud', 'Océanie', 7.5006, 134.6242, 'Belau National Museum', 'Poutres peintes Bai'],
  ['MH', 'Îles Marshall', 'Majuro', 'Océanie', 7.1164, 171.1858, 'Alele Museum', 'Cartes de navigation en bâtonnets'],
  ['KI', 'Kiribati', 'Tarawa', 'Océanie', 1.3291, 172.979, 'Te Umwanibong Museum', 'Armures tissées en coco'],
  ['TV', 'Tuvalu', 'Funafuti', 'Océanie', -8.5211, 179.1962, 'Centre culturel de Tuvalu', 'Pirogues polynésiennes'],
  ['NR', 'Nauru', 'Yaren', 'Océanie', -0.5477, 166.9209, 'Patrimoine insulaire', 'Outils coralliens anciens'],
];

export const WORLD_COUNTRIES: CountryEntry[] = RAW_COUNTRIES.map(
  ([code, name, capital, continent, lat, lon, museum, treasure]) => ({
    code,
    name,
    capital,
    continent,
    lat,
    lon,
    museum,
    treasure,
  }),
);

export const WORLD_LANDMARKS: WorldLandmark[] = [
  {
    id: 'louvre',
    name: 'Musée du Louvre',
    country: 'France',
    city: 'Paris',
    lat: 48.8606,
    lon: 2.3376,
    kind: 'museum',
    description: 'Plus grand musée d’art au monde : Pyramide de verre, La Joconde et antiquités.',
    modelType: 'louvre',
  },
  {
    id: 'eiffel',
    name: 'Tour Eiffel',
    country: 'France',
    city: 'Paris',
    lat: 48.8584,
    lon: 2.2945,
    kind: 'monument',
    description: 'Symbole de fer puddlé inauguré en 1889 dominant Paris.',
    modelType: 'eiffel',
  },
  {
    id: 'liberty',
    name: 'Statue de la Liberté & Met',
    country: 'États-Unis',
    city: 'New York',
    lat: 40.6892,
    lon: -74.0445,
    kind: 'monument',
    description: 'Monument emblématique de New York près du Metropolitan Museum of Art.',
    modelType: 'liberty',
  },
  {
    id: 'pyramids',
    name: 'Grand Musée & Pyramides de Gizeh',
    country: 'Égypte',
    city: 'Le Caire',
    lat: 29.9792,
    lon: 31.1342,
    kind: 'museum',
    description: 'Les trois grandes pyramides de l’Antiquité et le trésor de Toutânkhamon.',
    modelType: 'pyramids',
  },
  {
    id: 'colosseum',
    name: 'Colisée & Musées de Rome',
    country: 'Italie',
    city: 'Rome',
    lat: 41.8902,
    lon: 12.4922,
    kind: 'monument',
    description: 'Amphithéâtre romain antique et chefs-d’œuvre de la Renaissance.',
    modelType: 'colosseum',
  },
  {
    id: 'tajmahal',
    name: 'Taj Mahal',
    country: 'Inde',
    city: 'Agra',
    lat: 27.1751,
    lon: 78.0421,
    kind: 'monument',
    description: 'Mausolée de marbre blanc incrusté de pierres précieuses.',
    modelType: 'tajmahal',
  },
  {
    id: 'british',
    name: 'British Museum & Big Ben',
    country: 'Royaume-Uni',
    city: 'Londres',
    lat: 51.5194,
    lon: -0.127,
    kind: 'museum',
    description: 'Collections mondiales incluant la Pierre de Rosette et la tour horloge.',
    modelType: 'british',
  },
  {
    id: 'tokyo',
    name: 'Musée National & Pagode',
    country: 'Japon',
    city: 'Tokyo',
    lat: 35.7188,
    lon: 139.7765,
    kind: 'museum',
    description: 'Trésors impériaux du Japon, armures de samouraï et architecture à étages.',
    modelType: 'tokyo',
  },
  {
    id: 'sydney',
    name: 'Opéra de Sydney',
    country: 'Australie',
    city: 'Sydney',
    lat: -33.8568,
    lon: 151.2153,
    kind: 'monument',
    description: 'Coques blanches monumentales posées sur la baie de Sydney.',
    modelType: 'sydney',
  },
  {
    id: 'christ',
    name: 'Christ Rédempteur',
    country: 'Brésil',
    city: 'Rio de Janeiro',
    lat: -22.9519,
    lon: -43.2105,
    kind: 'monument',
    description: 'Statue Art déco au sommet du Corcovado dominant Rio.',
    modelType: 'christ',
  },
  {
    id: 'beijing',
    name: 'Cité Interdite (Palace Museum)',
    country: 'Chine',
    city: 'Pékin',
    lat: 39.9163,
    lon: 116.3972,
    kind: 'museum',
    description: 'Palais impérial millénaire abritant porcelaines Ming et calligraphies.',
    modelType: 'beijing',
  },
  {
    id: 'dubai',
    name: 'Musée du Futur & Burj Khalifa',
    country: 'Émirats arabes unis',
    city: 'Dubaï',
    lat: 25.1972,
    lon: 55.2744,
    kind: 'museum',
    description: 'Architecture contemporaine de calligraphie et plus haute flèche du monde.',
    modelType: 'dubai',
  },
];

export const MUSEUM_ARTIFACTS: MuseumArtifact[] = [
  {
    id: 'joconde',
    name: 'La Joconde',
    museum: 'Musée du Louvre',
    country: 'France · Italie',
    era: 'XVIe siècle (Renaissance)',
    description: 'Portrait emblématique encadré dans sa vitrine dorée.',
    position: [-12.5, 0, -5.5],
  },
  {
    id: 'toutankhamon',
    name: 'Masque d’Or de Toutânkhamon',
    museum: 'Grand Musée égyptien',
    country: 'Égypte',
    era: 'XIVe siècle av. J.-C.',
    description: 'Masque funéraire royal en or poli et lapis-lazuli.',
    position: [-7.5, 0, -5.5],
  },
  {
    id: 'rosette',
    name: 'Pierre de Rosette',
    museum: 'British Museum',
    country: 'Royaume-Uni · Égypte',
    era: '196 av. J.-C.',
    description: 'Stèle de granodiorite gravée en trois écritures antiques.',
    position: [-2.5, 0, -5.5],
  },
  {
    id: 'ming_vase',
    name: 'Vase Impérial Ming',
    museum: 'Cité Interdite',
    country: 'Chine',
    era: 'XVe siècle',
    description: 'Porcelaine blanche et bleu cobalt tournée et vernie.',
    position: [2.5, 0, -5.5],
  },
  {
    id: 'nefertiti',
    name: 'Buste de Néfertiti',
    museum: 'Île aux Musées (Berlin)',
    country: 'Allemagne · Égypte',
    era: 'XIVe siècle av. J.-C.',
    description: 'Sculpture polychrome coiffée de la couronne royale bleue et or.',
    position: [7.5, 0, -5.5],
  },
  {
    id: 'crown',
    name: 'Couronne & Diamant Impérial',
    museum: 'Joyaux de la Couronne',
    country: 'Royaume-Uni · Europe',
    era: 'XVIIe – XIXe siècle',
    description: 'Orfèvrerie d’or sertie de gemmes et cristal taillé sur coussin royal.',
    position: [12.5, 0, -5.5],
  },
  {
    id: 'astrolabe',
    name: 'Astrolabe Planisphérique',
    museum: 'Louvre Abou Dabi & Bardo',
    country: 'Monde arabe · Méditerranée',
    era: 'Xe – XIIIe siècle',
    description: 'Instrument astronomique cinétique en laiton pour mesurer les étoiles.',
    position: [-12.5, 0, 4.8],
  },
  {
    id: 'kabuto',
    name: 'Casque Kabuto de Samouraï',
    museum: 'Musée national de Tokyo',
    country: 'Japon',
    era: 'XVIIe siècle (Époque Edo)',
    description: 'Heaume laqué noir orné du croissant frontal doré Maedate.',
    position: [-7.5, 0, 4.8],
  },
  {
    id: 'ife_bronze',
    name: 'Tête Royale d’Ife',
    museum: 'Musée national du Nigeria',
    country: 'Nigeria (Afrique)',
    era: 'XIIe – XVe siècle',
    description: 'Sculpture royale en bronze poli ornée d’une couronne perlée.',
    position: [-2.5, 0, 4.8],
  },
  {
    id: 'aztec_sun',
    name: 'Pierre du Soleil Aztèque',
    museum: 'Musée d’Anthropologie',
    country: 'Mexique (Amériques)',
    era: 'XVe siècle',
    description: 'Calendrier solaire monolithique sculpté dans la roche volcanique dorée.',
    position: [2.5, 0, 4.8],
  },
  {
    id: 'moai',
    name: 'Statue Moaï de Rapa Nui',
    museum: 'Île de Pâques · Te Papa',
    country: 'Chili · Océanie',
    era: 'XIIIe – XVIe siècle',
    description: 'Figure monumentale polynésienne sculptée dans le tuf volcanique.',
    position: [7.5, 0, 4.8],
  },
  {
    id: 'apollo_probe',
    name: 'Sonde & Télescope Spatial',
    museum: 'Smithsonian Air & Space',
    country: 'États-Unis',
    era: 'XXe – XXIe siècle',
    description: 'Instrument d’exploration planétaire à panneaux solaires et antenne.',
    position: [12.5, 0, 4.8],
  },
];

