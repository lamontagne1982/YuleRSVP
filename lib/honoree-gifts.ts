/**
 * v6.22 gifts for the guest of honor ("Gifts for Maya"): gift idea categories suited to the occasion, each an
 * Amazon search link carrying the site's Associate tag. Search links only: no product is named and no ASIN is
 * ever invented, so nothing goes stale. The tag belongs to the site, never the host (the disclosure line on the
 * page says YuleRSVP earns from qualifying purchases; nothing says or implies the host does).
 * No names are drawn: every guest can pick any idea, or bring something of their own.
 */
import { cleanSearch } from "@/lib/grab-bag";
import type { CategoryId } from "@/lib/occasions";

export type HonoreeIdea = { id: string; label: string; hint: string; search: string; emoji: string };

const IDEAS: Partial<Record<CategoryId, HonoreeIdea[]>> = {
  graduation: [
    { id: "keepsake", label: "Graduation keepsakes", hint: "Frames, shadow boxes, class-year gifts", search: "graduation keepsake gift frame", emoji: "🎓" },
    { id: "dorm", label: "Dorm and first apartment", hint: "Bedding, storage, a good lamp", search: "college dorm essentials gift", emoji: "🛏️" },
    { id: "tech", label: "Tech they'll use", hint: "Earbuds, chargers, a laptop bag", search: "graduation gift tech accessories", emoji: "🎧" },
    { id: "career", label: "Starting a career", hint: "A nice pen, a padfolio, a work bag", search: "professional padfolio gift graduate", emoji: "💼" },
    { id: "books", label: "Books for the next chapter", hint: "Advice and inspiration", search: "inspirational books for graduates", emoji: "📚" },
    { id: "travel", label: "Travel gear", hint: "Luggage, packing cubes, a passport wallet", search: "travel gifts for graduates", emoji: "🧳" },
  ],
  retirement: [
    { id: "hobby", label: "A new hobby", hint: "Painting, woodworking, a starter kit", search: "hobby starter kit gift for adults", emoji: "🎨" },
    { id: "garden", label: "Gardening", hint: "Good tools, gloves, a kneeler", search: "gardening gift set", emoji: "🌱" },
    { id: "travel", label: "Travel and adventure", hint: "Travel guides, luggage, maps", search: "travel gifts for retirees", emoji: "🧳" },
    { id: "relax", label: "Time to relax", hint: "A hammock, a cozy robe, slippers", search: "relaxation gifts for retirement", emoji: "🛋️" },
    { id: "keepsake", label: "Retirement keepsakes", hint: "Signature frames, engraved gifts", search: "retirement keepsake gift", emoji: "🏅" },
    { id: "books", label: "Books and puzzles", hint: "Something to settle in with", search: "jigsaw puzzles and books gift adults", emoji: "📚" },
  ],
  baby_shower: [
    { id: "essentials", label: "Baby essentials", hint: "Diapers, wipes, burp cloths", search: "newborn baby essentials", emoji: "🍼" },
    { id: "clothes", label: "Baby clothes", hint: "Onesies, sleepers, socks", search: "newborn baby clothes set", emoji: "👶" },
    { id: "nursery", label: "Nursery", hint: "Swaddles, a night light, storage", search: "nursery essentials gift", emoji: "🧸" },
    { id: "books", label: "Board books", hint: "Start the library", search: "baby board books set", emoji: "📖" },
    { id: "bath", label: "Bath time", hint: "Hooded towels, a baby tub, gentle soap", search: "baby bath gift set", emoji: "🛁" },
    { id: "parents", label: "For the new parents", hint: "Snacks, a water bottle, comfort", search: "gifts for new parents", emoji: "💛" },
  ],
  housewarming: [
    { id: "kitchen", label: "Kitchen", hint: "A good knife, a cutting board, towels", search: "housewarming kitchen gift", emoji: "🍳" },
    { id: "plants", label: "Plants", hint: "Easy houseplants and pretty pots", search: "easy indoor plant gift pot", emoji: "🪴" },
    { id: "cozy", label: "Cozy touches", hint: "Throws, candles, pillows", search: "cozy home gifts throw candle", emoji: "🕯️" },
    { id: "tools", label: "Tool kit", hint: "Every new home needs one", search: "home tool kit gift", emoji: "🧰" },
    { id: "entertain", label: "Entertaining", hint: "Serving boards, glasses, coasters", search: "entertaining gifts serving board", emoji: "🥂" },
    { id: "doormat", label: "Welcome mats", hint: "Something for the front door", search: "welcome doormat housewarming gift", emoji: "🏡" },
  ],
  bar_bat_mitzvah: [
    { id: "judaica", label: "Judaica keepsakes", hint: "Kiddush cups, candlesticks", search: "bar bat mitzvah judaica gift", emoji: "✡️" },
    { id: "tallit", label: "Tallit bags and cases", hint: "Something personal", search: "tallit bag gift", emoji: "🎁" },
    { id: "books", label: "Books", hint: "Jewish history, stories, inspiration", search: "books for bar bat mitzvah", emoji: "📚" },
    { id: "jewelry", label: "Jewelry and keepsakes", hint: "Star of David, engraved gifts", search: "star of david necklace gift teen", emoji: "💎" },
    { id: "tech", label: "Tech and fun", hint: "Headphones, games, hobbies", search: "gifts for teens tech", emoji: "🎧" },
    { id: "tzedakah", label: "Tzedakah boxes", hint: "Giving, a lasting tradition", search: "tzedakah box gift", emoji: "🪙" },
  ],
  baptism: [
    { id: "keepsake", label: "Baptism keepsakes", hint: "Keepsake boxes, frames", search: "baptism keepsake gift", emoji: "🕊️" },
    { id: "bible", label: "Children's Bibles", hint: "Picture Bibles and prayer books", search: "children's bible gift baptism", emoji: "📖" },
    { id: "cross", label: "Crosses and jewelry", hint: "A wall cross or a small necklace", search: "baptism cross gift", emoji: "✝️" },
    { id: "blanket", label: "Blankets", hint: "Soft and personal", search: "baptism blanket gift", emoji: "🧸" },
    { id: "frames", label: "Picture frames", hint: "For the photos from the day", search: "baptism picture frame", emoji: "🖼️" },
    { id: "books", label: "Board books", hint: "Gentle stories and prayers", search: "baby prayer board book", emoji: "📚" },
  ],
  first_communion: [
    { id: "rosary", label: "Rosaries", hint: "A first rosary to keep", search: "first communion rosary gift", emoji: "📿" },
    { id: "bible", label: "Bibles and prayer books", hint: "A first missal or Bible", search: "first communion bible gift", emoji: "📖" },
    { id: "keepsake", label: "Keepsake boxes", hint: "For the rosary and the day's mementos", search: "first communion keepsake box", emoji: "🎁" },
    { id: "jewelry", label: "Cross necklaces", hint: "Small and simple", search: "first communion cross necklace", emoji: "✝️" },
    { id: "frames", label: "Picture frames", hint: "For the photos from the day", search: "first communion picture frame", emoji: "🖼️" },
    { id: "books", label: "Saints and stories", hint: "Books for young readers", search: "books about saints for kids", emoji: "📚" },
  ],
  quinceanera: [
    { id: "jewelry", label: "Jewelry", hint: "Necklaces, bracelets, earrings", search: "quinceanera jewelry gift", emoji: "💎" },
    { id: "keepsake", label: "Keepsakes", hint: "Jewelry boxes, photo albums", search: "quinceanera keepsake gift", emoji: "👑" },
    { id: "beauty", label: "Beauty and self-care", hint: "Makeup bags, perfume, spa sets", search: "teen girl beauty gift set", emoji: "💄" },
    { id: "frames", label: "Photo albums and frames", hint: "For the photos from the night", search: "quinceanera photo album", emoji: "🖼️" },
    { id: "religious", label: "Religious gifts", hint: "Rosaries, crosses, Bibles", search: "quinceanera rosary gift", emoji: "📿" },
    { id: "tech", label: "Tech and fun", hint: "Headphones, a camera, games", search: "gifts for teen girls tech", emoji: "🎧" },
  ],
  going_away: [
    { id: "travel", label: "Travel gear", hint: "Packing cubes, a neck pillow, a passport wallet", search: "travel essentials gift", emoji: "🧳" },
    { id: "memories", label: "Memory keepers", hint: "Photo books, frames, a journal", search: "going away gift photo book", emoji: "📸" },
    { id: "newplace", label: "For the new place", hint: "Kitchen basics, a cozy throw", search: "new apartment essentials gift", emoji: "🏠" },
    { id: "stayintouch", label: "Staying in touch", hint: "Stationery, stamps, a digital frame", search: "digital picture frame gift", emoji: "✉️" },
    { id: "hometown", label: "A taste of home", hint: "Local treats and keepsakes", search: "hometown gift keepsake", emoji: "🍪" },
    { id: "comfort", label: "Comfort for the road", hint: "Headphones, a water bottle, snacks", search: "road trip travel comfort gifts", emoji: "🎧" },
  ],
  mothers_day: [
    { id: "flowers", label: "Flowers and plants", hint: "Something blooming", search: "mothers day flowers plant gift", emoji: "💐" },
    { id: "pamper", label: "Pampering", hint: "Spa sets, a soft robe, candles", search: "mothers day spa gift set", emoji: "🛁" },
    { id: "jewelry", label: "Jewelry", hint: "Something personal", search: "mothers day jewelry gift", emoji: "💎" },
    { id: "kitchen", label: "Kitchen and treats", hint: "Tea, chocolates, a nice mug", search: "mothers day gourmet gift", emoji: "☕" },
    { id: "garden", label: "Gardening", hint: "Tools, gloves, seeds", search: "gardening gift for mom", emoji: "🌱" },
    { id: "keepsake", label: "Keepsakes", hint: "Frames, photo books", search: "mothers day keepsake gift", emoji: "🖼️" },
  ],
  fathers_day: [
    { id: "grill", label: "Grilling", hint: "Tools, rubs, a meat thermometer", search: "fathers day grilling gift", emoji: "🔥" },
    { id: "tools", label: "Tools and gadgets", hint: "A multitool, a flashlight", search: "fathers day tool gadget gift", emoji: "🧰" },
    { id: "outdoors", label: "Outdoors", hint: "Fishing, camping, golf", search: "fathers day outdoor gift", emoji: "🎣" },
    { id: "coffee", label: "Coffee and treats", hint: "Good coffee, a travel mug", search: "fathers day coffee gift", emoji: "☕" },
    { id: "grooming", label: "Grooming", hint: "Shaving kits, beard care", search: "mens grooming gift set", emoji: "🪒" },
    { id: "keepsake", label: "Keepsakes", hint: "Frames, engraved gifts", search: "fathers day keepsake gift", emoji: "🖼️" },
  ],
  birthday: [
    { id: "experience", label: "Fun and games", hint: "Games, puzzles, hobbies", search: "birthday gift games puzzles", emoji: "🎲" },
    { id: "books", label: "Books", hint: "A good read for their age", search: "best books gift", emoji: "📚" },
    { id: "cozy", label: "Cozy things", hint: "Blankets, slippers, a soft hoodie", search: "cozy birthday gift", emoji: "🧸" },
    { id: "treats", label: "Treats", hint: "Chocolates, snacks, sweets", search: "birthday treats gift box", emoji: "🍫" },
    { id: "tech", label: "Tech and gadgets", hint: "Earbuds, chargers, fun gadgets", search: "birthday gift gadgets", emoji: "🎧" },
    { id: "art", label: "Art and crafts", hint: "Kits, markers, sketchbooks", search: "art craft kit gift", emoji: "🎨" },
  ],
};

/** The gift idea categories for this kind of party (empty when it has none). */
export function honoreeIdeas(category: string | null | undefined): HonoreeIdea[] {
  return IDEAS[(category ?? "") as CategoryId] ?? [];
}

/** https://www.amazon.com/s?k=graduation+keepsake+gift+frame&tag=yulersvp-20 (null when the words are empty). */
export function honoreeIdeaHref(search: string, tag: string | null): string | null {
  const k = cleanSearch(search);
  if (!k) return null;
  const params = new URLSearchParams({ k });
  if (tag) params.set("tag", tag);
  return "https://www.amazon.com/s?" + params.toString();
}

/** The section heading: "Gifts for Maya" ("Gift ideas" with no name). */
export function honoreeGiftsHeading(firstName: string): string {
  return firstName ? "Gifts for " + firstName : "Gift ideas";
}
