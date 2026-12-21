// ---------- The kitchen: ticking an ingredient shows it going in ----------
//
// Every ingredient line ("4 eggs", "200 g plain flour", "1 cup milk") is read
// for how many and what it is, and matched to a picture and an action:
//
//   crack     eggs crack one by one into the bowl
//   pour      a bottle, carton or jug tips and pours
//   sprinkle  a bag shakes out flour, sugar, cocoa, spices
//   drop      pieces fall in (berries, choc chips, ham)
//   chop      a knife chops it on a board, then the pieces jump in
//   melt      butter or chocolate drops in and melts
//   squeeze   a lemon is squeezed
//   crush     a rolling pin crushes biscuits to crumbs
//   scoop     a spoonful (cream cheese, jam, yoghurt)
//   grate     cheese is grated over the bowl
//   place     it is put on the bench beside the bowl (bread, tortillas, pastry)
//
// Something the kitchen doesn't recognise drops in as a coloured box with a
// grey question mark.

const EMOJI_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';

// [pattern, picture, action, colour, label]. The first match wins, so more
// particular foods come before general ones. A picture is an emoji, or one of
// the shapes drawn here: bag, bottle, jar, block, sheet, berry.
const FOOD = [
  [/egg whites?/, 'egg', 'crack', '#f4f1e8'],
  [/egg yolks?/, 'egg', 'crack', '#f5b52e'],
  [/\beggs?\b(?! noodle)/, 'egg', 'crack', '#f7cd5a'],
  [/cream of tartar/, 'bag', 'sprinkle', '#ffffff', 'TARTAR'],
  [/condensed milk|evaporated milk/, '🥫', 'pour', '#f1e2bb'],
  [/coconut milk|coconut cream/, '🥥', 'pour', '#f8f5ee'],
  [/milk chocolate|milk choc/, '🍫', 'melt', '#7b4a2a'],
  [/powdered milk|milk powder/, 'bag', 'sprinkle', '#fbf8ef', 'MILK POWDER'],
  [/\bmilk\b|buttermilk/, 'carton', 'pour', '#fbfaf5', 'MILK'],
  [/cream cheese/, 'block', 'scoop', '#f8f3e6', 'CREAM CHEESE'],
  [/ice[- ]cream|gelato|sorbet/, '🍨', 'scoop', '#f7ecd2'],
  [/sour cream|creme fraiche|crème fraîche|mascarpone/, 'jar', 'scoop', '#fbf8f0', 'CREAM'],
  [/whipped cream|cream for topping/, '🍦', 'scoop', '#fffdf6'],
  [/\bcream\b|thickened|custard(?! powder)/, 'carton', 'pour', '#fbf6ea', 'CREAM'],
  [/yoghurt|yogurt|skyr/, 'jar', 'scoop', '#f6f3ec', 'YOGHURT'],
  [/peanut butter|nut butter|almond butter|seed butter|tahini/, 'jar', 'scoop', '#c48a4a', 'P. BUTTER'],
  [/chocolate hazelnut|nutella/, 'jar', 'scoop', '#5a3220', 'CHOC SPREAD'],
  [/vegemite|marmite/, 'jar', 'scoop', '#2b1a10', 'VEGEMITE'],
  [/butter|margarine|dairy-free spread/, 'block', 'melt', '#f7df8a', 'BUTTER'],
  [/parmesan|pecorino|grana/, '🧀', 'grate', '#f3e2a6'],
  [/mozzarella|bocconcini/, '🧀', 'grate', '#f8f4e8'],
  [/feta|ricotta|cottage cheese|haloumi|halloumi|goat/, '🧀', 'drop', '#f8f6ee'],
  [/brie|camembert/, '🧀', 'drop', '#f6eed6'],
  [/cheese/, '🧀', 'grate', '#f2c94c'],
  [/icing sugar|powdered sugar|confectioner/, 'bag', 'sprinkle', '#ffffff', 'ICING SUGAR'],
  [/brown sugar|muscovado|rapadura|coconut sugar/, 'bag', 'sprinkle', '#b9824c', 'BROWN SUGAR'],
  [/sugar/, 'bag', 'sprinkle', '#fbfaf6', 'SUGAR'],
  [/cocoa|cacao/, 'bag', 'sprinkle', '#5a3220', 'COCOA'],
  [/self[- ]raising/, 'bag', 'sprinkle', '#fbf7ee', 'SR FLOUR'],
  [/cornflour|corn ?starch|custard powder|arrowroot|tapioca/, 'bag', 'sprinkle', '#fdfbf4', 'CORNFLOUR'],
  [/almond meal|ground almonds|hazelnut meal/, 'bag', 'sprinkle', '#e9d3ae', 'ALMOND MEAL'],
  [/breadcrumbs|panko|crumbs/, 'bag', 'sprinkle', '#e0b878', 'CRUMBS'],
  [/flour|semolina|polenta|cornmeal/, 'bag', 'sprinkle', '#fbf7ee', 'FLOUR'],
  [/baking powder/, 'bag', 'sprinkle', '#ffffff', 'BAKING POWDER'],
  [/bicarb|baking soda/, 'bag', 'sprinkle', '#ffffff', 'BICARB SODA'],
  [/yeast/, 'bag', 'sprinkle', '#d9b27a', 'YEAST'],
  [/gelatine|gelatin|agar/, 'bag', 'sprinkle', '#f6eccf', 'GELATINE'],
  [/jelly crystals|jelly powder/, 'bag', 'sprinkle', '#e2394a', 'JELLY'],
  [/salt/, '🧂', 'sprinkle', '#ffffff'],
  [/cinnamon/, 'jar', 'sprinkle', '#a0522d', 'CINNAMON'],
  [/nutmeg|mixed spice|allspice|cardamom|cloves|star anise/, 'jar', 'sprinkle', '#8a5a3a', 'SPICE'],
  [/turmeric|curry|garam masala/, 'jar', 'sprinkle', '#e0a020', 'SPICE'],
  [/paprika|chilli powder|chilli flakes|cayenne|chili powder|chili flakes/, 'jar', 'sprinkle', '#c8401e', 'PAPRIKA'],
  [/cumin|coriander seed|ground coriander|seasoning|stock cube|stock powder|onion powder|garlic powder/, 'jar', 'sprinkle', '#a8743a', 'SPICE'],
  [/ground ginger/, 'jar', 'sprinkle', '#d9b06a', 'GINGER'],
  [/oregano|thyme|dried basil|dried herbs|mixed herbs|italian herbs|dried parsley|dried dill/, 'jar', 'sprinkle', '#6b7a3a', 'HERBS'],
  [/black pepper|white pepper|\bpepper\b(?!corn|oni|s\b)/, 'jar', 'sprinkle', '#2b2622', 'PEPPER'],
  [/vanilla/, 'bottle', 'pour', '#5a3a1e', 'VANILLA'],
  [/essence|extract|flavouring|flavoring|rose water|orange blossom/, 'bottle', 'pour', '#7a4a2a', 'ESSENCE'],
  [/food colou?r|gel colou?r|colouring|coloring/, 'bottle', 'pour', 'colour', 'COLOUR'],
  [/olive oil/, 'bottle', 'pour', '#c9b13a', 'OLIVE OIL'],
  [/sesame oil/, 'bottle', 'pour', '#b5782a', 'SESAME OIL'],
  [/coconut oil|copha|\boil\b|cooking spray|ghee/, 'bottle', 'pour', '#e3c24a', 'OIL'],
  [/honey/, '🍯', 'pour', '#e8a317'],
  [/golden syrup|glucose|treacle|molasses/, 'bottle', 'pour', '#d48a1e', 'GOLDEN SYRUP'],
  [/maple/, 'bottle', 'pour', '#a8581a', 'MAPLE'],
  [/chocolate syrup|chocolate sauce|chocolate topping|fudge sauce/, 'bottle', 'pour', '#3b2112', 'CHOC SAUCE'],
  [/strawberry syrup|strawberry sauce|raspberry sauce|berry sauce|coulis/, 'bottle', 'pour', '#d42a4a', 'BERRY'],
  [/caramel|dulce de leche|butterscotch|toffee sauce/, 'jar', 'pour', '#c47a2c', 'CARAMEL'],
  [/syrup|cordial/, 'bottle', 'pour', '#c8502a', 'SYRUP'],
  [/soy sauce|tamari|kecap/, 'bottle', 'pour', '#2b1a10', 'SOY'],
  [/fish sauce|oyster sauce|hoisin|worcestershire|teriyaki|plum sauce|mirin/, 'bottle', 'pour', '#3a2010', 'SAUCE'],
  [/bbq sauce|barbecue sauce|steak sauce/, 'bottle', 'pour', '#5a1e10', 'BBQ'],
  [/sweet chilli|sriracha|hot sauce|chilli sauce|chili sauce|tabasco/, 'bottle', 'pour', '#d8401e', 'CHILLI'],
  [/tomato sauce|ketchup|passata|tomato paste|pasta sauce|pizza sauce|crushed tomatoes|diced tomatoes|tinned tomatoes|canned tomatoes|chopped tomatoes/, '🥫', 'pour', '#c8302a'],
  [/mayonnaise|mayo|aioli|dressing|ranch/, 'jar', 'scoop', '#f7efd0', 'MAYO'],
  [/mustard/, 'jar', 'scoop', '#e3b32a', 'MUSTARD'],
  [/pesto/, 'jar', 'scoop', '#5a8a2a', 'PESTO'],
  [/hummus|tzatziki|guacamole|salsa|dip|relish|chutney|gravy|curry paste|tomato chutney/, 'jar', 'scoop', '#d9a55a', 'DIP'],
  [/vinegar/, 'bottle', 'pour', '#f0e6c8', 'VINEGAR'],
  [/miso|laksa paste|tartare|tartar sauce|paste/, 'jar', 'scoop', '#c9873a', 'PASTE'],
  [/lemons?\b.*\b(juice|zest)|(juice|zest) of .*lemon/, '🍋', 'squeeze', '#f6e47a'],
  [/limes?\b.*\b(juice|zest)|(juice|zest) of .*lime/, '🍋', 'squeeze', '#bfe07a'],
  [/oranges?\b.*\b(juice|zest)|(juice|zest) of .*orange/, '🍊', 'squeeze', '#f6a83c'],
  [/apple juice|pineapple juice|cranberry juice|grape juice|fruit juice|juice/, '🧃', 'pour', '#f2b84b'],
  [/lemonade|soda water|creaming soda|soft drink|sparkling|ginger ale|cola/, '🥤', 'pour', '#eef6f2'],
  [/coffee|espresso/, '☕', 'pour', '#4a2a18'],
  [/tea bags?|black tea|green tea|chai|\btea\b/, '🫖', 'pour', '#a5652a'],
  [/stock|broth/, '🥫', 'pour', '#d9a55a'],
  [/ice cubes?|crushed ice|\bice\b/, '🧊', 'drop', '#e6f4fb'],
  [/water/, 'jug', 'pour', '#d9eef7', 'WATER'],
  [/white chocolate/, '🍫', 'melt', '#f6ecd6'],
  [/chocolate chips|choc chips|chocolate chunks|choc bits|chocolate buttons|choc melts|chocolate melts/, '🍫', 'drop', '#3a2010'],
  [/chocolate|choc\b/, '🍫', 'melt', '#4a2a18'],
  [/marshmallow|meringue/, '☁️', 'drop', '#fdfbf7'],
  [/sprinkles|hundreds and thousands|nonpareils|cachous/, '🌈', 'sprinkle', 'rainbow'],
  [/candy|lollies|lolly|m&m|smarties|skittles|jelly beans|jubes|candy canes?/, '🍬', 'drop', '#e63946'],
  [/oreo|chocolate sandwich|chocolate ripple|chocolate biscuit|chocolate cookie/, '🍪', 'crush', '#2b1d18'],
  [/biscuit|cookie|wafer|graham|gingernut|arrowroot|tim tam|scotch finger/, '🍪', 'crush', '#d9a35a'],
  [/crackers?|rice cakes?|pretzels?/, '🍘', 'drop', '#e3c38a'],
  [/jam|marmalade|conserve|lemon curd|\bcurd\b/, 'jar', 'scoop', '#c8264a', 'JAM'],
  [/popcorn|popping corn/, '🍿', 'drop', '#fbf3d6'],
  [/cornflakes|rice bubbles|puffed rice|cereal|weet-?bix|wheat biscuit/, '🥣', 'drop', '#e8c070'],
  [/oats|muesli|granola|bran/, 'bag', 'sprinkle', '#d9c08a', 'OATS'],
  [/desiccated coconut|shredded coconut|flaked coconut|coconut flakes|coconut/, '🥥', 'sprinkle', '#fbf8f1'],
  [/strawberr/, '🍓', 'chop', '#e2394a'],
  [/raspberr/, 'berry', 'drop', '#d42a52'],
  [/blueberr/, '🫐', 'drop', '#3a4a8a'],
  [/blackberr|mixed berries|berries|boysenberr/, '🫐', 'drop', '#5a2a5a'],
  [/cherr/, '🍒', 'drop', '#b0162a'],
  [/banana/, '🍌', 'chop', '#f4e7b3'],
  [/pineapple/, '🍍', 'chop', '#f5d547'],
  [/watermelon/, '🍉', 'chop', '#e8404f'],
  [/rockmelon|cantaloupe|honeydew|melon/, '🍈', 'chop', '#f4b66a'],
  [/mango/, '🥭', 'chop', '#f6a623'],
  [/kiwi/, '🥝', 'chop', '#8cbf3a'],
  [/peach|nectarine|apricot/, '🍑', 'chop', '#f4a259'],
  [/pear/, '🍐', 'chop', '#d9e07a'],
  [/green apple|granny smith/, '🍏', 'chop', '#f3ecc8'],
  [/apple/, '🍎', 'chop', '#f3ecc8'],
  [/orange|mandarin|clementine/, '🍊', 'chop', '#f6a83c'],
  [/lemon/, '🍋', 'squeeze', '#f6e47a'],
  [/lime/, '🍋', 'squeeze', '#bfe07a'],
  [/grape/, '🍇', 'drop', '#8bbf4a'],
  [/passionfruit|passion fruit/, 'berry', 'scoop', '#f2a81d'],
  [/pomegranate/, 'berry', 'drop', '#c8102e'],
  [/acai/, 'berry', 'drop', '#4a1f4a'],
  [/sultanas|raisins|currants|dates|dried fruit|cranberries|dried apricots|prunes|figs/, 'berry', 'drop', '#6b3a22'],
  [/avocado/, '🥑', 'chop', '#9cc256'],
  [/fries|hot chips|potato chips|crisps/, '🍟', 'drop', '#f2c14e'],
  [/sweet potato|kumara/, '🍠', 'chop', '#e88a3a'],
  [/potato|mash/, '🥔', 'chop', '#e8d3a0'],
  [/tomato/, '🍅', 'chop', '#d8301e'],
  [/carrot/, '🥕', 'chop', '#f08a2a'],
  [/spring onion|shallot|chives|scallion|leek/, '🌱', 'chop', '#5fae3c'],
  [/onion/, '🧅', 'chop', '#efe0c8'],
  [/garlic/, '🧄', 'chop', '#f5efe0'],
  [/ginger/, 'jar', 'scoop', '#e0c070', 'GINGER'],
  [/broccoli|broccolini|cauliflower/, '🥦', 'chop', '#4f8f2f'],
  [/lettuce|spinach|kale|cabbage|rocket|salad leaves|bok choy|pak choy|silverbeet|cos\b|iceberg|mixed leaves|watercress/, '🥬', 'chop', '#7cbf4a'],
  [/cucumber|zucchini|courgette/, '🥒', 'chop', '#7cb342'],
  [/capsicum|bell pepper/, '🫑', 'chop', '#d8301e'],
  [/chilli|chili|jalapeno|jalapeño/, '🌶️', 'chop', '#d62a1e'],
  [/corn|sweetcorn/, '🌽', 'drop', '#f4c430'],
  [/mushroom/, '🍄', 'chop', '#c9b59a'],
  [/peas|edamame|snow pea|sugar snap/, '🫛', 'drop', '#5aa531'],
  [/beans|chickpeas|lentils|kidney/, '🫘', 'drop', '#8a4a2a'],
  [/eggplant|aubergine/, '🍆', 'chop', '#5a2a6a'],
  [/pumpkin|butternut|squash/, '🎃', 'chop', '#f08a2a'],
  [/celery|asparagus|green beans|beetroot|radish|bean sprouts|beansprouts|sprouts/, '🥬', 'chop', '#9cc256'],
  [/rhubarb/, '🥬', 'chop', '#d9506a'],
  [/vegetables|veggies|vegies|veg\b/, '🥦', 'drop', '#7cb342'],
  [/nori|seaweed/, 'sheet', 'place', '#1f3a22'],
  [/falafel/, '🧆', 'drop', '#8a5a2a'],
  [/olive/, '🫒', 'drop', '#4a5a2a'],
  [/basil|parsley|coriander|mint|dill|rosemary|thyme|sage|herbs|leaves|bay leaf/, '🌿', 'chop', '#3f8f3a'],
  [/bacon|ham|prosciutto|salami|pepperoni|pancetta|chorizo/, '🥓', 'drop', '#d9707a'],
  [/sausage|frankfurt|hot dogs?|cocktail frank|chipolata/, '🌭', 'drop', '#b5552f'],
  [/chicken|turkey/, '🍗', 'drop', '#e0b27a'],
  [/mince|beef|steak|lamb|pork|veal|meatball|rissole/, '🥩', 'drop', '#9a3a2a'],
  [/salmon|tuna|fish|cod|barramundi|snapper|flathead|trout|sardine/, '🐟', 'drop', '#f0a080'],
  [/prawn|shrimp|seafood|calamari|squid/, '🦐', 'drop', '#f08a6a'],
  [/tofu|tempeh|paneer/, 'block', 'chop', '#f6f1e2', 'TOFU'],
  [/tortilla|wrap|flatbread|pita|pitta|naan|roti|lavash|taco shells?/, '🫓', 'place', '#ecd3a0'],
  [/pastry|filo|phyllo|spring roll wrappers|gyoza wrappers|dumpling wrappers|wonton|rice paper/, 'sheet', 'place', '#f2d8a0'],
  [/croissant/, '🥐', 'place', '#d9a35a'],
  [/bagel/, '🥯', 'place', '#d9a35a'],
  [/bread|toast|buns?\b|rolls?\b|brioche|baguette|crumpet|english muffin|sourdough|muffin|scone|crust/, '🍞', 'place', '#d9a35a'],
  [/spaghetti|pasta|penne|cannelloni|macaroni|fettuccine|linguine|lasagne|lasagna|fusilli|spirals|shells|risoni|orzo|gnocchi|tortellini|ravioli/, '🍝', 'drop', '#f2d38a'],
  [/noodles|vermicelli|ramen|udon|soba/, '🍜', 'drop', '#f0d58c'],
  [/rice|couscous|quinoa|barley|risotto/, '🍚', 'drop', '#fbf8f1'],
  [/pistachio|walnut|pecan|almond|cashew|hazelnut|macadamia|brazil|nuts|peanut/, '🥜', 'drop', '#c48a4a'],
  [/seeds|sesame|chia|linseed|flaxseed|pepitas|poppy/, 'jar', 'sprinkle', '#6d5a3a', 'SEEDS'],
  [/cake|sponge|brownie|cupcake/, '🍰', 'place', '#e9c98f'],
  [/patty pans|patty cases|paper cases|cupcake cases|muffin cases/, '🧁', 'place', '#f29bb5'],
  [/skewers|sticks|toothpicks|straws?/, '🥢', 'place', '#e0c08f'],
];

