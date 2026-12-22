/* Sample data for a design check of the preview layout. Not trip data. */
window.TRIP = {
  name: "Test trip", updated: "2026-12-20", start: "2026-12-11", end: "2027-02-15", endNote: "Home on Mon 15 Feb.",
  rates: { date: "28 Nov 2026", list: [["AUD", 1], ["KRW", 1032], ["JPY", 114], ["ZAR", 11.55]] },
  chapters: [
    { id: "korea", name: "South Korea", short: "Korea", from: "2026-12-11", to: "2026-12-15", tz: "Asia/Seoul", cur: "KRW", sos: ["112", "119"], sosNote: "", countries: ["South Korea"] },
    { id: "japan", name: "Japan", short: "Japan", from: "2026-12-15", to: "2026-12-23", tz: "Asia/Tokyo", cur: "JPY", sos: ["110", "119"], sosNote: "", countries: ["Japan"] },
    { id: "sa", name: "South Africa", short: "S. Africa", from: "2026-12-24", to: "2027-01-17", tz: "Africa/Johannesburg", cur: "ZAR", sos: ["10111", "10177"], sosNote: "", countries: ["South Africa"] }
  ],
  nights: [
    { label: "Seoul", code: "SEL", ch: "korea", n: 4, item: "s-seoul", tz: "Asia/Seoul" },
    { label: "Tokyo", code: "TYO", ch: "japan", n: 8, item: "s-tokyo", tz: "Asia/Tokyo" },
    { label: "In the air", code: "", ch: "air", n: 1, item: "f-nrt-cpt" },
    { label: "Cape Town", code: "CPT", ch: "sa", n: 54, item: "s-cpt", tz: "Africa/Johannesburg" }
  ],
  tickets: {},
  items: [
    { id: "s-seoul", kind: "stay", ch: "korea", cat: "Stays", date: "2026-12-11", end: "2026-12-15", title: "Sample hotel Seoul", place: "Seoul", status: "paid", who: "both", ref: "123", price: "A$900", low: 450, high: 450, sam: 450, note: "" },
    { id: "s-tokyo", kind: "stay", ch: "japan", cat: "Stays", date: "2026-12-15", end: "2026-12-23", title: "Sample hotel Tokyo", place: "Tokyo", status: "paid", who: "both", ref: "456", price: "A$1000", low: 500, high: 500, sam: 500, note: "" },
    { id: "o-dinner", kind: "other", ch: "japan", cat: "Food and activities", date: "2026-12-22", title: "Sample dinner booking", carrier: "Tue 22 Dec, 19:00", status: "tobook", who: "both", ref: "", price: "about JPY 8,000", low: 70, high: 90, note: "" },
    { id: "f-nrt-cpt", kind: "flight", ch: "japan", cat: "Flights", date: "2026-12-23", title: "Tokyo to Cape Town", carrier: "Sample Air", status: "paid", who: "both",
      legs: [{ no: "XX809", from: "NRT", fromName: "Tokyo Narita", dep: "16:55", to: "DOH", toName: "Doha", arr: "23:40", dur: "12h 45m" }, { no: "XX1369", from: "DOH", fromName: "Doha", dep: "01:45", to: "CPT", toName: "Cape Town", arr: "10:30", dur: "9h 45m", date: "2026-12-24" }],
      fare: "Economy", bags: "2 x 23 kg checked, 7 kg carry on", seats: "Not picked yet", ref: "ABC123", price: "A$1500", low: 1500, high: 1500, sam: 1500, note: "" },
    { id: "s-cpt", kind: "stay", ch: "sa", cat: "Stays", date: "2026-12-24", end: "2027-02-15", title: "Friend's place", place: "Cape Town", status: "free", who: "both", ref: "", price: "Free", note: "" },
    { id: "c-grj", kind: "car", ch: "sa", cat: "Trains and cars", date: "2027-01-03", end: "2027-01-14", title: "Hire car", carrier: "Not chosen yet", status: "maybe", who: "both", ref: "", price: "About A$250", low: 200, high: 300, note: "" },
    { id: "o-insurance", kind: "other", ch: "trip", cat: "Insurance and admin", date: "2026-12-11", end: "2027-02-08", title: "Travel insurance", carrier: "Sample", status: "paid", who: "me", ref: "RS-1", price: "A$380", low: 380, high: 380, note: "" }
  ],
  todos: [
    { id: "td-1", text: "Pick seats for the Doha flight", due: "2026-12-21", item: "f-nrt-cpt", who: "Both" },
    { id: "td-2", text: "Book the dinner", due: "2026-12-22", item: "o-dinner" },
    { id: "td-3", text: "Weigh the bags", due: "2026-12-22" },
    { id: "td-4", text: "Buy a SIM for South Africa", due: "2026-12-30" }
  ],
  ledger: [],
  packing: { plan: ["Pack light"], cabin: [["Sample Air", "7 kg", "one bag"]], weather: [["Tokyo", "Cold, 3 to 11 degrees"]],
    groups: [{ id: "clothes", title: "Clothes", sub: null, items: [["pk-1", "Jacket", "", "wear"], ["pk-2", "Shirts", "x4", "bag"], ["pk-3", "Charger", "", "cabin"]] }] },
  plan: { by: "Sample plan", notes: [{ t: "Tokyo", l: ["Trains stop around midnight", "Carry cash for small places"] }],
    days: [
      { date: "2026-12-21", city: "Tokyo", ch: "japan", title: "Ginza and teamLab", sub: "", stops: [["09:00", "Breakfast", "Cafe near the hotel", "food"], ["11:00", "Ginza walk", "Shops", "sight"], ["16:30", "teamLab", "Booked", "booked"]] },
      { date: "2026-12-22", city: "Tokyo", ch: "japan", title: "Markets and old town", sub: "Last full day", stops: [["09:00", "Breakfast", "Cafe near the hotel", "food"], ["10:30", "Market walk", "Food stalls", "sight"], ["12:30", "Lunch", "Soba", "food"], ["14:00", "Shopping street", "Small shops", "sight"], ["17:00", "Viewpoint", "Sunset", "sight"], ["19:00", "Dinner", "To book", "todo"]], boxes: [{ t: "Good to know", l: ["Cash only at the market"] }] },
      { date: "2026-12-23", city: "Tokyo", ch: "japan", title: "Fly to Cape Town", sub: "", stops: [["11:14", "Train to Narita", "Reserved seats", "travel"], ["16:55", "Flight", "Doha then Cape Town", "travel"]] }
    ] },
  info: {
    emergency: [["South Korea", "112", "119"], ["Japan", "110", "119"], ["South Africa", "10111", "10177"]],
    consular: { label: "Consular help", value: "+61 2 6261 3305", tel: "+61262613305" },
    passports: [["Japan", "Australian", "Australian"]],
    tips: [["Japan", "Cash is still common"]]
  }
};
