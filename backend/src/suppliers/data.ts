import type {Hotel} from '../temporal/workflows.js';
const datasets:Record<string,Array<Omit<Hotel,'supplier'>>>= {
 london:[{hotelId:'london-kensington',name:'The Kensington House',city:'London',price:184,stars:4,amenities:['Wi-Fi','Breakfast']},{hotelId:'london-thames',name:'Thames View Hotel',city:'London',price:219,stars:5,amenities:['Wi-Fi','Pool']}],
 paris:[{hotelId:'paris-lumiere',name:'Hotel Lumiere',city:'Paris',price:172,stars:4,amenities:['Wi-Fi','Breakfast']},{hotelId:'paris-maison',name:'Maison Saint-Germain',city:'Paris',price:208,stars:5,amenities:['Wi-Fi','Spa']}],
 tokyo:[{hotelId:'tokyo-shinjuku',name:'Shinjuku Grand',city:'Tokyo',price:146,stars:4,amenities:['Wi-Fi','Gym']},{hotelId:'tokyo-sakura',name:'Sakura Stay',city:'Tokyo',price:163,stars:3,amenities:['Wi-Fi','Breakfast']}],
};
export function hotels(city:string,supplier:'A'|'B'):Hotel[]{const base=datasets[city.toLowerCase()]??[{hotelId:`${city.toLowerCase()}-central`,name:`${city} Central Hotel`,city,price:150,stars:4,amenities:['Wi-Fi']}];return base.map(h=>({...h,price:Math.max(50,h.price+(supplier==='A'?0:-12)),supplier:supplier==='A'?'Supplier A':'Supplier B'}));}
export type Mode='normal'|'slow'|'empty'|'error'|'flaky'|'equal'|'a-cheaper';
const attempts=new Map<string,number>();
export function shouldFailFlaky(searchId:string,supplier:'A'|'B'):boolean{const key=`${searchId}:${supplier}`;const n=attempts.get(key)??0;if(n<2){attempts.set(key,n+1);return true;}attempts.delete(key);return false;}