// Words that make an amount countable ("4 eggs" → four eggs crack).
const NUMBER = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  ten: 10, eleven: 11, twelve: 12, dozen: 12, half: 0.5 };
const FRACT = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 0.33, '⅔': 0.67 };
const UNIT = /^(g|grams?|kg|ml|millilitres?|l|litres?|liters?|cups?|tbsp|tablespoons?|tsp|teaspoons?|pinch|pinches|handfuls?|cloves?|slices?|sheets?|cans?|tins?|packets?|bunch(es)?|sprigs?|pieces?|rashers?|scoops?|sticks?|drops?|dash|splash|knobs?|heaped|level|large|small|medium|x)\b\.?/;

/** "4 eggs" → { count: 4, unit: '', name: 'eggs' }. */
export function parseLine(line) {
  let s = line.toLowerCase().trim();
  let qty = null;
  let m = s.match(/^(\d+)\s+(\d)\/(\d)\s*/) || null;
  if (m) { qty = +m[1] + m[2] / m[3]; s = s.slice(m[0].length); }
  else if ((m = s.match(/^(\d+)\/(\d+)\s*/))) { qty = m[1] / m[2]; s = s.slice(m[0].length); }
  else if ((m = s.match(/^(\d+(?:\.\d+)?)\s*(?:[-–]\s*\d+(?:\.\d+)?)?\s*/))) { qty = +m[1]; s = s.slice(m[0].length); }
  else if (FRACT[s[0]]) { qty = FRACT[s[0]]; s = s.slice(1).trim(); }
  else if ((m = s.match(/^([a-z]+)\s+/)) && NUMBER[m[1]] !== undefined) { qty = NUMBER[m[1]]; s = s.slice(m[0].length); }
  let unit = '';
  if ((m = s.match(UNIT))) { unit = m[1]; s = s.slice(m[0].length).trim(); }
  s = s.replace(/^of\s+/, '');
  return { qty, unit, name: s };
}

