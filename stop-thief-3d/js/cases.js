// ---------- The case files ----------
// Everything you might want to tune: who you chase, how fast, how far, and their tricks.

export const CASES = [
  { id:'stan',  place:'market',  crook:'stan',  name:'Sticky Stan', crime:'Pinched 100 doughnuts from the bakery', shout:'My doughnuts!', trick:'banana', trickName:'Drops banana skins',
    speed:13.0, length:1150, grabs:2, every:7.5, halls:[7,19,29], hard:0.10, stars:{ smash:14, bumps:3 } },
  { id:'crook', place:'harbour', crook:'crook', name:'Captain Crook', crime:'Ran off with the harbour’s golden treasure', shout:'Me treasure!', trick:'rollbarrel', trickName:'Rolls barrels at you',
    speed:13.8, length:1350, grabs:2, every:6.5, halls:[8,20,32], hard:0.30, stars:{ smash:16, bumps:3 } },
  { id:'frost', place:'snow',    crook:'frost', name:'Frosty Fingers', crime:'Swiped every present in the village', shout:'The presents!', trick:'snowball', trickName:'Bowls giant snowballs',
    speed:14.4, length:1450, grabs:2, every:6.0, halls:[7,21,34], hard:0.45, stars:{ smash:18, bumps:3 } },
  { id:'light', place:'neon',    crook:'light', name:'Lady Lightfinger', crime:'Slipped away with the Big Blue Diamond', shout:'The diamond!', trick:'bomb', trickName:'Drops smoke bombs',
    speed:15.2, length:1550, grabs:3, every:5.5, halls:[9,22,35], hard:0.62, stars:{ smash:25, bumps:3 } },
  { id:'prank', place:'fair',    crook:'prank', name:'Professor Prank', crime:'Nicked every prize at the funfair', shout:'All the prizes!', trick:'jackbox', trickName:'Leaves jack-in-the-boxes',
    speed:16.0, length:1700, grabs:3, every:5.0, halls:[8,20,32,43], hard:0.80, stars:{ smash:26, bumps:3 } },
];

export const LEVELS = {
  easy:   { name:'Easy',   speed:0.84, close:0.9, spacing:1.18, slow:0.65, every:1.35 },
  normal: { name:'Normal', speed:1.00, close:0.7, spacing:1.00, slow:1.00, every:1.00 },
  hard:   { name:'Hard',   speed:1.13, close:0.55, spacing:0.92, slow:1.15, every:0.80 },
};

export const RANKS = [
  { stars:0,  name:'Cadet' }, { stars:3,  name:'Constable', gear:'shades', gift:'Cool sunglasses' }, { stars:6,  name:'Sergeant', gear:'tash', gift:'A magnificent moustache' },
  { stars:9,  name:'Inspector', gear:'braid', gift:'Gold braid for your cap' }, { stars:12, name:'Superintendent', gear:'cape', gift:'A hero’s cape' }, { stars:15, name:'Chief of Police', gear:'gold', gift:'The golden uniform' },
];
export const rankFor = stars => [...RANKS].reverse().find(r => stars >= r.stars);

export const PHYS = { jump:8.9, gravity:25, slideTime:0.68, half:4.25, side:10.5, grabRange:6.8, grabWidth:2.7, startGap:32, dashTime:2.8, dashSpeed:4.2, coffeeTime:3.0, coffeeSpeed:3.0 };

// The plane, the drone and the crooks' boats (see rides.js).
export const RIDES = {
  flyTime:6.0, flySpeed:3.8, cruise:2.85, low:1.65, rollTime:0.62,   // plane: seconds, extra speed, how high, how low near buildings
  netTime:2.4, netSlow:0.5,                                          // drone's net: seconds, how slow the crook goes
  boatTime:5.4, boatSpeed:1.28, waterX:-7.95,                        // boats: seconds, how fast, and the lane in the harbour water
  picks:['plane','drone','coffee','bone','plane','shield','drone'],  // the order things turn up along the road
  // when the plane and drone are there all the time (see air.js):
  always:{ speed:-0.75, patrol:0, cruise:2.1, swoop:0.45, drone:5.5,   // extra speed in the plane (and on night patrol), how high it flies and swoops, how high the drone hovers
    gap:25, picks:['coffee','bone','shield','bone','coffee'],        // metres between things in the sky, and what floats up there
    every:0.36, fall:13, spread:2.1,                                 // handcuffs: seconds between drops, how fast they fall, how badly aimed
    time:1.3, slow:0.74, rest:3.2 },                                 // how long they hold, how slow the crook goes, seconds before they work again
};
