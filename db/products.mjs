export const collection = [
  ["Alder", "Oak", "Honey", "50 × 48 × 78", 120, "Smoked oak"],
  ["Soren", "Oak", "Ink", "46 × 48 × 82", 155, "Natural"],
  ["Cove", "Leather", "Cognac", "49 × 54 × 79", 230, "Espresso"],
  ["Neve", "Bouclé", "Ivory", "48 × 52 × 80", 210, "Oat"],
  ["Fenn", "Birch", "Olive", "47 × 50 × 77", 135, "Clay"],
  ["Block", "Walnut", "Walnut", "48 × 48 × 76", 280],
  ["Reed", "Oak", "Honey", "125 × 125 × 75", 840, "Smoked oak"],
  ["Isle", "Walnut", "Walnut", "118 × 60 × 38", 460],
  ["Glass", "Steel", "Chrome", "48 × 48 × 52", 260],
  ["Field", "Oak", "Natural", "128 × 55 × 74", 620, "Ink"],
  ["Dune", "Travertine", "Sand", "42 × 42 × 42", 380],
  ["Span", "Oak", "Ink", "185 × 90 × 75", 990],
  ["Mora", "Bouclé", "Moss", "94 × 90 × 74", 720, "Oat"],
  ["Noma", "Bouclé", "Ivory", "88 × 80 × 75", 690, "Olive"],
  ["Haven", "Leather", "Cognac", "76 × 85 × 79", 870],
  ["Pale", "Linen", "Flax", "69 × 80 × 78", 580, "Sand"],
  ["Terra", "Velvet", "Rust", "88 × 84 × 72", 670],
  ["Sling", "Leather", "Ink", "72 × 82 × 80", 740],
  ["Halo", "Brass", "Brass", "25 × 25 × 36", 85, "Bronze"],
  ["Lune", "Glass", "Opal", "26 × 26 × 36", 110],
  ["Stem", "Steel", "Olive", "20 × 42 × 50", 145, "Ink"],
  ["Pleat", "Ceramic", "Clay", "34 × 34 × 44", 190],
  ["Arc", "Steel", "Chrome", "29 × 29 × 39", 175],
  ["Line", "Steel", "Ink", "30 × 42 × 154", 240],
];
export const care = (m) =>
  ["Linen", "Bouclé", "Velvet"].includes(m)
    ? "Vacuum gently with a soft brush. Blot spills without rubbing."
    : m === "Leather"
      ? "Dust with a dry cloth. Keep away from radiators and direct sunlight."
      : ["Oak", "Walnut", "Birch"].includes(m)
        ? "Wipe along the grain with a barely damp cloth. Dry promptly and avoid standing water."
        : "Use a soft dry cloth. Avoid abrasive cleaners. Disconnect lamps before cleaning.";