/** The picture and action for one ingredient line (`recipe` helps: biscuits a recipe crushes get crushed). */
export function lookup(line, recipe) {
  const { qty, unit, name } = parseLine(line);
  const text = line.toLowerCase();
  for (const [re, pic, act, colour, label] of FOOD) {
    if (!re.test(text)) continue;
    let col = colour;
    if (col === 'colour') col = /pink/.test(text) ? '#ff8fb8' : /green/.test(text) ? '#46c36a' : /blue/.test(text)
      ? '#4a90e2' : /yellow/.test(text) ? '#f5d547' : /purple/.test(text) ? '#9b5de5' : '#e2394a';
    let action = act;
    if (action === 'chop' && /whole|^\d+\s+(strawberries|blueberries|grapes|cherries)/.test(text) && !/chopped|sliced|diced/.test(text)) action = 'drop';
    const crushes = recipe && /crush|crumb|blitz|food processor/i.test(recipe.steps.join(' '));
    if (action === 'crush' && !crushes && !/crush|crumb|ground|blitz|fine/.test(text) && !/base|crust/.test(text)) action = 'drop';
    if (action === 'melt' && pic === 'block' && !/melt|soft/.test(text)) action = 'melt';
    const count = !unit && qty && qty >= 1 && Number.isFinite(qty) ? Math.min(8, Math.round(qty)) : null;
    return { pic, action, colour: col, label: label || '', count, name, qty, unit };
  }
  return { pic: 'unknown', action: 'drop', colour: pastel(line), label: '', count: null, name, qty, unit };
}

