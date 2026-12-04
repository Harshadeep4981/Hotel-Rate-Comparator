import type { Hotel } from "../temporal/workflows.js";

const catalog = [
  ["Mumbai", "India", 5500, ["Marine Vista House", "Bandra Grove", "The Colaba Atelier", "Monsoon Court", "Harbourlight Suites", "Juhu Palm Retreat", "Fort Meridian", "Sea Glass Residency", "Crescent Business Hotel", "Bombay Heritage Rooms", "Mango Tree Inn", "Regal Orchid", "Cobalt Bay Hotel", "The Kala Ghoda", "Saffron Quay"]],
  ["New Delhi", "India", 4800, ["Lutyens Garden House", "The Neem Courtyard", "Mughal Arch Residency", "Sundar Business Suites", "Chandni Heritage Inn", "Rosewood Enclave", "The Imperial Fern", "Lotus Gate Hotel", "Qutub View Retreat", "Darya Ganj House", "Indigo Connaught", "Sultan's Garden", "The Copper Minaret", "Ashoka Park Hotel", "New Delhi Pavilion"]],
  ["Goa", "India", 6200, ["Coconut Tide Resort", "Anjuna Banyan House", "The Saltwater Veranda", "Monsoon Beach Club", "Mandovi Pearl", "Palolem Garden Retreat", "Casa de Miramar", "The Laterite Courtyard", "Blue Heron Suites", "Chapora Hideaway", "Cinnamon Coast", "Old Goa Heritage House", "Susegad Sands", "Mango Leaf Bungalows", "Dona Paula Vista"]],
  ["Jaipur", "India", 5200, ["Hawa Mahal Courtyard", "Amber Fort Residency", "The Pink Haveli", "Moti Doongri House", "Rajputana Garden Hotel", "Jal Mahal Retreat", "Blue Pottery Inn", "The Marigold Palace", "Aravalli View Suites", "Johari Bazaar House", "Rang Mahal Residency", "Peacock Gate Hotel", "Sanganer Heritage Inn", "The Sandstone Court", "Jaipur Rosewood"]],
  ["Bangalore", "India", 5000, ["Cubbon Park House", "Indiranagar Fern", "The Rain Tree Suites", "Silicon Garden Hotel", "Bangalore Pavilion", "Whitefield Business House", "Malleswaram Courtyard", "Lavelle Road Residence", "The Filter Coffee Inn", "Orchid Tech Suites", "Cauvery Garden Hotel", "Koramangala Social", "Deccan Grove", "Bengaluru House", "Jasmine City Retreat"]],
  ["Hyderabad", "India", 4700, ["Charminar Courtyard", "Golconda Garden House", "The Pearl Pavilion", "Hussain Sagar Suites", "Banjara Business Hotel", "Deccan Heritage Inn", "Nizam's Veranda", "Madhapur Modern Stay", "Taramati Retreat", "The Lac Bangle", "Falaknuma View", "Irani Chai House", "Cyberabad Suites", "Qutb Shahi Residency", "Hyderabad Cedar"]],
  ["Chennai", "India", 4600, ["Marina Bay House", "The Madras Veranda", "Kapaleeshwarar Court", "Coromandel Suites", "Mylapore Residency", "Adyar Banyan Hotel", "Bay of Bengal Retreat", "T Nagar Business House", "The Filter Pavilion", "Santhome Heritage Inn", "Guindy Garden Hotel", "Chola Bronze House", "ECR Palm Suites", "Madras Courtyard", "Marina Orchid"]],
  ["Kolkata", "India", 4400, ["Park Street House", "The Howrah Rooms", "Victoria Garden Hotel", "Ballygunge Veranda", "Hooghly Heritage Inn", "Marble Palace Suites", "New Market Pavilion", "The Tramline Hotel", "Maidan View House", "Bengal Fig Residency", "College Street Courtyard", "Kumartuli House", "Salt Lake Suites", "The Grand Banyan", "Calcutta Rose"]],
  ["Kochi", "India", 4900, ["Fort Kochi Sea House", "The Pepper Veranda", "Backwater Banyan", "Mattancherry Courtyard", "Malabar Coast Suites", "Chinese Net Retreat", "Cochin Heritage House", "Vembanad View Hotel", "Spice Route Residency", "The Teak Pavilion", "Marine Drive Orchid", "Kumbalangi Hideaway", "Monsoon Harbour", "Kochi Palm Court", "Arabian Tide Inn"]],
  ["Udaipur", "India", 6500, ["Lake Pichola Palace", "The Marble Ghat", "Aravalli Haveli", "Fateh Sagar House", "Mewar Courtyard", "Jag Mandir View", "Udaipur Lotus Retreat", "The Silver Thali", "City Palace Residency", "Monsoon Palace Hotel", "Lakefront Neem", "Rajasthan Pearl", "The Ochre Arch", "Gangaur Garden Inn", "Sajjangarh Suites"]],
  ["Manali", "India", 5800, ["Himalayan Cedar Lodge", "Beas River House", "The Apple Orchard Inn", "Rohtang View Retreat", "Manali Pine Suites", "Solang Snow House", "Old Manali Hearth", "Kullu Valley Lodge", "The Mountain Apricot", "Hidimba Garden Stay", "Devdar Summit House", "Riverside Juniper", "The Woollen Chalet", "Buransh Retreat", "Himalayan Hearth"]],
  ["Shimla", "India", 5600, ["Ridge View Manor", "The Cedar Mall", "Jakhoo Hill House", "Shimla Heritage Lodge", "Pinecone Pavilion", "Summer Hill Residency", "The Viceregal Fern", "Mashobra Orchard Hotel", "Snowline Suites", "Kufri Meadow House", "Himalayan Rosewood", "Chail Forest Retreat", "The Slate Roof Inn", "Oakwood Shimla", "Christ Church Courtyard"]],
  ["London", "United Kingdom", 18000, ["The Kensington House", "Thames View Hotel", "Bloomsbury Garden", "Mayfair Rowan", "Covent Atelier", "Chelsea Townhouse", "Southbank Meridian", "Notting Hill Fern", "The Holborn Edit", "Borough Market House", "Hyde Park Pavilion", "Shoreditch Foundry", "Marylebone Court", "Greenwich Observatory Inn", "Regent's Garden Suites"]],
  ["Paris", "France", 17500, ["Hotel Lumiere", "Maison Saint-Germain", "Montmartre Atelier", "Canal Saint-Martin House", "The Marais Fig", "Left Bank Pavilion", "Rue Cler Residency", "Jardin des Tuileries Hotel", "Belleville Veranda", "Opera Garnier Suites", "Le Petit Courtyard", "Seine Garden House", "Place des Vosges Inn", "Parisian Cedar", "Hotel des Artistes"]],
  ["Rome", "Italy", 16000, ["Trastevere Olive House", "The Aventine Courtyard", "Piazza Navona Suites", "Roman Forum Residence", "Villa Borghese Garden", "Campo de' Fiori Inn", "The Seven Hills Hotel", "Pantheon Veranda", "Via Veneto Pavilion", "Testaccio House", "Palatine Fig Retreat", "Rome Cedar Suites", "Tiber View Hotel", "The Orange Garden", "Cobbled Lane Residency"]],
  ["Barcelona", "Spain", 15000, ["Eixample Tile House", "The Gothic Fig", "Barceloneta Sea Suites", "Gracia Garden Hotel", "Rambla Courtyard", "Montjuic Pavilion", "Casa del Mar", "Sagrada Veranda", "Born Atelier", "Catalan Cedar House", "Park Guell Retreat", "The Terracotta Inn", "Diagonal Meridian", "Sitges Blue House", "Barcelona Orchid"]],
  ["Amsterdam", "Netherlands", 17000, ["Canal Ring House", "The Jordaan Fern", "Museum Quarter Suites", "Tulip Wharf Hotel", "De Pijp Courtyard", "Amstel Garden House", "The Delft Blue Inn", "Vondelpark Pavilion", "Nine Streets Residency", "Harbourlight Amsterdam", "The Gabled House", "Rembrandt Garden", "Canalboat Atelier", "Amsterdam Cedar", "Leidseplein Suites"]],
  ["Dubai", "United Arab Emirates", 19000, ["Palm Crescent Resort", "The Dune Pavilion", "Marina Pearl Suites", "Creekside Heritage House", "Jumeirah Garden Hotel", "Desert Rose Retreat", "Burj View Residence", "The Gold Souk Inn", "Azure Palm Suites", "Dubai Harbour House", "Oasis Meridian", "The Sandstone Majlis", "Downtown Fig Hotel", "Al Fahidi Courtyard", "Mirage Bay Resort"]],
  ["Singapore", "Singapore", 16500, ["Orchard Fern Hotel", "Marina Garden Suites", "Tiong Bahru House", "The Peranakan Court", "Sentosa Palm Retreat", "Clarke Quay Pavilion", "Little India Orchid", "Gardens by the Bay House", "Civic District Suites", "The Merlion Veranda", "Kampong Glam Inn", "Singapore Cedar", "Changi Garden Hotel", "Emerald Hill Residency", "Katong Heritage House"]],
  ["Bangkok", "Thailand", 10500, ["Chao Phraya House", "The Orchid Veranda", "Sukhumvit Garden Suites", "Old Town Teak Hotel", "Lumphini Pavilion", "Bangkok Lotus Retreat", "Silom Meridian", "The Golden Mount Inn", "Riverside Tamarind", "Siam Garden House", "Thonburi Heritage", "Asoke Business Suites", "Khlong House", "Bangkok Banyan", "Jasmine Palace Inn"]],
  ["Bali", "Indonesia", 12000, ["Ubud Ricefield Retreat", "Seminyak Palm House", "The Canggu Veranda", "Uluwatu Cliff Suites", "Sanur Garden Resort", "Bali Banyan Hideaway", "Jimbaran Tide House", "The Lotus Pavilion", "Sidemen Valley Inn", "Nusa Dua Pearl", "Kuta Surf Lodge", "The Frangipani Court", "Tegallalang Retreat", "Bali Teak House", "Blue Temple Resort"]],
  ["Tokyo", "Japan", 15500, ["Shinjuku Grand", "Sakura Stay", "Asakusa Lantern House", "Shibuya Cedar Suites", "Ginza Modern Hotel", "The Ueno Garden", "Meguro River Inn", "Tokyo Station Pavilion", "Roppongi Meridian", "Kichijoji Courtyard", "The Maple Ryokan", "Sumida View House", "Harajuku Atelier", "Tokyo Orchid Suites", "Imperial Garden Stay"]],
  ["New York", "United States", 22000, ["Brooklyn Bridge House", "The Chelsea Atelier", "Hudson Garden Hotel", "Central Park Rowan", "Soho Brick Suites", "Queens Meridian", "The Flatiron House", "Harlem Heritage Inn", "East River Pavilion", "Tribeca Cedar", "West Village Veranda", "Brighton Beach House", "Midtown Orchid", "Dumbo Foundry Hotel", "Fifth Avenue Suites"]],
  ["Los Angeles", "United States", 20500, ["Sunset Palm Hotel", "Silver Lake House", "The Beverly Veranda", "Santa Monica Tide", "Griffith Garden Suites", "Venice Beach Pavilion", "Laurel Canyon Retreat", "Westwood Cedar", "The Arts District Inn", "Malibu Cove House", "Echo Park Fern", "Hollywood Meridian", "Pasadena Rose Hotel", "Culver City Suites", "Pacific Palisade Lodge"]],
  ["Sydney", "Australia", 21000, ["Harbour Bridge House", "The Bondi Veranda", "Darling Garden Hotel", "Surry Hills Cedar", "Manly Tide Suites", "The Rocks Heritage Inn", "Paddington Pavilion", "Blue Mountains Retreat", "Sydney Orchid House", "Circular Quay Meridian", "Coogee Palm Hotel", "Newtown Atelier", "Barangaroo Suites", "Taronga View Lodge", "Opera House Garden"]],
] as const;

