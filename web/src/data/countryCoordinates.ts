export type Coordinates = {
  lat: number;
  lng: number;
};

type CountryCoordinateEntry = Coordinates & {
  country: string;
  aliases?: string[];
};

const COUNTRY_COORDINATES: CountryCoordinateEntry[] = [
  { country: "Afeganistao", lat: 33.9391, lng: 67.71 },
  { country: "Africa do Sul", aliases: ["South Africa"], lat: -30.5595, lng: 22.9375 },
  { country: "Albania", lat: 41.1533, lng: 20.1683 },
  { country: "Alemanha", aliases: ["Germany", "Deutschland"], lat: 51.1657, lng: 10.4515 },
  { country: "Andorra", lat: 42.5063, lng: 1.5218 },
  { country: "Angola", lat: -11.2027, lng: 17.8739 },
  { country: "Antigua e Barbuda", lat: 17.0608, lng: -61.7964 },
  { country: "Arabia Saudita", lat: 23.8859, lng: 45.0792 },
  { country: "Argelia", lat: 28.0339, lng: 1.6596 },
  { country: "Argentina", lat: -38.4161, lng: -63.6167 },
  { country: "Armenia", lat: 40.0691, lng: 45.0382 },
  { country: "Australia", lat: -25.2744, lng: 133.7751 },
  { country: "Austria", lat: 47.5162, lng: 14.5501 },
  { country: "Azerbaijao", lat: 40.1431, lng: 47.5769 },
  { country: "Bahamas", lat: 25.0343, lng: -77.3963 },
  { country: "Bangladesh", lat: 23.685, lng: 90.3563 },
  { country: "Barbados", lat: 13.1939, lng: -59.5432 },
  { country: "Barein", aliases: ["Bahrain"], lat: 26.0667, lng: 50.5577 },
  { country: "Belarus", lat: 53.7098, lng: 27.9534 },
  { country: "Belgica", lat: 50.5039, lng: 4.4699 },
  { country: "Belize", lat: 17.1899, lng: -88.4976 },
  { country: "Benim", lat: 9.3077, lng: 2.3158 },
  { country: "Bolivia", lat: -16.2902, lng: -63.5887 },
  { country: "Bosnia e Herzegovina", lat: 43.9159, lng: 17.6791 },
  { country: "Botsuana", lat: -22.3285, lng: 24.6849 },
  { country: "Brasil", aliases: ["Brazil"], lat: -14.235, lng: -51.9253 },
  { country: "Brunei", lat: 4.5353, lng: 114.7277 },
  { country: "Bulgaria", lat: 42.7339, lng: 25.4858 },
  { country: "Burkina Fasso", aliases: ["Burkina Faso"], lat: 12.2383, lng: -1.5616 },
  { country: "Burundi", lat: -3.3731, lng: 29.9189 },
  { country: "Butao", lat: 27.5142, lng: 90.4336 },
  { country: "Cabo Verde", lat: 16.5388, lng: -23.0418 },
  { country: "Camaroes", lat: 7.3697, lng: 12.3547 },
  { country: "Camboja", lat: 12.5657, lng: 104.991 },
  { country: "Canada", lat: 56.1304, lng: -106.3468 },
  { country: "Catar", aliases: ["Qatar"], lat: 25.3548, lng: 51.1839 },
  { country: "Cazaquistao", lat: 48.0196, lng: 66.9237 },
  { country: "Chade", lat: 15.4542, lng: 18.7322 },
  { country: "Chile", lat: -35.6751, lng: -71.543 },
  { country: "China", lat: 35.8617, lng: 104.1954 },
  { country: "Chipre", lat: 35.1264, lng: 33.4299 },
  { country: "Colombia", lat: 4.5709, lng: -74.2973 },
  { country: "Comores", lat: -11.875, lng: 43.8722 },
  { country: "Congo", lat: -0.228, lng: 15.8277 },
  { country: "Coreia do Norte", aliases: ["North Korea"], lat: 40.3399, lng: 127.5101 },
  { country: "Coreia do Sul", aliases: ["South Korea", "Korea"], lat: 35.9078, lng: 127.7669 },
  { country: "Costa do Marfim", lat: 7.54, lng: -5.5471 },
  { country: "Costa Rica", lat: 9.7489, lng: -83.7534 },
  { country: "Croacia", lat: 45.1, lng: 15.2 },
  { country: "Cuba", lat: 21.5218, lng: -77.7812 },
  { country: "Dinamarca", lat: 56.2639, lng: 9.5018 },
  { country: "Djibuti", lat: 11.8251, lng: 42.5903 },
  { country: "Dominica", lat: 15.415, lng: -61.371 },
  { country: "Egito", lat: 26.8206, lng: 30.8025 },
  { country: "El Salvador", lat: 13.7942, lng: -88.8965 },
  { country: "Emirados Arabes Unidos", aliases: ["UAE", "United Arab Emirates"], lat: 23.4241, lng: 53.8478 },
  { country: "Equador", lat: -1.8312, lng: -78.1834 },
  { country: "Eritreia", lat: 15.1794, lng: 39.7823 },
  { country: "Eslovaquia", lat: 48.669, lng: 19.699 },
  { country: "Eslovenia", lat: 46.1512, lng: 14.9955 },
  { country: "Espanha", aliases: ["Spain"], lat: 40.4637, lng: -3.7492 },
  { country: "Essuatini", aliases: ["Eswatini", "Suazilandia"], lat: -26.5225, lng: 31.4659 },
  { country: "Estados Unidos", aliases: ["EUA", "USA", "United States"], lat: 37.0902, lng: -95.7129 },
  { country: "Estonia", lat: 58.5953, lng: 25.0136 },
  { country: "Etiopia", lat: 9.145, lng: 40.4897 },
  { country: "Fiji", lat: -17.7134, lng: 178.065 },
  { country: "Filipinas", lat: 12.8797, lng: 121.774 },
  { country: "Finlandia", lat: 61.9241, lng: 25.7482 },
  { country: "Franca", aliases: ["France"], lat: 46.2276, lng: 2.2137 },
  { country: "Gabao", lat: -0.8037, lng: 11.6094 },
  { country: "Gambia", lat: 13.4432, lng: -15.3101 },
  { country: "Gana", lat: 7.9465, lng: -1.0232 },
  { country: "Georgia", lat: 42.3154, lng: 43.3569 },
  { country: "Granada", lat: 12.1165, lng: -61.679 },
  { country: "Grecia", lat: 39.0742, lng: 21.8243 },
  { country: "Guatemala", lat: 15.7835, lng: -90.2308 },
  { country: "Guiana", lat: 4.8604, lng: -58.9302 },
  { country: "Guine", lat: 9.9456, lng: -9.6966 },
  { country: "Guine-Bissau", lat: 11.8037, lng: -15.1804 },
  { country: "Guine Equatorial", lat: 1.6508, lng: 10.2679 },
  { country: "Haiti", lat: 18.9712, lng: -72.2852 },
  { country: "Honduras", lat: 15.2, lng: -86.2419 },
  { country: "Hungria", lat: 47.1625, lng: 19.5033 },
  { country: "Iemen", lat: 15.5527, lng: 48.5164 },
  { country: "Ilhas Marshall", lat: 7.1315, lng: 171.1845 },
  { country: "Ilhas Salomao", lat: -9.6457, lng: 160.1562 },
  { country: "India", lat: 20.5937, lng: 78.9629 },
  { country: "Indonesia", lat: -0.7893, lng: 113.9213 },
  { country: "Ira", aliases: ["Iran"], lat: 32.4279, lng: 53.688 },
  { country: "Iraque", lat: 33.2232, lng: 43.6793 },
  { country: "Irlanda", lat: 53.4129, lng: -8.2439 },
  { country: "Islandia", lat: 64.9631, lng: -19.0208 },
  { country: "Israel", lat: 31.0461, lng: 34.8516 },
  { country: "Italia", lat: 41.8719, lng: 12.5674 },
  { country: "Jamaica", lat: 18.1096, lng: -77.2975 },
  { country: "Japao", aliases: ["Japan"], lat: 36.2048, lng: 138.2529 },
  { country: "Jordania", lat: 30.5852, lng: 36.2384 },
  { country: "Kiribati", lat: -3.3704, lng: -168.734 },
  { country: "Kosovo", lat: 42.6026, lng: 20.903 },
  { country: "Kuwait", lat: 29.3117, lng: 47.4818 },
  { country: "Laos", lat: 19.8563, lng: 102.4955 },
  { country: "Lesoto", lat: -29.61, lng: 28.2336 },
  { country: "Letonia", lat: 56.8796, lng: 24.6032 },
  { country: "Libano", lat: 33.8547, lng: 35.8623 },
  { country: "Liberia", lat: 6.4281, lng: -9.4295 },
  { country: "Libia", lat: 26.3351, lng: 17.2283 },
  { country: "Liechtenstein", lat: 47.166, lng: 9.5554 },
  { country: "Lituania", lat: 55.1694, lng: 23.8813 },
  { country: "Luxemburgo", lat: 49.8153, lng: 6.1296 },
  { country: "Macedonia do Norte", lat: 41.6086, lng: 21.7453 },
  { country: "Madagascar", lat: -18.7669, lng: 46.8691 },
  { country: "Malasia", lat: 4.2105, lng: 101.9758 },
  { country: "Malaui", lat: -13.2543, lng: 34.3015 },
  { country: "Maldivas", lat: 3.2028, lng: 73.2207 },
  { country: "Mali", lat: 17.5707, lng: -3.9962 },
  { country: "Malta", lat: 35.9375, lng: 14.3754 },
  { country: "Marrocos", lat: 31.7917, lng: -7.0926 },
  { country: "Mauricio", lat: -20.3484, lng: 57.5522 },
  { country: "Mauritania", lat: 21.0079, lng: -10.9408 },
  { country: "Mexico", lat: 23.6345, lng: -102.5528 },
  { country: "Mianmar", lat: 21.9162, lng: 95.956 },
  { country: "Micronesia", lat: 7.4256, lng: 150.5508 },
  { country: "Mocambique", lat: -18.6657, lng: 35.5296 },
  { country: "Moldavia", lat: 47.4116, lng: 28.3699 },
  { country: "Monaco", lat: 43.7384, lng: 7.4246 },
  { country: "Mongolia", lat: 46.8625, lng: 103.8467 },
  { country: "Montenegro", lat: 42.7087, lng: 19.3744 },
  { country: "Namibia", lat: -22.9576, lng: 18.4904 },
  { country: "Nauru", lat: -0.5228, lng: 166.9315 },
  { country: "Nepal", lat: 28.3949, lng: 84.124 },
  { country: "Nicaragua", lat: 12.8654, lng: -85.2072 },
  { country: "Niger", lat: 17.6078, lng: 8.0817 },
  { country: "Nigeria", lat: 9.082, lng: 8.6753 },
  { country: "Noruega", lat: 60.472, lng: 8.4689 },
  { country: "Nova Zelandia", aliases: ["New Zealand"], lat: -40.9006, lng: 174.886 },
  { country: "Oma", aliases: ["Oman"], lat: 21.4735, lng: 55.9754 },
  { country: "Paises Baixos", aliases: ["Holanda", "Netherlands"], lat: 52.1326, lng: 5.2913 },
  { country: "Palau", lat: 7.515, lng: 134.5825 },
  { country: "Panama", lat: 8.538, lng: -80.7821 },
  { country: "Papua-Nova Guine", lat: -6.315, lng: 143.9555 },
  { country: "Paquistao", lat: 30.3753, lng: 69.3451 },
  { country: "Paraguai", lat: -23.4425, lng: -58.4438 },
  { country: "Peru", lat: -9.19, lng: -75.0152 },
  { country: "Polonia", lat: 51.9194, lng: 19.1451 },
  { country: "Portugal", lat: 39.3999, lng: -8.2245 },
  { country: "Quenia", lat: -0.0236, lng: 37.9062 },
  { country: "Quirguistao", lat: 41.2044, lng: 74.7661 },
  { country: "Reino Unido", aliases: ["United Kingdom", "UK"], lat: 55.3781, lng: -3.436 },
  { country: "Republica Centro-Africana", lat: 6.6111, lng: 20.9394 },
  { country: "Republica Democratica do Congo", lat: -4.0383, lng: 21.7587 },
  { country: "Republica Dominicana", lat: 18.7357, lng: -70.1627 },
  { country: "Republica Tcheca", lat: 49.8175, lng: 15.473 },
  { country: "Romenia", lat: 45.9432, lng: 24.9668 },
  { country: "Ruanda", lat: -1.9403, lng: 29.8739 },
  { country: "Russia", lat: 61.524, lng: 105.3188 },
  { country: "Samoa", lat: -13.759, lng: -172.1046 },
  { country: "San Marino", lat: 43.9424, lng: 12.4578 },
  { country: "Santa Lucia", lat: 13.9094, lng: -60.9789 },
  { country: "Sao Cristovao e Nevis", lat: 17.3578, lng: -62.783 },
  { country: "Sao Tome e Principe", lat: -0.1864, lng: 6.6131 },
  { country: "Sao Vicente e Granadinas", lat: 12.9843, lng: -61.2872 },
  { country: "Seicheles", lat: -4.6796, lng: 55.492 },
  { country: "Senegal", lat: 14.4974, lng: -14.4524 },
  { country: "Serra Leoa", lat: 8.4606, lng: -11.7799 },
  { country: "Servia", lat: 44.0165, lng: 21.0059 },
  { country: "Singapura", lat: 1.3521, lng: 103.8198 },
  { country: "Siria", lat: 34.8021, lng: 38.9968 },
  { country: "Somalia", lat: 5.1521, lng: 46.1996 },
  { country: "Sri Lanka", lat: 7.8731, lng: 80.7718 },
  { country: "Sudao", lat: 12.8628, lng: 30.2176 },
  { country: "Sudao do Sul", lat: 6.877, lng: 31.307 },
  { country: "Suecia", lat: 60.1282, lng: 18.6435 },
  { country: "Suica", aliases: ["Switzerland"], lat: 46.8182, lng: 8.2275 },
  { country: "Suriname", lat: 3.9193, lng: -56.0278 },
  { country: "Tadjiquistao", lat: 38.861, lng: 71.2761 },
  { country: "Tailandia", lat: 15.87, lng: 100.9925 },
  { country: "Taiwan", lat: 23.6978, lng: 120.9605 },
  { country: "Tanzania", lat: -6.369, lng: 34.8888 },
  { country: "Timor-Leste", lat: -8.8742, lng: 125.7275 },
  { country: "Togo", lat: 8.6195, lng: 0.8248 },
  { country: "Tonga", lat: -21.179, lng: -175.1982 },
  { country: "Trinidad e Tobago", lat: 10.6918, lng: -61.2225 },
  { country: "Tunisia", lat: 33.8869, lng: 9.5375 },
  { country: "Turcomenistao", lat: 38.9697, lng: 59.5563 },
  { country: "Turquia", lat: 38.9637, lng: 35.2433 },
  { country: "Tuvalu", lat: -7.1095, lng: 177.6493 },
  { country: "Ucrania", lat: 48.3794, lng: 31.1656 },
  { country: "Uganda", lat: 1.3733, lng: 32.2903 },
  { country: "Uruguai", lat: -32.5228, lng: -55.7658 },
  { country: "Uzbequistao", lat: 41.3775, lng: 64.5853 },
  { country: "Vanuatu", lat: -15.3767, lng: 166.9592 },
  { country: "Vaticano", lat: 41.9029, lng: 12.4534 },
  { country: "Venezuela", lat: 6.4238, lng: -66.5897 },
  { country: "Vietna", aliases: ["Vietnam"], lat: 14.0583, lng: 108.2772 },
  { country: "Zambia", lat: -13.1339, lng: 27.8493 },
  { country: "Zimbabue", lat: -19.0154, lng: 29.1549 },
];