function pastel(s) {
  let h = 0;
  for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return `hsl(${h % 360} 70% 80%)`;
}

// ---------- drawing the things ----------

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function label(ctx, text, x, y, w, size = 9) {
  if (!text) return;
  ctx.fillStyle = '#2b2233';
  ctx.font = `800 ${size}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const words = text.split(' ');
  if (words.length > 1 && ctx.measureText(text).width > w) {
    ctx.fillText(words[0], x, y - size * 0.6, w);
    ctx.fillText(words.slice(1).join(' '), x, y + size * 0.6, w);
  } else ctx.fillText(text, x, y, w);
}

/** Draw a thing's picture centred on (0,0), about `s` pixels tall. */
export function drawThing(ctx, v, s) {
  const k = s / 60;
  ctx.save();
  ctx.scale(k, k);
  switch (v.pic) {
    case 'egg': {
      ctx.fillStyle = '#f3e3c9';
      ctx.strokeStyle = '#d9c3a0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 2, 18, 24, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffffff88';
      ctx.beginPath(); ctx.ellipse(-6, -8, 4, 7, -0.4, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'bag': {
      ctx.fillStyle = '#f5ead4';
      ctx.strokeStyle = '#c9b48a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-20, -24); ctx.lineTo(20, -24); ctx.lineTo(24, 28); ctx.lineTo(-24, 28); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#e8d8b6';
      ctx.fillRect(-20, -30, 40, 8);
      ctx.fillStyle = v.colour === 'rainbow' ? '#ff8fb8' : v.colour;
      rr(ctx, -18, -6, 36, 24, 4); ctx.fill();
      ctx.strokeStyle = '#0002'; ctx.stroke();
      label(ctx, v.label, 0, 6, 34, 8);
      break;
    }
    case 'carton': {
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#9fb8cc';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-16, -16); ctx.lineTo(0, -30); ctx.lineTo(16, -16); ctx.lineTo(16, 28); ctx.lineTo(-16, 28); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#5b9bd5';
      ctx.fillRect(-16, 0, 32, 14);
      ctx.fillStyle = '#fff';
      ctx.font = '800 7px system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(v.label, 0, 7, 30);
      break;
    }
    case 'bottle': case 'jug': {
      const glass = v.pic === 'jug';
      ctx.fillStyle = glass ? '#e6f4fb' : '#ffffff';
      ctx.strokeStyle = '#8aa6b8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      if (glass) { ctx.moveTo(-18, -26); ctx.lineTo(18, -26); ctx.lineTo(16, 28); ctx.lineTo(-16, 28); ctx.closePath(); }
      else { ctx.moveTo(-6, -32); ctx.lineTo(6, -32); ctx.lineTo(6, -18); ctx.quadraticCurveTo(16, -12, 16, 0);
        ctx.lineTo(16, 28); ctx.lineTo(-16, 28); ctx.lineTo(-16, 0); ctx.quadraticCurveTo(-16, -12, -6, -18); ctx.closePath(); }
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = v.colour;
      if (glass) { ctx.fillRect(-15, -4, 30, 30); }
      else { rr(ctx, -15, 2, 30, 24, 3); ctx.fill(); }
      if (!glass) {
        ctx.fillStyle = '#fffd';
        rr(ctx, -13, 6, 26, 14, 3); ctx.fill();
        label(ctx, v.label, 0, 13, 24, 6);
        ctx.fillStyle = '#e05252'; ctx.fillRect(-6, -36, 12, 6);
      } else label(ctx, v.label, 0, 12, 28, 7);
      break;
    }
    case 'jar': {
      ctx.fillStyle = '#eef5f8';
      ctx.strokeStyle = '#8aa6b8';
      ctx.lineWidth = 2;
      rr(ctx, -18, -18, 36, 44, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = v.colour;
      rr(ctx, -16, -8, 32, 32, 6); ctx.fill();
      ctx.fillStyle = '#e0a03a';
      rr(ctx, -20, -26, 40, 10, 3); ctx.fill();
      ctx.fillStyle = '#fffd';
      rr(ctx, -15, 0, 30, 14, 3); ctx.fill();
      label(ctx, v.label, 0, 7, 28, 6);
      break;
    }
    case 'block': {
      ctx.fillStyle = v.colour;
      ctx.strokeStyle = '#0002';
      ctx.lineWidth = 2;
      rr(ctx, -24, -14, 48, 28, 5); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffffff55';
      rr(ctx, -20, -11, 20, 6, 3); ctx.fill();
      label(ctx, v.label, 0, 4, 44, 7);
      break;
    }
    case 'sheet': {
      ctx.fillStyle = v.colour;
      ctx.strokeStyle = '#c9a060';
      ctx.lineWidth = 2;
      rr(ctx, -26, -18, 52, 36, 3); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#ffffff66';
      for (let i = -18; i < 26; i += 10) { ctx.beginPath(); ctx.moveTo(i, -16); ctx.lineTo(i + 6, 16); ctx.stroke(); }
      break;
    }
    case 'berry': {
      ctx.fillStyle = v.colour;
      for (const [x, y] of [[-8, 4], [8, 4], [0, -8], [0, 8], [-8, -6], [8, -6], [0, 0]]) {
        ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#ffffff44';
      ctx.beginPath(); ctx.arc(-3, -6, 3, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'unknown': {
      ctx.fillStyle = v.colour;
      ctx.strokeStyle = '#0001';
      ctx.lineWidth = 2;
      rr(ctx, -24, -24, 48, 48, 9); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#8a8a8a';
      ctx.font = '900 34px system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('?', 0, 2);
      break;
    }
    default: {
      ctx.font = `50px ${EMOJI_FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(v.pic, 0, 3);
    }
  }
  ctx.restore();
}

