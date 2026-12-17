// The ads shown in the ad slots: 40 sample campus ads (square images in
// public/campus-promos/, made for this site). The offers in them are fictional,
// so every ad is labelled "Ad · Sample" and links to the Advertise page, except
// the Lost & Found one, which opens the real map. To add an ad: put an 800x800
// image in public/campus-promos/ and add one line below.
//
// Fields: id, category, tag, title, subtitle, cta, image, href.

export const AD_INVENTORY = [
  {"id": "01-vintage-film-camera", "category": "Auctions", "tag": "LIVE AUCTION", "title": "Vintage Film Camera", "subtitle": "Snap it before the timer hits zero", "cta": "Place Bid", "image": "/campus-promos/01-vintage-film-camera.webp", "href": "/advertise"},
  {"id": "02-midnight-tech-drop", "category": "Auctions", "tag": "TECH DROP", "title": "Midnight Tech Drop", "subtitle": "Gently used iPads & monitors from $15", "cta": "Bid Now", "image": "/campus-promos/02-midnight-tech-drop.webp", "href": "/advertise"},
  {"id": "03-sneaker-streetwear-bid", "category": "Auctions", "tag": "LIMITED LOT", "title": "Sneaker & Streetwear Bid", "subtitle": "Rare kicks from graduating seniors", "cta": "View Lot", "image": "/campus-promos/03-sneaker-streetwear-bid.webp", "href": "/advertise"},
  {"id": "04-desk-setup-clearance", "category": "Auctions", "tag": "CLEARANCE", "title": "Desk Setup Clearance", "subtitle": "Mechanical keyboards & monitor arms", "cta": "Join Auction", "image": "/campus-promos/04-desk-setup-clearance.webp", "href": "/advertise"},
  {"id": "05-vinyl-record-crate", "category": "Auctions", "tag": "MUSIC LOT", "title": "Vinyl Record Crate", "subtitle": "50+ indie & lo-fi classics up for bid", "cta": "Start Bidding", "image": "/campus-promos/05-vinyl-record-crate.webp", "href": "/advertise"},
  {"id": "06-move-out-mega-auction", "category": "Auctions", "tag": "FINALS WEEK", "title": "Move-Out Mega Auction", "subtitle": "Dorm gear going fast before finals", "cta": "Browse Lots", "image": "/campus-promos/06-move-out-mega-auction.webp", "href": "/advertise"},
  {"id": "07-graphing-calculator-deals", "category": "Auctions", "tag": "EXAM GEAR", "title": "Graphing Calculator Deals", "subtitle": "Skip retail — bid smart before exams", "cta": "Bid Today", "image": "/campus-promos/07-graphing-calculator-deals.webp", "href": "/advertise"},
  {"id": "08-acoustic-guitar-flash-bid", "category": "Auctions", "tag": "FLASH BID", "title": "Acoustic Guitar Flash Bid", "subtitle": "Lightly strummed, ready for the quad", "cta": "Place Bid", "image": "/campus-promos/08-acoustic-guitar-flash-bid.webp", "href": "/advertise"},
  {"id": "09-free-textbook-wall", "category": "Free Claims", "tag": "FREE CLAIM", "title": "Free Textbook Wall", "subtitle": "First to tap claims Calc & Bio editions", "cta": "Claim Free", "image": "/campus-promos/09-free-textbook-wall.webp", "href": "/advertise"},
  {"id": "10-dorm-plant-rescue", "category": "Free Claims", "tag": "DORM RESCUE", "title": "Dorm Plant Rescue", "subtitle": "Adopt a pothos or succulent before break", "cta": "Adopt Now", "image": "/campus-promos/10-dorm-plant-rescue.webp", "href": "/advertise"},
  {"id": "11-verified-lost-found", "category": "Free Claims", "tag": "LOST & FOUND", "title": "Verified Lost & Found", "subtitle": "Check campus claims for keys & AirPods", "cta": "Check Claims", "image": "/campus-promos/11-verified-lost-found.webp", "href": "/map"},
  {"id": "12-leftover-event-pizza", "category": "Free Claims", "tag": "FREE FOOD", "title": "Leftover Event Pizza", "subtitle": "Free slices in Engineering Hall Rm 204", "cta": "Claim Slice", "image": "/campus-promos/12-leftover-event-pizza.webp", "href": "/advertise"},
  {"id": "13-coat-hoodie-swap", "category": "Free Claims", "tag": "CAMPUS SWAP", "title": "Coat & Hoodie Swap", "subtitle": "Trade winter layers at Student Union", "cta": "Swap Free", "image": "/campus-promos/13-coat-hoodie-swap.webp", "href": "/advertise"},
  {"id": "14-lab-coat-goggles", "category": "Free Claims", "tag": "STEM FREEBIE", "title": "Lab Coat & Goggles", "subtitle": "Done with Chem 101? Claim a set free", "cta": "Claim Gear", "image": "/campus-promos/14-lab-coat-goggles.webp", "href": "/advertise"},
  {"id": "15-free-mini-fridge-drop", "category": "Free Claims", "tag": "DORM DROP", "title": "Free Mini-Fridge Drop", "subtitle": "Claim & haul from North Hall today", "cta": "Claim Now", "image": "/campus-promos/15-free-mini-fridge-drop.webp", "href": "/advertise"},
  {"id": "16-art-supplies-free-bin", "category": "Free Claims", "tag": "FREE BIN", "title": "Art Supplies Free Bin", "subtitle": "Sketchbooks, acrylics & canvases", "cta": "Grab Free", "image": "/campus-promos/16-art-supplies-free-bin.webp", "href": "/advertise"},
  {"id": "17-quad-brew-coffee-co", "category": "Food & Coffee", "tag": "STUDENT PERK", "title": "Quad Brew Coffee Co.", "subtitle": "$2 iced oat lattes with student ID", "cta": "Get Pass", "image": "/campus-promos/17-quad-brew-coffee-co.webp", "href": "/advertise"},
  {"id": "18-slice-study-pizzeria", "category": "Food & Coffee", "tag": "LATE NIGHT", "title": "Slice & Study Pizzeria", "subtitle": "2-for-1 midnight slices to your dorm", "cta": "Order Now", "image": "/campus-promos/18-slice-study-pizzeria.webp", "href": "/advertise"},
  {"id": "19-boba-lab-campus-bar", "category": "Food & Coffee", "tag": "FINALS TREAT", "title": "Boba Lab Campus Bar", "subtitle": "Free tapioca pearls all finals week", "cta": "Redeem", "image": "/campus-promos/19-boba-lab-campus-bar.webp", "href": "/advertise"},
  {"id": "20-bagel-schmear-cart", "category": "Food & Coffee", "tag": "MORNING CART", "title": "Bagel & Schmear Cart", "subtitle": "Warm bagels outside the main library", "cta": "See Menu", "image": "/campus-promos/20-bagel-schmear-cart.webp", "href": "/advertise"},
  {"id": "21-ramen-bowl-express", "category": "Food & Coffee", "tag": "QUICK BITE", "title": "Ramen Bowl Express", "subtitle": "Hot tonkotsu ready in 6 mins flat", "cta": "Order Ahead", "image": "/campus-promos/21-ramen-bowl-express.webp", "href": "/advertise"},
  {"id": "22-matcha-cloud-caf", "category": "Food & Coffee", "tag": "STUDY CAFE", "title": "Matcha Cloud Café", "subtitle": "Quiet booths, fast Wi-Fi & iced matcha", "cta": "Find Us", "image": "/campus-promos/22-matcha-cloud-caf.webp", "href": "/advertise"},
  {"id": "23-taco-truck-tuesdays", "category": "Food & Coffee", "tag": "TUESDAYS", "title": "Taco Truck Tuesdays", "subtitle": "$3 street tacos by Science Plaza", "cta": "View Spot", "image": "/campus-promos/23-taco-truck-tuesdays.webp", "href": "/advertise"},
  {"id": "24-rec-center-smoothie-bar", "category": "Food & Coffee", "tag": "POST WORKOUT", "title": "Rec Center Smoothie Bar", "subtitle": "Post-workout berry bowls & protein", "cta": "Fuel Up", "image": "/campus-promos/24-rec-center-smoothie-bar.webp", "href": "/advertise"},
  {"id": "25-peer-calc-stats-tutors", "category": "Study & Tech", "tag": "PEER TUTORS", "title": "Peer Calc & Stats Tutors", "subtitle": "Ace midterms with A+ senior mentors", "cta": "Book Free", "image": "/campus-promos/25-peer-calc-stats-tutors.webp", "href": "/advertise"},
  {"id": "26-campus-bike-tune-up", "category": "Study & Tech", "tag": "BIKE SHOP", "title": "Campus Bike Tune-Up", "subtitle": "$10 brake check & flat fix by the racks", "cta": "Book Slot", "image": "/campus-promos/26-campus-bike-tune-up.webp", "href": "/advertise"},
  {"id": "27-fast-laptop-repair", "category": "Study & Tech", "tag": "SAME DAY", "title": "Fast Laptop Repair", "subtitle": "Same-day screen & battery swaps", "cta": "Get Quote", "image": "/campus-promos/27-fast-laptop-repair.webp", "href": "/advertise"},
  {"id": "28-print-bind-hub", "category": "Study & Tech", "tag": "PRINT HUB", "title": "Print & Bind Hub", "subtitle": "5¢ color thesis & notes printing", "cta": "Upload PDF", "image": "/campus-promos/28-print-bind-hub.webp", "href": "/advertise"},
  {"id": "29-resume-portfolio-clinic", "category": "Study & Tech", "tag": "CAREER PREP", "title": "Resume & Portfolio Clinic", "subtitle": "15-min review before internship fair", "cta": "Reserve", "image": "/campus-promos/29-resume-portfolio-clinic.webp", "href": "/advertise"},
  {"id": "30-dorm-laundry-pickup", "category": "Study & Tech", "tag": "DORM SERVICE", "title": "Dorm Laundry Pickup", "subtitle": "Wash, fold & drop-off at your hall", "cta": "Try First Free", "image": "/campus-promos/30-dorm-laundry-pickup.webp", "href": "/advertise"},
  {"id": "31-study-pod-booking", "category": "Study & Tech", "tag": "QUIET ZONES", "title": "Study Pod Booking", "subtitle": "Reserve quiet Floor 4 rooms in 2 taps", "cta": "Book Pod", "image": "/campus-promos/31-study-pod-booking.webp", "href": "/advertise"},
  {"id": "32-charger-tech-rentals", "category": "Study & Tech", "tag": "FREE LOAN", "title": "Charger & Tech Rentals", "subtitle": "Forgot USB-C? Borrow free at the desk", "cta": "Borrow Now", "image": "/campus-promos/32-charger-tech-rentals.webp", "href": "/advertise"},
  {"id": "33-open-mic-night", "category": "Campus Life", "tag": "FRIDAY 8 PM", "title": "Open Mic Night", "subtitle": "Friday 8 PM at the Courtyard — free", "cta": "RSVP Free", "image": "/campus-promos/33-open-mic-night.webp", "href": "/advertise"},
  {"id": "34-campus-thrift-pop-up", "category": "Campus Life", "tag": "POP-UP", "title": "Campus Thrift Pop-Up", "subtitle": "Curated vintage tees on the main lawn", "cta": "See Drop", "image": "/campus-promos/34-campus-thrift-pop-up.webp", "href": "/advertise"},
  {"id": "35-intramural-pickleball", "category": "Campus Life", "tag": "INTRAMURALS", "title": "Intramural Pickleball", "subtitle": "Sign up your doubles team by Thursday", "cta": "Join League", "image": "/campus-promos/35-intramural-pickleball.webp", "href": "/advertise"},
  {"id": "36-outdoor-film-night", "category": "Campus Life", "tag": "MOVIE NIGHT", "title": "Outdoor Film Night", "subtitle": "Indie screening under the stars", "cta": "Save Seat", "image": "/campus-promos/36-outdoor-film-night.webp", "href": "/advertise"},
  {"id": "37-campus-radio-tryouts", "category": "Campus Life", "tag": "CAMPUS FM", "title": "Campus Radio Tryouts", "subtitle": "Host your own late-night music show", "cta": "Apply Now", "image": "/campus-promos/37-campus-radio-tryouts.webp", "href": "/advertise"},
  {"id": "38-weekend-hike-club", "category": "Campus Life", "tag": "OUTDOORS", "title": "Weekend Hike Club", "subtitle": "Free shuttle to Ridge Trail Sat 7 AM", "cta": "Join Hike", "image": "/campus-promos/38-weekend-hike-club.webp", "href": "/advertise"},
  {"id": "39-24-hr-campus-hackathon", "category": "Campus Life", "tag": "$2,000 PRIZES", "title": "24-Hr Campus Hackathon", "subtitle": "Free snacks, merch & $2,000 in prizes", "cta": "Register", "image": "/campus-promos/39-24-hr-campus-hackathon.webp", "href": "/advertise"},
  {"id": "40-finals-puppy-lounge", "category": "Campus Life", "tag": "DE-STRESS", "title": "Finals Puppy Lounge", "subtitle": "De-stress with therapy dogs on the quad", "cta": "Visit Quad", "image": "/campus-promos/40-finals-puppy-lounge.webp", "href": "/advertise"},
];

/**
 * Picks the ad for one slot. Slots on the same page get different ads as long
 * as their indexes differ (up to the inventory size); the seed changes per
 * visit so ads rotate.
 */
export function pickAd(seed, slotIndex, inventory = AD_INVENTORY) {
  if (!inventory.length) return null;
  const n = inventory.length;
  const i = (((seed + slotIndex) % n) + n) % n;
  return inventory[i];
}

/** Ads are on unless VITE_SHOW_ADS is set to "false". */
export function adsEnabled(env = import.meta.env) {
  return String(env?.VITE_SHOW_ADS ?? "true").toLowerCase() !== "false";
}

/**
 * Which slot number each placement uses. Every page shows the site-wide top
 * and bottom ads plus its own, and these numbers keep them all different.
 */
export const AD_SLOTS = {
  top: 0,
  pageFirst: 1, // listing pages, the map, the advertise page
  pageSecond: 2,
  pageThird: 3,
  bottom: 6,
  feedStart: 7, // feed cards: 7, 8, 9, …
};

/** One random seed per page load, so ads rotate between visits but not on every re-render. */
export const SESSION_SEED = Math.floor(Math.random() * 1000);
