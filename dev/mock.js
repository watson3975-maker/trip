/* Made-up trip for testing the app's screens. Not real data. */
window.TRIP = {
  name: "Test Trip", updated: "2026-12-01", start: "2026-12-10", end: "2027-01-20", endNote: "Home",
  rates: { date: "2026-12-01", list: [["KRW", 905], ["JPY", 99], ["EUR", 0.61], ["ZAR", 11.9], ["USD", 0.65]] },
  chapters: [
    { key: "korea", id: "korea", name: "Korea", cur: "KRW", start: "2026-12-10", end: "2026-12-24", tz: "Asia/Seoul", color: "#E0474C", country: "South Korea" },
    { key: "japan", id: "japan", name: "Japan", cur: "JPY", start: "2026-12-24", end: "2027-01-05", tz: "Asia/Tokyo", color: "#E8833A", country: "Japan" },
    { key: "europe", id: "europe", name: "Europe", cur: "EUR", start: "2027-01-05", end: "2027-01-20", tz: "Europe/Paris", color: "#3D6FD6", country: "France" }],
  nights: [],
  tickets: {},
  items: [
    { id: "f1", kind: "flight", ch: "korea", title: "Sydney to Seoul", date: "2026-12-10", status: "paid", low: 900, high: 900, carrier: "KE", ref: "ABC123", legs: [{ from: "SYD", to: "ICN", fromName: "Sydney", toName: "Seoul", dep: "10:00", arr: "18:30", date: "2026-12-10", dur: "10h 30m", no: "KE402" }] },
    { id: "s1", kind: "stay", ch: "korea", title: "Hotel in Seoul", place: "Seoul", date: "2026-12-10", end: "2026-12-17", status: "paid", low: 700, high: 700 },
    { id: "s2", kind: "stay", ch: "korea", title: "Busan guesthouse", place: "Busan", date: "2026-12-17", end: "2026-12-24", status: "tobook", low: 300, high: 500 },
    { id: "t1", kind: "train", ch: "korea", title: "KTX Seoul to Busan", date: "2026-12-17", status: "tobook", low: 40, high: 60, legs: [{ from: "Seoul", to: "Busan", toName: "Busan", dep: "09:00", arr: "11:40", date: "2026-12-17" }] },
    { id: "f2", kind: "flight", ch: "japan", title: "Busan to Osaka", date: "2026-12-24", status: "paid", low: 150, high: 150, carrier: "7C", legs: [{ from: "PUS", to: "KIX", toName: "Osaka", dep: "12:00", arr: "13:30", date: "2026-12-24", no: "7C1101" }] },
    { id: "s3", kind: "stay", ch: "japan", title: "Osaka flat", place: "Osaka", date: "2026-12-24", end: "2027-01-05", status: "maybe", low: 900, high: 1200 },
    { id: "f3", kind: "flight", ch: "europe", title: "Osaka to Paris", date: "2027-01-05", status: "decide", low: 800, high: 1100, legs: [{ from: "KIX", to: "CDG", toName: "Paris", dep: "11:00", arr: "18:00", date: "2027-01-05" }] },
    { id: "s4", kind: "stay", ch: "europe", title: "Paris hotel", place: "Paris", date: "2027-01-05", end: "2027-01-20", status: "tobook", low: 1500, high: 2100 },
    { id: "d1", kind: "cost", ch: "korea", cat: "Daily spending", title: "Korea daily", price: "A$60 to A$90 a day", low: 840, high: 1260 },
    { id: "d2", kind: "cost", ch: "japan", cat: "Daily spending", title: "Japan daily", price: "A$70 to A$100 a day", low: 840, high: 1200 }],
  ledger: [{ id: "l1", text: "Sam paid the Seoul hotel deposit", detail: "Half each", aud: -120, settled: false, date: "2026-11-20" }, { id: "l2", text: "Visa fees", detail: "Paid back", aud: 80, settled: true }],
  todos: [{ id: "td1", text: "Book Busan stay", due: "2026-12-15" }, { id: "td2", text: "Travel insurance", done: true }],
  info: { insurance: { name: "Test Insure", policy: "P-1", dates: "10 Dec to 20 Jan", excess: "A$100", contacts: [{ value: "+61 2 0000 0000", label: "Insurer help line", tel: "+61200000000" }], limits: [], theft: [], medical: "", notCovered: [] }, emergency: [], consular: { value: "+61 2 6261 3305", label: "Consular help", tel: "+61262613305" }, passports: [], zones: [], tips: [] }
};
