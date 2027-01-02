// ---------- What a milbil can have ----------
//
// The colours are the ones the other milbil games draw with. Every kind of
// eye, mouth, hat and thing to hold here has a shape in model.js.

export const INK = '#2b2233';
export const WHITE = '#ffffff';
export const CHEEK = '#ff9db8';

export const COLOURS = [
  ['#8b7bff', 'Milbil purple'], ['#5a4fcf', 'Wizard purple'], ['#3f7fe0', 'Blue'], ['#38b6ff', 'Sky'],
  ['#14b8a6', 'Teal'], ['#4cbb4a', 'Green'], ['#a6d84a', 'Lime'], ['#ffc93c', 'Yellow'],
  ['#ff9a3c', 'Orange'], ['#e05252', 'Red'], ['#ff6fae', 'Pink'], ['#ffc2dc', 'Pale pink'],
  ['#8a5a3c', 'Brown'], ['#ffffff', 'White'], ['#b9b2cc', 'Silver'], ['#2b2233', 'Black'],
];

// The parts you can colour, and what each falls back to.
export const PAINTS = [
  { id: 'line', name: 'Outline' },
  { id: 'fill', name: 'Face' },
  { id: 'tummy', name: 'Tummy' },
  { id: 'limbs', name: 'Arms and legs' },
  { id: 'hatc', name: 'Hat' },
];

export const PARTS = [
  { id: 'eyes', name: 'Eyes', kinds: [
    ['dots', 'Dots'], ['big', 'Big'], ['happy', 'Happy'], ['sleepy', 'Sleepy'], ['wink', 'Wink'],
    ['sparkle', 'Sparkle'], ['cross', 'Grumpy'], ['hearts', 'Hearts'], ['one', 'Just one'] ] },
  { id: 'mouth', name: 'Mouth', kinds: [
    ['smile', 'Smile'], ['open', 'Open'], ['teeth', 'Two teeth'], ['vee', 'Pointy'], ['tongue', 'Tongue out'], ['oh', 'Ooh'] ] },
  { id: 'hat', name: 'On top', kinds: [
    ['none', 'Nothing'], ['sprout', 'Sprout'], ['cap', 'Cap'], ['beanie', 'Beanie'], ['straw', 'Straw hat'],
    ['crown', 'Crown'], ['flowers', 'Flowers'], ['party', 'Party hat'], ['wizard', 'Wizard hat'], ['chef', 'Chef hat'],
    ['cat', 'Cat ears'], ['bunny', 'Bunny ears'], ['unicorn', 'Unicorn horn'], ['space', 'Space feelers'] ] },
  { id: 'badge', name: 'On the tummy', kinds: [
    ['none', 'Nothing'], ['star', 'Star'], ['heart', 'Heart'], ['planet', 'Planet'], ['apron', 'Apron'] ] },
  { id: 'extra', name: 'Extras', kinds: [
    ['none', 'Nothing'], ['glasses', 'Glasses'], ['freckles', 'Freckles'], ['bow', 'Bow'], ['scarf', 'Scarf'], ['cape', 'Cape'] ] },
  { id: 'hold', name: 'Holding', kinds: [
    ['none', 'Nothing'], ['icecream', 'Ice cream'], ['lunchbox', 'Lunchbox'], ['balloon', 'Balloon'], ['wand', 'Star wand'] ] },
  { id: 'legs', name: 'Legs', kinds: [ ['legs', 'Legs'], ['ghost', 'Ghost'] ] },
];

// mm for each of the units the milbils are drawn in. A plain one is 74 units tall.
export const SIZES = [ ['s', 'Small', 0.7], ['m', 'Medium', 1], ['l', 'Large', 1.4] ];

export const PLAIN = {
  line: '#8b7bff', fill: WHITE, tummy: WHITE, limbs: '#8b7bff', hatc: '',
  eyes: 'dots', mouth: 'smile', hat: 'none', badge: 'none', extra: 'none', hold: 'none', legs: 'legs',
};

// Everybody's `limbs` match their outline unless it says otherwise. Greta's own
// five come first, as close to her drawings as this box of parts can get.
const who = (id, name, look, more) => ({ id, name, ...more, look: { ...PLAIN, limbs: look.line, ...look } });
export const CAST = [
  who('chomp', 'Chomp', { line: '#3f7fe0', limbs: '#4cbb4a', eyes: 'big', mouth: 'teeth' }, { art: 'art/chomp.png' }),
  who('hattie', 'Hattie', { line: '#5a4fcf', limbs: '#4cbb4a', eyes: 'sleepy', mouth: 'vee', hat: 'cap', hatc: '#4cbb4a' }, { art: 'art/hattie.png' }),
  who('petal', 'Petal', { line: '#e05252', limbs: '#8b7bff', eyes: 'sleepy', mouth: 'vee', hat: 'flowers', hatc: '#8b7bff' }, { art: 'art/petal.png' }),
  who('scoop', 'Scoop', { line: '#4cbb4a', limbs: '#e05252', eyes: 'big', mouth: 'vee', hold: 'icecream' }, { art: 'art/scoop.png' }),
  who('sunny', 'Sunny', { line: '#ffc93c', limbs: '#ff9a3c', eyes: 'big', mouth: 'vee', tummy: '#38b6ff' }, { art: 'art/sunny.png' }),
  who('common', 'Common', { line: '#8b7bff' }),
  who('sprouty', 'Sprouty', { line: '#4cbb4a', hat: 'sprout' }),
  who('giggle', 'Giggle', { line: '#ff6fae', eyes: 'happy', mouth: 'open' }),
  who('brainy', 'Brainy', { line: '#14b8a6', extra: 'glasses' }),
  who('cosy', 'Cosy', { line: '#3f7fe0', hat: 'beanie', extra: 'scarf' }),
  who('wizzle', 'Wizzle', { line: '#8b7bff', hat: 'wizard', hold: 'wand' }),
  who('royal', 'Royal', { line: '#ffc93c', hat: 'crown', extra: 'cape' }),
  who('chef', 'Chef Bil', { line: '#ff6fae', hat: 'chef', badge: 'apron' }),
  who('floaty', 'Floaty', { line: '#e05252', hold: 'balloon' }),
  who('cosmo', 'Cosmo', { line: '#5a4fcf', fill: '#a6d84a', hat: 'space', eyes: 'one', badge: 'planet' }),
  who('whiskers', 'Whiskers', { line: '#ff9a3c', hat: 'cat', eyes: 'sparkle', badge: 'heart' }),
  who('boo', 'Boo', { line: '#38b6ff', eyes: 'big', mouth: 'oh', legs: 'ghost' }),
];