const amenities = [["Wi-Fi", "Breakfast"], ["Wi-Fi", "Pool"], ["Wi-Fi", "Spa"], ["Wi-Fi", "Gym"], ["Wi-Fi", "Breakfast", "Pool"], ["Wi-Fi", "Restaurant"]];
const datasets = new Map<string, Array<Omit<Hotel, "supplier">>>();
for (const [city, country, base, names] of catalog) {
  datasets.set(city.toLowerCase(), names.map((name, index) => ({
    hotelId: `${city.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${index + 1}`,
    name, city, price: base + ((index * 791 + city.length * 137) % Math.round(base * 1.25)),
    currency: "INR", stars: 3 + (index % 3), amenities: [...amenities[index % amenities.length]],
    country, image: `/images/hotels/hotel-${index + 1}.jpg`,
  })));
}
export const destinations = catalog.map(([city, country]) => ({ city, country }));
export const destinationHotelsCount = catalog.length * 15;
export function hotels(city: string, supplier: "A" | "B"): Hotel[] {
  const base = datasets.get(city.toLowerCase());
  if (!base) return [];
  return base.filter((_, i) => supplier === "A" ? i % 7 !== 0 : i % 6 !== 0).map((h, index) => ({
    ...h,
    price: Math.max(500, h.price + (supplier === "A" ? (index % 3 - 1) * 520 : ((index + 1) % 3 - 1) * 610)),
    supplier: supplier === "A" ? "Supplier A" : "Supplier B",
  }));
}
export type Mode = "normal" | "slow" | "empty" | "error" | "flaky" | "equal" | "a-cheaper";
const attempts = new Map<string, number>();
export function shouldFailFlaky(searchId: string, supplier: "A" | "B"): boolean {
  const key = `${searchId}:${supplier}`; const n = attempts.get(key) ?? 0;
  if (n < 2) { attempts.set(key, n + 1); return true; }
  attempts.delete(key); return false;
}