/** A small picture of an ingredient as an <img> (for My Recipes). */
const TILE_CACHE = new Map();
export function tileURL(line) {
  const v = lookup(line);
  const key = v.pic + v.colour + v.label;
  if (TILE_CACHE.has(key)) return TILE_CACHE.get(key);
  const c = document.createElement('canvas');
  c.width = c.height = 96;
  const ctx = c.getContext('2d');
  ctx.translate(48, 48);
  drawThing(ctx, v, 74);
  const url = c.toDataURL();
  TILE_CACHE.set(key, url);
  return url;
}

// ---------- the kitchen scene ----------

const ease = (t) => t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;

function hexRGB(c) {
  if (c.startsWith('hsl')) return [230, 220, 210];
  const h = c.replace('#', '');
  return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
}

export class Kitchen {
  constructor(canvas, recipe, photo) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.recipe = recipe;
    this.photo = photo;
    this.v = recipe.ing.map(line => lookup(line, recipe));
    this.inBowl = new Set();     // ingredients already in
    this.queue = [];
    this.actor = null;
    this.pieces = [];            // things lying in the bowl: {i, pic, x, y, s, r}
    this.beside = [];            // things on the bench: {i}
    this.particles = [];
    this.finale = 0;             // 0 = cooking; >0 = seconds into the finish
    this.t = 0;
    this.last = performance.now();
    this.resize();
    this._loop = (now) => this.loop(now);
    this.raf = requestAnimationFrame(this._loop);
    this._resize = () => this.resize();
    addEventListener('resize', this._resize);
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    removeEventListener('resize', this._resize);
  }

  resize() {
    const r = this.canvas.getBoundingClientRect();
    const dpr = Math.min(2, devicePixelRatio || 1);
    this.W = Math.max(280, r.width);
    this.H = Math.max(200, r.height);
    this.canvas.width = this.W * dpr;
    this.canvas.height = this.H * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.bx = this.W / 2;
    this.by = this.H * 0.62;
    this.bw = Math.min(this.W * 0.24, 125);
    this.boardX = Math.max(64, this.bx - this.bw - 80);   // the chopping board, left of the bowl
  }

  /** Put ingredients in without any animation (a recipe opened half-made). */
  restore(indices) {
    for (const i of indices) this.commit(i, true);
  }

  /** Tick (or untick) ingredient i. */
  set(i, on) {
    if (on) {
      if (this.inBowl.has(i) || this.queue.includes(i) || this.actor?.i === i) return;
      this.queue.push(i);
      this.finale = 0;
    } else {
      this.queue = this.queue.filter(q => q !== i);
      if (this.actor?.i === i) this.actor = null;
      this.inBowl.delete(i);
      this.pieces = this.pieces.filter(p => p.i !== i);
      this.beside = this.beside.filter(b => b.i !== i);
      this.finale = 0;
      this.poof();
    }
  }

  finish() { this.wantFinale = true; }

  get level() { return this.inBowl.size / Math.max(1, this.v.length); }

  get mixColour() {
    let r = 0, g = 0, b = 0, n = 0;
    for (const i of this.inBowl) {
      const v = this.v[i];
      if (v.action === 'place') continue;
      const w = ['pour', 'sprinkle', 'melt', 'scoop', 'crack', 'crush', 'squeeze'].includes(v.action) ? 1 : 0.35;
      const c = v.colour === 'rainbow' ? [255, 200, 220] : hexRGB(v.colour);
      r += c[0] * w; g += c[1] * w; b += c[2] * w; n += w;
    }
    if (!n) return null;
    return `rgb(${r / n | 0},${g / n | 0},${b / n | 0})`;
  }

  surfaceY() { return this.by + 8 - this.level * this.bw * 0.42; }

  commit(i, quiet) {
    this.inBowl.add(i);
    const v = this.v[i];
    if (v.action === 'place') {
      this.beside.push({ i });
      return;
    }
    if (['drop', 'chop'].includes(v.action) || v.pic === 'unknown') {
      const n = v.pic === 'unknown' ? 1 : Math.min(v.count || 3, 6);
      for (let k = 0; k < n; k++) this.addPiece(i, v.pic, v.pic === 'unknown' ? 24 : v.action === 'chop' ? 15 : 18);
    }
    if (!quiet) this.splash(v.colour);
  }

  addPiece(i, pic, s) {
    const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * 0.72;
    this.pieces.push({ i, pic, ox: Math.cos(a) * d, oy: Math.sin(a) * d, s, r: (Math.random() - 0.5) * 0.8 });
    if (this.pieces.length > 26) this.pieces.shift();
  }

  splash(colour) {
    const c = colour === 'rainbow' ? '#ff8fb8' : colour;
    for (let k = 0; k < 10; k++) {
      this.particles.push({ x: this.bx + (Math.random() - 0.5) * this.bw, y: this.surfaceY(), vx: (Math.random() - 0.5) * 120,
        vy: -80 - Math.random() * 120, life: 0.5, c, r: 2 + Math.random() * 3 });
    }
  }

  poof() {
    for (let k = 0; k < 14; k++) {
      this.particles.push({ x: this.bx + (Math.random() - 0.5) * this.bw, y: this.surfaceY() - 10,
        vx: (Math.random() - 0.5) * 90, vy: -40 - Math.random() * 60, life: 0.6, c: '#ffffffcc', r: 4 + Math.random() * 5 });
    }
  }

  loop(now) {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.t += dt;
    this.step(dt);
    this.draw();
    this.raf = requestAnimationFrame(this._loop);
  }

  step(dt) {
    const speed = 1 + this.queue.length * 0.6;
    if (!this.actor && this.queue.length) {
      const i = this.queue.shift();
      this.actor = { i, v: this.v[i], t: 0, dur: this.duration(this.v[i]) };
    }
    if (this.actor) {
      const a = this.actor;
      a.t += dt * speed;
      this.emit(a, dt * speed);
      if (a.t >= a.dur) {
        this.commit(a.i);
        this.actor = null;
      }
    } else if (this.wantFinale && this.inBowl.size === this.v.length) {
      this.wantFinale = false;
      this.finale = 0.0001;
    }
    if (this.finale) this.finale += dt;
    for (const p of this.particles) {
      p.vy += 500 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
    }
    this.particles = this.particles.filter(p => p.life > 0);
  }

  duration(v) {
    const n = v.count || 1;
    switch (v.action) {
      case 'crack': return 0.5 + Math.min(n, 6) * 0.65;
      case 'drop': return 1.2 + Math.min(n, 6) * 0.08;
      case 'chop': return 2.0;
      case 'pour': return 1.9;
      case 'sprinkle': return 1.8;
      default: return 1.6;
    }
  }

  // particles thrown off while an action plays
  emit(a, dt) {
    const { bx } = this;
    const sy = this.surfaceY();
    const v = a.v;
    const c = v.colour === 'rainbow' ? ['#ff4d6d', '#ffd23f', '#3ec1d3', '#7ad151', '#a06cd5'][Math.random() * 5 | 0] : v.colour;
    if (v.action === 'sprinkle' && a.t > 0.5 && a.t < a.dur - 0.3) {
      for (let k = 0; k < 3; k++) this.particles.push({ x: bx + 22 + Math.random() * 10, y: this.by - 120, vx: -30 + Math.random() * 20,
        vy: 30 + Math.random() * 40, life: (sy - (this.by - 120)) / 260, c, r: 1.5 + Math.random() * 1.8 });
    }
    if (v.action === 'squeeze' && a.t > 0.5 && a.t < a.dur - 0.2 && Math.random() < dt * 14) {
      this.particles.push({ x: bx + (Math.random() - 0.5) * 12, y: this.by - 95, vx: 0, vy: 40, life: (sy - this.by + 95) / 220,
        c, r: 3 });
    }
    if (v.action === 'grate' && a.t > 0.4 && a.t < a.dur - 0.2 && Math.random() < dt * 30) {
      this.particles.push({ x: bx + (Math.random() - 0.5) * 40, y: this.by - 80, vx: (Math.random() - 0.5) * 30, vy: 20,
        life: (sy - this.by + 80) / 240, c, r: 2.5 });
    }
  }

  // ---------- drawing ----------

  draw() {
    const { ctx, W, H } = this;
    ctx.clearRect(0, 0, W, H);
    // wall tiles and a wooden bench
    ctx.fillStyle = '#fdf3e6';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#f1e1cc';
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 34) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H * 0.72); ctx.stroke(); }
    for (let y = 0; y < H * 0.72; y += 34) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    const bench = H * 0.72;
    const g = ctx.createLinearGradient(0, bench, 0, H);
    g.addColorStop(0, '#d9a066'); g.addColorStop(1, '#b97a45');
    ctx.fillStyle = g;
    ctx.fillRect(0, bench, W, H - bench);
    ctx.fillStyle = '#e8b47c';
    ctx.fillRect(0, bench, W, 5);

    if (this.finale > 1.3) return this.drawDone();

    // things on the bench beside the bowl
    this.beside.forEach((b, k) => {
      const side = k % 2 ? 1 : -1;
      ctx.save();
      ctx.translate(this.bx + side * (this.bw + 55 + (k >> 1) * 40), bench + 4);
      drawThing(ctx, this.v[b.i], 46);
      ctx.restore();
    });

    this.drawBowl();
    if (this.actor) this.drawActor(this.actor);
    for (const p of this.particles) {
      ctx.globalAlpha = clamp(p.life * 3);
      ctx.fillStyle = p.c;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (this.finale) this.drawStir(this.finale / 1.3);
  }

  drawBowl() {
    const { ctx, bx, by, bw } = this;
    const rimH = bw * 0.28;
    // shadow
    ctx.fillStyle = '#0000001f';
    ctx.beginPath(); ctx.ellipse(bx, by + bw * 0.68, bw * 0.75, bw * 0.12, 0, 0, Math.PI * 2); ctx.fill();
    // inside back
    ctx.fillStyle = '#cfe6ef';
    ctx.beginPath(); ctx.ellipse(bx, by, bw, rimH, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#b5d6e3';
    ctx.beginPath(); ctx.ellipse(bx, by, bw, rimH, 0, 0, Math.PI); ctx.fill();
    // what's in it
    const mix = this.mixColour;
    if (mix || this.pieces.length) {
      const sy = this.surfaceY();
      const sw = bw * (0.86 - (by + 8 - sy) / bw * 0.05);
      ctx.save();
      ctx.beginPath(); ctx.ellipse(bx, by, bw * 0.98, rimH * 0.95, 0, 0, Math.PI * 2);
      ctx.rect(bx - bw, by, bw * 2, bw);
      ctx.clip();
      if (mix) {
        ctx.fillStyle = mix;
        ctx.beginPath(); ctx.ellipse(bx, sy, sw, rimH * 0.8, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff30';
        ctx.beginPath(); ctx.ellipse(bx - sw * 0.25, sy - rimH * 0.2, sw * 0.4, rimH * 0.25, 0, 0, Math.PI * 2); ctx.fill();
      }
      for (const p of this.pieces) {
        ctx.save();
        ctx.translate(bx + p.ox * sw * 0.85, sy + p.oy * rimH * 0.6);
        ctx.rotate(p.r);
        drawThing(ctx, { pic: p.pic, colour: this.v[p.i].colour, label: '' }, p.s);
        ctx.restore();
      }
      ctx.restore();
    }
    // the bowl's front
    const grad = ctx.createLinearGradient(bx - bw, 0, bx + bw, 0);
    grad.addColorStop(0, '#4f9fc4'); grad.addColorStop(0.35, '#7cc3e0'); grad.addColorStop(1, '#3f86aa');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(bx - bw, by);
    ctx.bezierCurveTo(bx - bw, by + bw * 0.75, bx - bw * 0.45, by + bw * 0.68, bx, by + bw * 0.68);
    ctx.bezierCurveTo(bx + bw * 0.45, by + bw * 0.68, bx + bw, by + bw * 0.75, bx + bw, by);
    ctx.ellipse(bx, by, bw, rimH, 0, 0, Math.PI, false);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff40';
    ctx.beginPath(); ctx.ellipse(bx - bw * 0.55, by + bw * 0.25, bw * 0.12, bw * 0.22, 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#2f6f8f';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(bx, by, bw, rimH, 0, 0, Math.PI * 2); ctx.stroke();
  }

  drawActor(a) {
    const { ctx, bx, by } = this;
    const v = a.v;
    const p = a.t / a.dur;
    const sy = this.surfaceY();
    const at = (x, y, rot, s, thing = v) => {
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0); drawThing(ctx, thing, s); ctx.restore();
    };
    switch (v.action) {
      case 'crack': {
        const n = Math.min(v.count || 1, 6);
        const per = (a.dur - 0.5) / n;
        const k = Math.min(n - 1, Math.floor(Math.max(0, a.t - 0.25) / per));
        const q = clamp((a.t - 0.25 - k * per) / per);
        const ex = bx, ey = by - 95;
        if (q < 0.35) {                              // the egg arrives and taps the rim
          const yy = lerp(by - 170, ey, ease(q / 0.35));
          at(ex, yy, Math.sin(q * 40) * 0.08, 72);
        } else {                                     // cracked: two halves part, the egg falls in
          const t = (q - 0.35) / 0.65;
          ctx.save();
          ctx.translate(ex, ey);
          for (const side of [-1, 1]) {
            ctx.save();
            ctx.translate(side * t * 36, -t * 8);
            ctx.rotate(side * t * 0.9);
            ctx.beginPath();
            ctx.rect(side < 0 ? -50 : 0, -50, 50, 100);
            ctx.clip();
            drawThing(ctx, v, 72);
            ctx.strokeStyle = '#b89a6a'; ctx.lineWidth = 2.5;
            ctx.beginPath(); ctx.moveTo(-22, 0); ctx.lineTo(-11, -6); ctx.lineTo(0, 4); ctx.lineTo(11, -6); ctx.lineTo(22, 0); ctx.stroke();
            ctx.restore();
          }
          ctx.restore();
          const fy = lerp(ey + 6, sy, Math.min(1, t * 1.6));
          if (t < 0.65) {
            ctx.fillStyle = '#fbfaf4dd';
            ctx.beginPath(); ctx.ellipse(ex, fy, 17, 11 + t * 10, 0, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = v.colour;
            ctx.beginPath(); ctx.arc(ex, fy + 3, 9, 0, Math.PI * 2); ctx.fill();
          }
        }
        // a counter so "4 eggs" reads as four
        if (n > 1) this.badge(`${k + 1} / ${n}`);
        break;
      }
      case 'pour': {
        const x0 = this.W + 40, x1 = bx + 58, y1 = by - 125;
        const inT = clamp(p / 0.2), outT = clamp((p - 0.82) / 0.18);
        const tilt = -1.9 * ease(clamp((p - 0.15) / 0.2)) * (1 - ease(outT));
        const x = lerp(x0, x1, ease(inT)) + outT * 160;
        if (p > 0.32 && p < 0.86) {
          ctx.strokeStyle = v.colour;
          ctx.lineWidth = 7 + 2 * Math.sin(this.t * 30);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(x - 32, y1 - 12);
          ctx.quadraticCurveTo(bx + 10, y1 - 10, bx + 8, sy);
          ctx.stroke();
          ctx.lineWidth = 1;
        }
        at(x, y1, tilt, 84);
        break;
      }
      case 'sprinkle': {
        const inT = clamp(p / 0.2), outT = clamp((p - 0.85) / 0.15);
        const x = lerp(this.W + 40, bx + 50, ease(inT)) + outT * 160;
        const shake = p > 0.3 && p < 0.85 ? Math.sin(this.t * 40) * 0.12 : 0;
        at(x, by - 135, -2.2 * ease(clamp((p - 0.15) / 0.2)) * (1 - outT) + shake, 80);
        break;
      }
      case 'melt': {
        const fall = clamp(p / 0.4);
        if (p < 0.5) at(bx, lerp(by - 170, sy - 8, ease(fall)), 0, 64);
        else {
          const m = clamp((p - 0.5) / 0.5);
          ctx.save();
          ctx.translate(bx, sy - 6 + m * 6);
          ctx.scale(1 + m * 0.8, 1 - m * 0.85);
          drawThing(ctx, v, 64);
          ctx.restore();
          ctx.fillStyle = v.colour;
          ctx.globalAlpha = m;
          ctx.beginPath(); ctx.ellipse(bx, sy, 20 + m * 40, 6 + m * 10, 0, 0, Math.PI * 2); ctx.fill();
          ctx.globalAlpha = 1;
          if (m > 0.2 && m < 0.9) this.badge('melting…');
        }
        break;
      }
      case 'scoop': {
        const inT = clamp(p / 0.35);
        const x = lerp(this.W + 30, bx + 30, ease(inT));
        const y = lerp(by - 160, by - 70, ease(inT));
        const tip = ease(clamp((p - 0.45) / 0.25));
        // the tub waits at the side, the spoon carries a dollop
        at(bx + this.bw + 52, this.H * 0.72 - 26, 0, 50);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(-0.5 - tip * 1.2);
        ctx.fillStyle = '#c0c6cc';
        ctx.fillRect(0, -3, 60, 6);
        ctx.beginPath(); ctx.ellipse(-8, 0, 16, 10, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        if (p < 0.6) {
          ctx.fillStyle = v.colour;
          ctx.beginPath(); ctx.ellipse(x - 8 + tip * 4, y - 8, 13, 9, 0, 0, Math.PI * 2); ctx.fill();
        } else {
          const f = clamp((p - 0.6) / 0.3);
          ctx.fillStyle = v.colour;
          ctx.beginPath(); ctx.ellipse(x - 10, lerp(y, sy, f), 12, 9, 0, 0, Math.PI * 2); ctx.fill();
        }
        break;
      }
      case 'squeeze': {
        const s = p > 0.25 && p < 0.85 ? Math.abs(Math.sin(this.t * 9)) : 0;
        ctx.save();
        ctx.translate(bx, by - 110);
        ctx.scale(1 + s * 0.25, 1 - s * 0.22);
        drawThing(ctx, v, 72);
        ctx.restore();
        break;
      }
      case 'grate': {
        const gx = bx + 10, gy = by - 95;
        ctx.fillStyle = '#cfd6dc';
        ctx.strokeStyle = '#8a959e';
        ctx.lineWidth = 2;
        rr(ctx, gx - 16, gy - 50, 32, 80, 6); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#8a959e';
        for (let yy = gy - 40; yy < gy + 22; yy += 9) for (let xx = gx - 10; xx <= gx + 10; xx += 7) ctx.fillRect(xx, yy, 4, 2);
        at(gx + 34, gy - 20 + Math.sin(this.t * 14) * 18 * (p > 0.2 && p < 0.85 ? 1 : 0), 0, 44);
        break;
      }
      case 'crush': {
        const bench = this.H * 0.72;
        const cx = this.boardX;
        if (p < 0.6) {
          for (let k = 0; k < 3; k++) at(cx - 22 + k * 22, bench - 12, 0, 26);
          const roll = clamp((p - 0.1) / 0.5);
          ctx.fillStyle = '#c98f55';
          rr(ctx, cx - 50 + Math.sin(roll * Math.PI * 3) * 20, bench - 38, 100, 18, 9); ctx.fill();
          ctx.fillStyle = '#a8703c';
          ctx.fillRect(cx - 66 + Math.sin(roll * Math.PI * 3) * 20, bench - 33, 16, 8);
          ctx.fillRect(cx + 50 + Math.sin(roll * Math.PI * 3) * 20, bench - 33, 16, 8);
          if (p > 0.3) this.badge('crushing!');
        } else {
          const f = clamp((p - 0.6) / 0.4);
          ctx.fillStyle = v.colour;
          for (let k = 0; k < 14; k++) {
            const x = lerp(cx - 20 + (k % 7) * 7, bx + (k % 5 - 2) * 12, f);
            const y = lerp(bench - 10, sy, f) - Math.sin(f * Math.PI) * 60;
            ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill();
          }
        }
        break;
      }
      case 'chop': {
        const bench = this.H * 0.72;
        const cx = this.boardX;
        // the chopping board
        ctx.fillStyle = '#f0c890';
        rr(ctx, cx - 55, bench - 10, 110, 14, 5); ctx.fill();
        if (p < 0.65) {
          const chops = Math.min(3, Math.floor(p / 0.65 * 4));
          const spread = chops * 5;
          ctx.save();
          ctx.beginPath(); ctx.rect(cx - 60, bench - 70, 60, 70); ctx.clip();
          at(cx - spread, bench - 34, 0, 56);
          ctx.restore();
          ctx.save();
          ctx.beginPath(); ctx.rect(cx, bench - 70, 60, 70); ctx.clip();
          at(cx + spread, bench - 34, 0, 56);
          ctx.restore();
          const kp = (p / 0.65 * 4) % 1;
          const ky = bench - 70 + Math.sin(kp * Math.PI) * 38;
          ctx.save();
          ctx.translate(cx + 4, ky);
          ctx.fillStyle = '#d7dde2';
          ctx.strokeStyle = '#7d8a94';
          ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.moveTo(-4, -40); ctx.lineTo(8, -40); ctx.lineTo(8, 6); ctx.lineTo(-4, 0); ctx.closePath();
          ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#5a3a2a';
          rr(ctx, -4, -70, 12, 32, 4); ctx.fill();
          ctx.restore();
          this.badge('chop chop!');
        } else {
          const f = clamp((p - 0.65) / 0.35);
          for (let k = 0; k < 4; k++) {
            const x = lerp(cx - 18 + k * 12, bx - 30 + k * 20, f);
            const y = lerp(bench - 30, sy, f) - Math.sin(f * Math.PI) * 70;
            at(x, y, f * 4 + k, 28);
          }
        }
        break;
      }
      case 'place': {
        const f = ease(clamp(p / 0.7));
        const k = this.beside.length;
        const side = k % 2 ? 1 : -1;
        at(lerp(side > 0 ? this.W + 40 : -40, bx + side * (this.bw + 55 + (k >> 1) * 40), f),
           this.H * 0.72 + 4 - Math.sin(f * Math.PI) * 30, 0, 46);
        break;
      }
      default: {   // drop
        const n = v.pic === 'unknown' ? 1 : Math.min(v.count || 3, 6);
        for (let k = 0; k < n; k++) {
          const start = k * 0.08;
          const f = clamp((p - start) / 0.55);
          const x = bx + (k - (n - 1) / 2) * 30;
          const bounce = f >= 1 ? Math.abs(Math.sin(clamp((p - start - 0.55) * 8) * Math.PI)) * 8 * (1 - clamp(p)) : 0;
          at(x, lerp(-40, sy - 10, f * f) - bounce, f * 2 + k, v.pic === 'unknown' ? 52 : 42);
        }
        if (v.count > 1) this.badge(`× ${v.count}`);
      }
    }
  }

  badge(text) {
    const { ctx } = this;
    ctx.font = '800 15px system-ui, sans-serif';
    const w = ctx.measureText(text).width + 20;
    ctx.fillStyle = '#ffffffdd';
    rr(ctx, 12, 12, w, 28, 14); ctx.fill();
    ctx.fillStyle = '#2b2233';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(text, 22, 27);
  }

  drawStir(p) {
    const { ctx, bx } = this;
    const sy = this.surfaceY();
    ctx.strokeStyle = '#ffffffaa';
    ctx.lineWidth = 3;
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      ctx.ellipse(bx, sy, 20 + k * 22, 6 + k * 6, 0, this.t * 6 + k, this.t * 6 + k + 2.4);
      ctx.stroke();
    }
    // a whisk going round
    const a = this.t * 10;
    ctx.save();
    ctx.translate(bx + Math.cos(a) * 30, sy - 50 + Math.sin(a) * 8);
    ctx.strokeStyle = '#9aa6af';
    ctx.lineWidth = 2;
    for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.ellipse(0, 22, 5 + Math.abs(k) * 3, 26, 0, 0, Math.PI * 2); ctx.stroke(); }
    ctx.fillStyle = '#5a3a2a';
    rr(ctx, -5, -40, 10, 40, 4); ctx.fill();
    ctx.restore();
    this.badge('Mixing it all up…');
  }

  drawDone() {
    const { ctx, W, H } = this;
    const p = clamp((this.finale - 1.3) / 0.6);
    const s = ease(p);
    if (this.photo && this.photo.complete && this.photo.naturalWidth) {
      const ph = H * 0.86 * (0.6 + 0.4 * s), pw = ph * 4 / 3;
      ctx.save();
      ctx.globalAlpha = s;
      rr(ctx, (W - pw) / 2, (H - ph) / 2, pw, ph, 18);
      ctx.clip();
      ctx.drawImage(this.photo, (W - pw) / 2, (H - ph) / 2, pw, ph);
      ctx.restore();
    } else {
      ctx.save();
      ctx.translate(W / 2, H / 2);
      drawThing(ctx, { pic: 'unknown', colour: '#f6d7b0' }, 120 * s);
      ctx.restore();
    }
    // sparkles
    for (let k = 0; k < 12; k++) {
      const a = k / 12 * Math.PI * 2 + this.t;
      const r = 120 + Math.sin(this.t * 3 + k) * 20;
      ctx.font = `${16 + (k % 3) * 6}px ${EMOJI_FONT}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.globalAlpha = s;
      ctx.fillText('✨', W / 2 + Math.cos(a) * r * 1.4, H / 2 + Math.sin(a) * r * 0.7);
    }
    ctx.globalAlpha = 1;
    ctx.font = `900 ${Math.round(30 * s)}px Chewy, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#fff';
    ctx.fillStyle = '#e0457b';
    ctx.strokeText('Ta-da!', W / 2, 34);
    ctx.fillText('Ta-da!', W / 2, 34);
  }
}