const normalizeCoordinateText = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, " ")
    .trim()
    .toLowerCase();

const coordinateMatches = (value: string, candidate: string) => {
  const normalizedValue = normalizeCoordinateText(value);
  const normalizedCandidate = normalizeCoordinateText(candidate);

  if (!normalizedValue || !normalizedCandidate) return false;

  return (
    normalizedValue === normalizedCandidate ||
    normalizedValue.includes(normalizedCandidate) ||
    (normalizedValue.length >= 4 && normalizedCandidate.includes(normalizedValue))
  );
};

export const resolveCountryCoordinates = (values: string[]): Coordinates | undefined => {
  const usefulValues = values.filter((value) => value.trim().length > 0);
  const sortedEntries = [...COUNTRY_COORDINATES].sort((a, b) => {
    const longestA = Math.max(a.country.length, ...(a.aliases ?? []).map((alias) => alias.length));
    const longestB = Math.max(b.country.length, ...(b.aliases ?? []).map((alias) => alias.length));
    return longestB - longestA;
  });

  for (const entry of sortedEntries) {
    const candidates = [entry.country, ...(entry.aliases ?? [])];

    if (usefulValues.some((value) => candidates.some((candidate) => coordinateMatches(value, candidate)))) {
      return { lat: entry.lat, lng: entry.lng };
    }
  }

  return undefined;
};
