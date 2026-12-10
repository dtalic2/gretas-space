// ---------- MilMATHS: the Year 6 course ----------
//
// The whole game is **Year 6** of the Australian Curriculum (v9.0). The four
// stages are its six strands, grouped so each one is a term's worth of work:
//
//   1  Number          integers, primes and squares, place value, powers of 10
//   2  Number          fractions, decimals, percentages and money
//   3  Measurement     units, area, volume, angles, the Cartesian plane
//      and Space
//   4  Algebra,        patterns, unknowns, data displays and chance
//      Statistics
//      and Probability
//
// Each stage is thirty rows — twenty lessons with a comic in front of every
// other one — and a test at the end. Lessons are five or six questions, since
// a lesson is failed by getting three wrong.
//
//
// `year` is the year level the questions are actually written to. `shownYear`
// is the label the game prints on screen. They differ on purpose: the owner of
// this game wants the work pitched at Year 6 but presented to the player as
// Year 4. Keep `year` honest — it is the only record of what the questions
// really are.
// `strand` names the Year 6 strand and topic a lesson comes from. It does not
// print the AC content-description code: the official codes could not be
// checked against ACARA from here and the secondary sources disagree on the
// numbering, so naming the strand and the topic is the honest version.
//
// A question is one of two shapes:
//
//   { q:'7 × 8', a:56 }                      type the number in
//   { q:'Which is bigger?', pick:[…], a:0 }  tap one of the answers
//
// and may carry extras:
//
//   unit:'cm'   shown after the answer box, and in the marking
//   money:true  answers are dollars: 4.7 and 4.70 are both right
//   hint:'…'    what the Hint feature says (buy it in the shop)
//   why:'…'     the sentence shown after you answer, right or wrong
//   big:true    a short sum, so show it large

export const STAGES = [

// ══════════════════════════════════════════════════════════ STAGE 1 ══════
{
  id: 1,
  name: 'Integers, Primes and Place Value',
  short: 'Number',
  year: 'Year 6 · Number',
  shownYear: 'Year 4 · Number',
  icon: '🔢',
  colour: '#3fae4a',
  tint: '#e3f6e4',
  blurb: 'Numbers below zero, the numbers that will not split, and what the dot really does.',

  lessons: [
    { n:1, name:'Below Zero', strand:'Number · integers', teach:'Numbers carry on underneath nought.', qs:[
      { q:'What number is 3 below 0?', a:-3, why:'Counting down past zero: −1, −2, −3.' },
      { q:'Which is colder?', pick:['−5°C','−12°C'], a:1, why:'The further below zero, the colder.' },
      { q:'Which is bigger, −1 or −9?', pick:['−1','−9'], a:0, why:'−1 is only just below zero, so it is the bigger of the two.' },
      { q:'A lift goes to level −2. How many floors below the ground is that?', a:2, why:'The minus says how far below zero you are: 2 floors down.' },
      { q:'What number is 4 less than 1?', a:-3, why:'1 − 4 = −3. You go past zero by 3.' },
    ]},
    { n:2, name:'Integers on a Number Line', strand:'Number · integers', teach:'Putting positives and negatives in order.', qs:[
      { q:'Smallest first — which comes FIRST?', pick:['−2','−7','3'], a:1, why:'−7 is furthest below zero, so it is the smallest.' },
      { q:'How far apart are −4 and 2 on a number line?', a:6, hint:'Count up to zero first.', why:'−4 to 0 is 4 steps, 0 to 2 is 2 more: 6 altogether.' },
      { q:'Which is biggest?', pick:['−10','−1','0'], a:2, why:'Zero beats everything below it.' },
      { q:'How far apart are −6 and −1?', a:5, why:'From −6 up to −1 is five steps.' },
      { q:'What is halfway between −4 and 4?', a:0, why:'They are the same distance either side of nought.' },
    ]},
    { n:3, name:'Adding and Subtracting Integers', strand:'Number · integers', teach:'Walking forwards and backwards through zero.', qs:[
      { q:'−5 + 8', a:3, big:true, hint:'Start at −5 and walk 8 steps forwards.', why:'−5 + 5 = 0, then 3 more: 3.' },
      { q:'4 − 9', a:-5, big:true, why:'4 − 4 = 0, then 5 more backwards: −5.' },
      { q:'−3 − 4', a:-7, big:true, why:'Already below zero, going 4 further down: −7.' },
      { q:'−10 + 10', a:0, big:true, why:'Ten steps forwards from −10 lands exactly on zero.' },
      { q:'−6 + 2', a:-4, big:true, why:'Two steps up from −6 is −4.' },
      { q:'−7 + 12', a:5, big:true, why:'Seven steps up reaches 0, then 5 more: 5.' },
    ]},
    { n:4, name:'Integers in Real Life', strand:'Number · integers in financial contexts', teach:'Where negative numbers actually turn up.', qs:[
      { q:'It is −3°C and it rises 5°. What is it now?', a:2, unit:'°C', why:'−3 + 5: up 3 gets you to 0, then 2 more.' },
      { q:'An account has $40 and $55 is taken out. What is the balance?', a:-15, money:true, hint:'You can take out more than is there — it goes negative.', why:'40 − 55 = −15, so the account is $15 overdrawn.' },
      { q:'A diver is 12 m below sea level, shown as −12. They rise 7 m. Where are they now?', a:-5, why:'−12 + 7 = −5, so still 5 m below the surface.' },
      { q:'The temperature falls from 4°C to −6°C. How many degrees did it fall?', a:10, unit:'°C', why:'4 down to 0 is 4, then 6 more below: 10 degrees.' },
      { q:'An account is −$20 and $30 goes in. What is the balance?', a:10, money:true, why:'−20 + 30 = 10, so it is $10 in credit.' },
    ]},
    { n:5, name:'Factors', strand:'Number · factors and multiples', teach:'The numbers that divide in exactly.', qs:[
      { q:'Which of these is a factor of 20?', pick:['3','6','5'], a:2, why:'5 divides into 20 exactly, 4 times.' },
      { q:'How many factors does 24 have?', a:8, hint:'They come in pairs: 1 and 24, 2 and 12…', why:'1, 2, 3, 4, 6, 8, 12 and 24 — eight of them.' },
      { q:'What is the biggest factor of 18 that is smaller than 18?', a:9, why:'18 = 2 × 9, so 9 is the biggest factor below 18 itself.' },
      { q:'Is 7 a factor of 56?', pick:['Yes','No'], a:0, why:'Yes — 7 × 8 = 56.' },
      { q:'What is the highest common factor of 12 and 18?', a:6, hint:'List the factors of each and find the biggest they share.', why:'12 has 1,2,3,4,6,12 and 18 has 1,2,3,6,9,18. The biggest shared one is 6.' },
    ]},
    { n:6, name:'Multiples', strand:'Number · factors and multiples', teach:'Everything inside a number’s times table.', qs:[
      { q:'Is 24 a multiple of 6?', pick:['Yes','No'], a:0, why:'Yes — 6 × 4 = 24.' },
      { q:'Which is a multiple of 7?', pick:['27','42','52'], a:1, why:'6 × 7 = 42.' },
      { q:'What is the lowest common multiple of 4 and 6?', a:12, hint:'Count through both tables until they meet.', why:'4, 8, **12** … and 6, **12** … They first meet at 12.' },
      { q:'What is the lowest common multiple of 3 and 5?', a:15, why:'3, 6, 9, 12, **15** … and 5, 10, **15** …' },
      { q:'Which is a multiple of BOTH 2 and 9?', pick:['27','36','45'], a:1, why:'36 is even and 4 × 9 = 36.' },
    ]},
    { n:7, name:'Prime Numbers', strand:'Number · prime and composite numbers', teach:'The numbers with exactly two factors.', qs:[
      { q:'How many factors does a prime number have?', a:2, hint:'Just itself and one.', why:'Exactly two: 1 and the number itself.' },
      { q:'Is 13 prime?', pick:['Yes','No'], a:0, why:'Nothing divides into 13 except 1 and 13.' },
      { q:'Which of these is prime?', pick:['21','29','33'], a:1, why:'21 = 3 × 7 and 33 = 3 × 11. Nothing divides 29.' },
      { q:'What is the only even prime number?', a:2, hint:'Every other even number divides by 2.', why:'2 is prime. Every other even number has 2 as a factor, so it is composite.' },
      { q:'What is the smallest prime number?', a:2, why:'1 has only one factor, so it is not prime. 2 is the first.' },
    ]},
    { n:8, name:'Composite Numbers', strand:'Number · prime and composite numbers', teach:'The numbers that split more than one way.', qs:[
      { q:'Is 15 prime or composite?', pick:['Prime','Composite'], a:1, why:'15 = 3 × 5, so it has more than two factors.' },
      { q:'Which of these is composite?', pick:['17','19','21'], a:2, why:'21 = 3 × 7. The other two are prime.' },
      { q:'Is 1 prime or composite?', pick:['Prime','Composite','Neither'], a:2, why:'1 has only one factor, so it is neither — a rule worth remembering.' },
      { q:'Write 12 as a product of two factors, neither of which is 1 or 12. What is the smaller one?', a:2, why:'12 = 2 × 6 or 3 × 4. The smallest such factor is 2.' },
      { q:'How many composite numbers are there between 1 and 10?', a:5, hint:'4, 6, 8, 9 and one more.', why:'4, 6, 8, 9 and 10 — five of them.' },
    ]},
    { n:9, name:'Prime or Composite?', strand:'Number · prime and composite numbers', teach:'Telling them apart quickly.', qs:[
      { q:'Is 49 prime or composite?', pick:['Prime','Composite'], a:1, why:'49 = 7 × 7, so it is composite.' },
      { q:'Is 31 prime or composite?', pick:['Prime','Composite'], a:0, why:'Nothing divides 31 but 1 and itself.' },
      { q:'How many prime numbers are there below 10?', a:4, why:'2, 3, 5 and 7.' },
      { q:'Is 51 prime or composite?', pick:['Prime','Composite'], a:1, hint:'Its digits add to 6.', why:'51 = 3 × 17. If the digits add to a multiple of 3, so does the number.' },
      { q:'Which is the only prime number that is even?', pick:['2','4','9'], a:0, why:'2 — every other even number divides by 2.' },
    ]},
    { n:10, name:'Square Numbers', strand:'Number · square numbers', teach:'A number multiplied by itself.', qs:[
      { q:'5²', a:25, big:true, hint:'5 × 5.', why:'5 × 5 = 25.' },
      { q:'9²', a:81, big:true, why:'9 × 9 = 81.' },
      { q:'12²', a:144, big:true, why:'12 × 12 = 144.' },
      { q:'The square root of 64', a:8, big:true, why:'8 × 8 = 64.' },
      { q:'Which of these is a square number?', pick:['30','36','40'], a:1, why:'36 = 6 × 6.' },
      { q:'How many square numbers are there from 1 to 20?', a:4, why:'1, 4, 9 and 16.' },
    ]},
    { n:11, name:'Triangular Numbers', strand:'Number · triangular numbers', teach:'The numbers that stack into a triangle.', qs:[
      { q:'The triangular numbers start 1, 3, 6, 10. What comes next?', a:15, hint:'You add one more each time: +2, +3, +4…', why:'10 + 5 = 15.' },
      { q:'1, 3, 6, 10, 15, ?', a:21, why:'15 + 6 = 21.' },
      { q:'What is the 4th triangular number?', a:10, why:'1 + 2 + 3 + 4 = 10.' },
      { q:'Is 28 a triangular number?', pick:['Yes','No'], a:0, why:'Yes — 1+2+3+4+5+6+7 = 28.' },
      { q:'What do you add to the 6th triangular number to get the 7th?', a:7, why:'Each step adds the next counting number, so you add 7.' },
    ]},
    { n:12, name:'Using Factors to Simplify', strand:'Number · using properties to simplify calculations', teach:'Breaking a number up to make a sum easier.', qs:[
      { q:'Work out 4 × 25 × 3 by doing 4 × 25 first.', a:300, hint:'4 × 25 = 100, which is a nice number to times by.', why:'4 × 25 = 100, then 100 × 3 = 300.' },
      { q:'Work out 16 × 5 by halving and doubling: 8 × 10.', a:80, why:'16 × 5 = 8 × 10 = 80. Halve one side, double the other.' },
      { q:'Work out 99 × 7 by doing 100 × 7 and taking one 7 off.', a:693, why:'700 − 7 = 693.' },
      { q:'Work out 18 × 50 by doing 9 × 100.', a:900, why:'Halving 18 and doubling 50 gives 9 × 100 = 900.' },
      { q:'Work out 2 × 17 × 5 by doing 2 × 5 first.', a:170, why:'2 × 5 = 10, then 10 × 17 = 170.' },
    ]},
    { n:13, name:'Decimal Place Value', strand:'Number · place value', teach:'Tenths, hundredths and thousandths.', qs:[
      { q:'In 3.47, what is the 7 worth?', pick:['7 tenths','7 hundredths','7 ones'], a:1, why:'The second column after the dot is hundredths.' },
      { q:'In 2.508, what is the 8 worth?', pick:['8 tenths','8 hundredths','8 thousandths'], a:2, why:'The third column after the dot is thousandths.' },
      { q:'Write 3/100 as a decimal', a:0.03, hint:'The tenths column needs a 0 to hold it open.', why:'Three hundredths is 0.03.' },
      { q:'Write 7/1000 as a decimal', a:0.007, why:'Seven thousandths: 0.007.' },
      { q:'Which is biggest?', pick:['0.4','0.39','0.045'], a:0, hint:'Line up the dots.', why:'0.400 beats 0.390 and 0.045 — four tenths wins.' },
    ]},
    { n:14, name:'Multiplying Decimals by 10, 100 and 1000', strand:'Number · powers of 10', teach:'Digits sliding left past the dot.', qs:[
      { q:'4.5 × 10', a:45, big:true, hint:'Every digit moves one column to the left.', why:'4.5 → 45.' },
      { q:'0.6 × 100', a:60, big:true, why:'Two columns left: 0.6 → 6 → 60.' },
      { q:'2.5 × 1000', a:2500, big:true, why:'Three columns left: 2.5 → 25 → 250 → 2500.' },
      { q:'0.07 × 100', a:7, big:true, why:'Two columns left: 0.07 → 0.7 → 7.' },
      { q:'3.142 × 100', a:314.2, big:true, why:'Two columns left: 3.142 → 31.42 → 314.2.' },
    ]},
    { n:15, name:'Dividing Decimals by 10, 100 and 1000', strand:'Number · powers of 10', teach:'And the same digits sliding back.', qs:[
      { q:'72 ÷ 10', a:7.2, big:true, hint:'Every digit moves one column to the right.', why:'72 → 7.2.' },
      { q:'350 ÷ 100', a:3.5, big:true, why:'Two columns right: 350 → 35 → 3.5.' },
      { q:'9 ÷ 1000', a:0.009, hint:'Three columns right. Zeros hold the empty columns open.', why:'9 → 0.9 → 0.09 → 0.009.' },
      { q:'6 ÷ 100', a:0.06, why:'Two columns right: 6 → 0.6 → 0.06.' },
      { q:'45.6 ÷ 10', a:4.56, big:true, why:'One column right: 4.56.' },
    ]},
    { n:16, name:'Multiplying by Multiples of 10', strand:'Number · powers of 10', teach:'×20, ×300 and the rest, in two easy steps.', qs:[
      { q:'3.5 × 20', a:70, big:true, hint:'Times by 2, then by 10.', why:'3.5 × 2 = 7, then 7 × 10 = 70.' },
      { q:'0.4 × 300', a:120, big:true, why:'0.4 × 3 = 1.2, then × 100 = 120.' },
      { q:'1.2 × 40', a:48, big:true, why:'1.2 × 4 = 4.8, then × 10 = 48.' },
      { q:'2.5 × 200', a:500, big:true, why:'2.5 × 2 = 5, then × 100 = 500.' },
      { q:'0.03 × 2000', a:60, big:true, why:'0.03 × 2 = 0.06, then × 1000 = 60.' },
    ]},
    { n:17, name:'Dividing by Multiples of 10', strand:'Number · powers of 10', teach:'÷20, ÷300, the same way round.', qs:[
      { q:'84 ÷ 20', a:4.2, big:true, hint:'Divide by 2, then by 10.', why:'84 ÷ 2 = 42, then 42 ÷ 10 = 4.2.' },
      { q:'600 ÷ 300', a:2, big:true, why:'600 ÷ 3 = 200, then ÷ 100 = 2.' },
      { q:'90 ÷ 20', a:4.5, big:true, why:'90 ÷ 2 = 45, then ÷ 10 = 4.5.' },
      { q:'720 ÷ 400', a:1.8, big:true, why:'720 ÷ 4 = 180, then ÷ 100 = 1.8.' },
      { q:'150 ÷ 50', a:3, big:true, why:'150 ÷ 5 = 30, then ÷ 10 = 3.' },
    ]},
    { n:18, name:'Rounding Decimals', strand:'Number · rounding', teach:'To the nearest whole, tenth and hundredth.', qs:[
      { q:'Round 4.7 to the nearest whole number', a:5, hint:'Look at the tenths digit.', why:'The tenths digit is 7, so round up to 5.' },
      { q:'Round 12.3 to the nearest whole number', a:12, why:'The tenths digit is 3, so round down to 12.' },
      { q:'Round 3.46 to one decimal place', a:3.5, hint:'Look at the hundredths digit.', why:'The hundredths digit is 6, so the tenths round up: 3.5.' },
      { q:'Round 0.852 to two decimal places', a:0.85, why:'The thousandths digit is 2, which is small, so it rounds down.' },
      { q:'Round 9.5 to the nearest whole number', a:10, why:'Exactly halfway, and a half always rounds up.' },
    ]},
    { n:19, name:'Estimating and Checking', strand:'Number · estimation', teach:'Is that answer even sensible?', qs:[
      { q:'Roughly, what is 4.9 × 21?', pick:['About 10','About 100','About 1000'], a:1, hint:'Round both: 5 × 20.', why:'5 × 20 = 100, so the real answer is near 100.' },
      { q:'Estimate 198 + 304 by rounding to the nearest 100', a:500, why:'200 + 300 = 500.' },
      { q:'Estimate 6.1 × 9.8 by rounding to whole numbers', a:60, why:'6 × 10 = 60.' },
      { q:'A milbil works out 3.2 × 4 and gets 128. Is that sensible?', pick:['Yes','No'], a:1, why:'3 × 4 is about 12, not 128 — the dot went missing.' },
      { q:'Estimate 403 ÷ 19 by rounding', a:20, hint:'400 ÷ 20.', why:'400 ÷ 20 = 20, so the answer is near 20.' },
    ]},
    { n:20, name:'Stage 1 Check-up', strand:'Stage 1 review', checkup:true, teach:'Eight questions from everything in Stage 1.', qs:[
      { q:'−8 + 3', a:-5, big:true, why:'Three steps up from −8 is −5.' },
      { q:'What is the lowest common multiple of 6 and 8?', a:24, why:'6, 12, 18, **24** … and 8, 16, **24** …' },
      { q:'Which of these is prime?', pick:['27','37','57'], a:1, why:'27 = 3×9 and 57 = 3×19. Nothing divides 37.' },
      { q:'11²', a:121, big:true, why:'11 × 11 = 121.' },
      { q:'0.25 × 1000', a:250, big:true, why:'Three columns left: 0.25 → 2.5 → 25 → 250.' },
      { q:'48 ÷ 20', a:2.4, big:true, why:'48 ÷ 2 = 24, then ÷ 10 = 2.4.' },
      { q:'Round 7.48 to one decimal place', a:7.5, why:'The hundredths digit is 8, so the tenths round up.' },
      { q:'In 5.061, what is the 6 worth?', pick:['6 tenths','6 hundredths','6 thousandths'], a:1, why:'The second column after the dot is hundredths.' },
    ]},
  ],
},

// ══════════════════════════════════════════════════════════ STAGE 2 ══════
{
  id: 2,
  name: 'Fractions, Decimals and Percentages',
  short: 'Fractions',
  year: 'Year 6 · Number',
  shownYear: 'Year 4 · Number',
  icon: '🍕',
  colour: '#2f80ed',
  tint: '#e4efff',
  blurb: 'The same amount in three different outfits, and what it does to the price.',

  lessons: [
    { n:1, name:'Equivalent Fractions', strand:'Number · equivalence', teach:'Different names for exactly the same amount.', qs:[
      { q:'1/2 = ?/4', a:2, why:'The bottom doubled, so the top doubles too: 2/4.' },
      { q:'2/5 = ?/10', a:4, why:'The bottom doubled, so 2 doubles to 4.' },
      { q:'3/4 = ?/12', a:9, hint:'The bottom was multiplied by 3.', why:'3 × 3 = 9, so 9/12.' },
      { q:'Which is the same as 1/3?', pick:['2/5','4/12','3/8'], a:1, why:'4/12 divides by 4 to give 1/3. 2/5 and 3/8 do not simplify to thirds.' },
      { q:'2/3 = ?/9', a:6, why:'The bottom was multiplied by 3, so the top is too.' },
    ]},
    { n:2, name:'Simplifying Fractions', strand:'Number · equivalence', teach:'Dividing top and bottom until it will not go further.', qs:[
      { q:'Simplify 6/9', pick:['2/3','3/6','1/3'], a:0, why:'Both divide by 3: 2/3.' },
      { q:'Simplify 12/18', pick:['2/3','3/4','6/9'], a:0, why:'Both divide by 6: 2/3.' },
      { q:'Simplify 8/12', pick:['2/3','4/6','1/2'], a:0, why:'Both divide by 4: 2/3. (4/6 is equal but not simplest.)' },
      { q:'Simplify 15/20', pick:['3/4','5/4','3/5'], a:0, why:'Both divide by 5: 3/4.' },
      { q:'Simplify 10/100', pick:['1/10','1/100','10/1'], a:0, why:'Both divide by 10: 1/10.' },
    ]},
    { n:3, name:'Comparing Fractions', strand:'Number · comparing and ordering fractions', teach:'Make the bottoms match, then look at the tops.', qs:[
      { q:'Which is bigger, 3/4 or 2/3?', pick:['3/4','2/3'], a:0, hint:'Make them both twelfths.', why:'3/4 is 9/12 and 2/3 is 8/12.' },
      { q:'Which is bigger, 2/5 or 1/2?', pick:['2/5','1/2'], a:1, why:'Over tenths: 4/10 against 5/10.' },
      { q:'Which is smallest?', pick:['1/2','1/8','1/4'], a:1, why:'The bigger the bottom number, the smaller the piece.' },
      { q:'Which is bigger, 5/6 or 3/4?', pick:['5/6','3/4'], a:0, why:'Over twelfths: 10/12 against 9/12.' },
      { q:'Which is bigger, 2/3 or 3/5?', pick:['2/3','3/5'], a:0, hint:'Fifteenths.', why:'2/3 is 10/15 and 3/5 is 9/15.' },
    ]},
    { n:4, name:'Ordering Fractions', strand:'Number · comparing and ordering fractions', teach:'Several at once, on one number line.', qs:[
      { q:'Smallest first — which comes FIRST?', pick:['1/2','1/3','1/4'], a:2, why:'Quarters are the smallest pieces of the three.' },
      { q:'Biggest first — which comes FIRST?', pick:['2/3','3/4','1/2'], a:1, why:'Over twelfths: 8/12, 9/12, 6/12. 3/4 wins.' },
      { q:'Which of these is closest to 1?', pick:['7/8','3/4','2/3'], a:0, why:'7/8 is only one eighth short of a whole.' },
      { q:'Which of these is closest to 0?', pick:['1/5','1/9','1/3'], a:1, why:'Ninths are the smallest pieces here.' },
      { q:'Which of these is exactly a half?', pick:['4/9','5/10','6/14'], a:1, why:'5 is half of 10.' },
    ]},
    { n:5, name:'Improper Fractions and Mixed Numbers', strand:'Number · fractions', teach:'When the top is bigger than the bottom.', qs:[
      { q:'Write 7/4 as a mixed number. What is the whole-number part?', a:1, hint:'How many whole 4/4 fit into 7/4?', why:'7/4 = 4/4 + 3/4 = 1 and 3/4, so the whole part is 1.' },
      { q:'How many thirds are there in 2 whole ones?', a:6, why:'3 thirds in each whole, so 6.' },
      { q:'Write 2 and 1/2 as an improper fraction. What is the top number?', a:5, why:'2 wholes is 4 halves, plus 1 more: 5/2.' },
      { q:'How many quarters are there in 3 whole ones?', a:12, why:'4 quarters a whole, so 12.' },
      { q:'9/3 is how many whole ones?', a:3, why:'3 thirds make a whole, and 9 ÷ 3 = 3.' },
    ]},
    { n:6, name:'Adding Fractions', strand:'Number · adding fractions with related denominators', teach:'Make the bottoms match first.', qs:[
      { q:'1/4 + 1/4 = ?/4', a:2, why:'Same bottoms, so just add the tops: 2/4, which is a half.' },
      { q:'1/2 + 1/4 = ?/4', a:3, hint:'Turn the half into quarters first.', why:'1/2 is 2/4, so 2/4 + 1/4 = 3/4.' },
      { q:'1/3 + 1/6 = ?/6', a:3, why:'1/3 is 2/6, so 2/6 + 1/6 = 3/6.' },
      { q:'2/5 + 3/10 = ?/10', a:7, why:'2/5 is 4/10, so 4/10 + 3/10 = 7/10.' },
      { q:'1/2 + 3/8 = ?/8', a:7, why:'1/2 is 4/8, so 4/8 + 3/8 = 7/8.' },
    ]},
    { n:7, name:'Subtracting Fractions', strand:'Number · subtracting fractions with related denominators', teach:'The same trick, taking away.', qs:[
      { q:'3/4 − 1/4 = ?/4', a:2, why:'Same bottoms: 3 − 1 = 2, so 2/4.' },
      { q:'1/2 − 1/6 = ?/6', a:2, hint:'A half is three sixths.', why:'3/6 − 1/6 = 2/6.' },
      { q:'5/6 − 1/3 = ?/6', a:3, why:'1/3 is 2/6, so 5/6 − 2/6 = 3/6.' },
      { q:'7/10 − 1/5 = ?/10', a:5, why:'1/5 is 2/10, so 7/10 − 2/10 = 5/10.' },
      { q:'3/4 − 5/8 = ?/8', a:1, why:'3/4 is 6/8, so 6/8 − 5/8 = 1/8.' },
    ]},
    { n:8, name:'Fractions of a Quantity', strand:'Number · fraction of a quantity', teach:'Divide by the bottom, multiply by the top.', qs:[
      { q:'3/4 of 20', a:15, big:true, hint:'Find a quarter first, then take three.', why:'20 ÷ 4 = 5, and 5 × 3 = 15.' },
      { q:'2/5 of 30', a:12, big:true, why:'30 ÷ 5 = 6, and 6 × 2 = 12.' },
      { q:'2/3 of 24', a:16, big:true, why:'24 ÷ 3 = 8, and 8 × 2 = 16.' },
      { q:'5/6 of 42', a:35, big:true, why:'42 ÷ 6 = 7, and 7 × 5 = 35.' },
      { q:'3/8 of 64', a:24, big:true, why:'64 ÷ 8 = 8, and 8 × 3 = 24.' },
    ]},
    { n:9, name:'Multiplying a Fraction by a Whole Number', strand:'Number · multiplying fractions', teach:'Lots of a fraction.', qs:[
      { q:'3 × 1/4 = ?/4', a:3, why:'Three quarters: 3/4.' },
      { q:'5 × 2/3 — how many thirds is that?', a:10, hint:'Five lots of two thirds.', why:'5 × 2 = 10 thirds, which is 10/3.' },
      { q:'4 × 3/8 — how many eighths?', a:12, why:'4 × 3 = 12 eighths.' },
      { q:'6 × 1/2', a:3, big:true, why:'Six halves make 3 whole ones.' },
      { q:'8 × 1/4', a:2, big:true, why:'Eight quarters make 2 whole ones.' },
    ]},
    { n:10, name:'Fractions to Decimals', strand:'Number · fractions and decimals', teach:'The same amount, written with a dot.', qs:[
      { q:'Write 1/2 as a decimal', a:0.5, why:'A half is five tenths.' },
      { q:'Write 1/4 as a decimal', a:0.25, why:'A quarter is 25 hundredths.' },
      { q:'Write 3/4 as a decimal', a:0.75, why:'Three quarters is 75 hundredths.' },
      { q:'Write 1/5 as a decimal', a:0.2, why:'1 ÷ 5 = 0.2, or two tenths.' },
      { q:'Write 7/10 as a decimal', a:0.7, why:'Seven tenths goes straight into the tenths column.' },
    ]},
    { n:11, name:'Decimals to Fractions', strand:'Number · fractions and decimals', teach:'And back the other way.', qs:[
      { q:'Write 0.25 as a fraction', pick:['1/4','1/25','2/5'], a:0, why:'25/100 simplifies to 1/4.' },
      { q:'Write 0.5 as a fraction', pick:['1/2','1/5','5/10'], a:0, why:'5/10 simplifies to 1/2 — the simplest form.' },
      { q:'Write 0.2 as a fraction', pick:['1/5','1/2','2/5'], a:0, why:'2/10 simplifies to 1/5.' },
      { q:'Write 0.75 as a fraction', pick:['3/4','7/5','3/5'], a:0, why:'75/100 simplifies to 3/4.' },
      { q:'Write 0.125 as a fraction', pick:['1/8','1/12','1/5'], a:0, hint:'125 thousandths.', why:'125/1000 simplifies to 1/8.' },
    ]},
    { n:12, name:'Adding and Subtracting Decimals', strand:'Number · operations with decimals', teach:'Line up the dots, then do it as normal.', qs:[
      { q:'3.25 + 1.5', a:4.75, big:true, hint:'Write 1.5 as 1.50 so the columns line up.', why:'3.25 + 1.50 = 4.75.' },
      { q:'10 − 2.35', a:7.65, big:true, why:'Check: 7.65 + 2.35 = 10.' },
      { q:'6.4 − 2.9', a:3.5, big:true, why:'6.4 − 3 = 3.4, then give 0.1 back: 3.5.' },
      { q:'2.75 + 3.6', a:6.35, big:true, why:'Write 3.6 as 3.60: 2.75 + 3.60 = 6.35.' },
      { q:'100 − 0.5', a:99.5, big:true, why:'Half a unit below 100.' },
    ]},
    { n:13, name:'Percentages of a Quantity', strand:'Number · percentage of a quantity', teach:'Per cent means out of a hundred.', qs:[
      { q:'50% of 60', a:30, big:true, why:'50% is a half: 60 ÷ 2 = 30.' },
      { q:'10% of 80', a:8, big:true, why:'10% is a tenth: 80 ÷ 10 = 8.' },
      { q:'25% of 40', a:10, big:true, hint:'Halve it twice.', why:'40 → 20 → 10.' },
      { q:'30% of 70', a:21, big:true, why:'10% of 70 is 7, so 30% is 21.' },
      { q:'15% of 60', a:9, big:true, why:'10% is 6 and 5% is 3, so 15% is 9.' },
    ]},
    { n:14, name:'Harder Percentages', strand:'Number · percentage of a quantity', teach:'Building the awkward ones out of the easy ones.', qs:[
      { q:'75% of 40', a:30, big:true, hint:'50% + 25%.', why:'20 + 10 = 30.' },
      { q:'5% of 200', a:10, big:true, why:'10% is 20, so 5% is 10.' },
      { q:'40% of 250', a:100, big:true, why:'10% of 250 is 25, so 40% is 100.' },
      { q:'20% of 45', a:9, big:true, why:'10% is 4.5, so 20% is 9.' },
      { q:'60% of 150', a:90, big:true, why:'10% is 15, so 60% is 90.' },
    ]},
    { n:15, name:'Percentage Discounts', strand:'Number · percentage discounts', teach:'Taking money off a price.', qs:[
      { q:'A $40 jumper has 25% off. How much comes OFF?', a:10, money:true, why:'25% of 40 is 10, so $10 off.' },
      { q:'A $40 jumper has 25% off. What do you PAY?', a:30, money:true, hint:'Take the discount off the price.', why:'$40 − $10 = $30.' },
      { q:'A $60 game has 10% off. What do you pay?', a:54, money:true, why:'10% of 60 is 6, so $60 − $6 = $54.' },
      { q:'A $25 book has 20% off. What do you pay?', a:20, money:true, why:'20% of 25 is 5, so $25 − $5 = $20.' },
      { q:'A $80 scooter has 50% off. What do you pay?', a:40, money:true, why:'Half of 80 is 40.' },
    ]},
    { n:16, name:'Fractions, Decimals and Percentages', strand:'Number · connecting fractions, decimals and percentages', teach:'Three ways of saying one thing.', qs:[
      { q:'1/2 as a percentage', a:50, unit:'%', why:'A half is 50 out of 100.' },
      { q:'0.25 as a percentage', a:25, unit:'%', why:'Multiply a decimal by 100.' },
      { q:'3/4 as a percentage', a:75, unit:'%', why:'Three quarters of 100 is 75.' },
      { q:'10% as a decimal', a:0.1, why:'Divide a percentage by 100.' },
      { q:'Which is biggest?', pick:['0.6','55%','1/2'], a:0, hint:'Turn them all into percentages.', why:'0.6 is 60%, which beats 55% and 50%.' },
      { q:'Which is biggest?', pick:['0.35','1/4','30%'], a:0, why:'0.35 is 35%, which beats 30% and 25%.' },
    ]},
    { n:17, name:'Best Buys', strand:'Number · financial contexts', teach:'Which one is actually cheaper.', qs:[
      { q:'4 apples for $2 or 6 apples for $3 — what is the price of ONE apple either way?', a:0.5, money:true, why:'2 ÷ 4 = 50c and 3 ÷ 6 = 50c. Exactly the same deal.' },
      { q:'500 mL for $2 or 1 L for $3.50. Which is better value?', pick:['500 mL for $2','1 L for $3.50'], a:1, hint:'Two of the small ones would cost $4.', why:'Two 500 mL bottles would be $4, so the litre at $3.50 is cheaper.' },
      { q:'3 pencils cost $6. How much do 5 cost?', a:10, money:true, hint:'Work out one pencil first.', why:'One pencil is $2, so 5 cost $10.' },
      { q:'A 250 g block costs $3. What does 1 kg cost at the same rate?', a:12, money:true, why:'1 kg is four lots of 250 g: 4 × $3 = $12.' },
      { q:'6 rolls for $4.80 — what does one roll cost?', a:0.8, money:true, why:'4.80 ÷ 6 = 80c.' },
    ]},
    { n:18, name:'Working Out the Change', strand:'Number · financial contexts', teach:'Adding a bill up and taking it off what you have.', qs:[
      { q:'You buy $3.50 and $2.25 of food. What is the total?', a:5.75, money:true, why:'$3.50 + $2.25 = $5.75.' },
      { q:'You pay for that $5.75 with a $10 note. How much change?', a:4.25, money:true, hint:'Count up from $5.75 to $10.', why:'$5.75 + 25c = $6, + $4 = $10. The change is $4.25.' },
      { q:'Three drinks at $1.80 each. What is the total?', a:5.4, money:true, why:'3 × $1.80 = $5.40.' },
      { q:'You have $20 and spend $13.65. How much is left?', a:6.35, money:true, why:'$13.65 + 35c = $14, + $6 = $20. So $6.35.' },
      { q:'A $12 ticket with 25% off, paid with $10. How much change?', a:1, money:true, hint:'Work out the sale price first.', why:'25% of 12 is 3, so it costs $9. From $10 that is $1 change.' },
    ]},
    { n:19, name:'Estimating with Fractions and Percentages', strand:'Number · estimation', teach:'Close enough, in your head, in the shop.', qs:[
      { q:'Roughly, what is 48% of 200?', pick:['About 50','About 100','About 150'], a:1, hint:'48% is nearly a half.', why:'Half of 200 is 100.' },
      { q:'Roughly, what is 9% of 300?', pick:['About 3','About 30','About 300'], a:1, why:'10% of 300 is 30, and 9% is just under.' },
      { q:'A $39.95 jacket with 50% off is about how much?', a:20, money:true, why:'Half of about $40 is about $20.' },
      { q:'Roughly, what is 3/4 of 81?', pick:['About 20','About 40','About 60'], a:2, why:'3/4 of 80 is 60.' },
      { q:'Is 7/8 closer to 0, 1/2 or 1?', pick:['0','1/2','1'], a:2, why:'7/8 is only one eighth short of a whole.' },
    ]},
    { n:20, name:'Stage 2 Check-up', strand:'Stage 2 review', checkup:true, teach:'Eight questions from everything in Stage 2.', qs:[
      { q:'Simplify 18/24', pick:['3/4','6/8','2/3'], a:0, why:'Both divide by 6: 3/4.' },
      { q:'1/2 + 2/8 = ?/8', a:6, why:'1/2 is 4/8, so 4/8 + 2/8 = 6/8.' },
      { q:'5/6 − 1/2 = ?/6', a:2, why:'1/2 is 3/6, so 5/6 − 3/6 = 2/6.' },
      { q:'3/5 of 45', a:27, big:true, why:'45 ÷ 5 = 9, and 9 × 3 = 27.' },
      { q:'Write 2/5 as a decimal', a:0.4, why:'2 ÷ 5 = 0.4.' },
      { q:'35% of 80', a:28, big:true, why:'10% is 8, so 30% is 24; 5% is 4. Together 28.' },
      { q:'A $50 coat has 20% off. What do you pay?', a:40, money:true, why:'20% of 50 is 10, so $50 − $10 = $40.' },
      { q:'Which is biggest?', pick:['0.7','2/3','68%'], a:0, why:'0.7 is 70%; 2/3 is about 66.7%; 68% sits between.' },
    ]},
  ],
},

// ══════════════════════════════════════════════════════════ STAGE 3 ══════
{
  id: 3,
  name: 'Measurement and Space',
  short: 'Measuring',
  year: 'Year 6 · Measurement and Space',
  shownYear: 'Year 4 · Measurement and Space',
  icon: '📐',
  colour: '#9b5de5',
  tint: '#f1e8ff',
  blurb: 'Units, area, volume, angles, and finding your way round a grid.',

  lessons: [
    { n:1, name:'Units of Length', strand:'Measurement · converting metric units', teach:'Millimetres up to kilometres.', qs:[
      { q:'How many centimetres in 3 metres?', a:300, unit:'cm', why:'100 cm in a metre: 3 × 100 = 300.' },
      { q:'How many millimetres in 7 cm?', a:70, unit:'mm', why:'10 mm in a centimetre.' },
      { q:'How many metres in 2.4 km?', a:2400, unit:'m', why:'1000 m in a kilometre.' },
      { q:'Write 450 cm in metres', a:4.5, unit:'m', hint:'Divide by 100.', why:'450 ÷ 100 = 4.5 m.' },
      { q:'Write 1250 m in kilometres', a:1.25, unit:'km', why:'1250 ÷ 1000 = 1.25 km.' },
    ]},
    { n:2, name:'Units of Mass and Capacity', strand:'Measurement · converting metric units', teach:'Grams, kilograms, millilitres and litres.', qs:[
      { q:'How many grams in 2 kg?', a:2000, unit:'g', hint:'Kilo means a thousand.', why:'2 × 1000 = 2000 g.' },
      { q:'How many millilitres in 1.5 L?', a:1500, unit:'mL', why:'1000 mL in a litre.' },
      { q:'Write 750 g in kilograms', a:0.75, unit:'kg', why:'750 ÷ 1000 = 0.75 kg.' },
      { q:'Write 2500 mL in litres', a:2.5, unit:'L', why:'2500 ÷ 1000 = 2.5 L.' },
      { q:'Which is heavier?', pick:['900 g','1 kg'], a:1, why:'1 kg is 1000 g.' },
    ]},
    { n:3, name:'Decimals in Measurement', strand:'Measurement · decimal representations', teach:'Choosing the unit that makes the number tidy.', qs:[
      { q:'A pencil is 0.17 m long. How many centimetres is that?', a:17, unit:'cm', why:'0.17 × 100 = 17 cm.' },
      { q:'A bottle holds 0.33 L. How many millilitres?', a:330, unit:'mL', why:'0.33 × 1000 = 330 mL.' },
      { q:'Add 1.2 m and 85 cm. Answer in metres.', a:2.05, unit:'m', hint:'Turn the 85 cm into metres first.', why:'85 cm is 0.85 m, so 1.2 + 0.85 = 2.05 m.' },
      { q:'A parcel is 1.4 kg and another is 600 g. Total in kilograms?', a:2, unit:'kg', why:'600 g is 0.6 kg, so 1.4 + 0.6 = 2 kg.' },
      { q:'Which is longest?', pick:['0.9 m','95 cm','920 mm'], a:1, hint:'Put them all in centimetres.', why:'90 cm, 95 cm and 92 cm — so 95 cm wins.' },
    ]},
    { n:4, name:'Perimeter', strand:'Measurement · length', teach:'The distance all the way round the edge.', qs:[
      { q:'A square has sides of 5 cm. What is its perimeter?', a:20, unit:'cm', why:'5 × 4 = 20 cm.' },
      { q:'A rectangle is 8 m by 3 m. What is its perimeter?', a:22, unit:'m', hint:'Add one long and one short side, then double.', why:'8 + 3 = 11, doubled is 22 m.' },
      { q:'A square has a perimeter of 28 cm. How long is one side?', a:7, unit:'cm', why:'28 ÷ 4 = 7 cm.' },
      { q:'A rectangle is 12 cm by 7 cm. What is its perimeter?', a:38, unit:'cm', why:'12 + 7 = 19, doubled is 38 cm.' },
      { q:'A square has a perimeter of 36 m. How long is one side?', a:9, unit:'m', why:'36 ÷ 4 = 9 m.' },
    ]},
    { n:5, name:'The Area of a Rectangle', strand:'Measurement · area formula', teach:'Long times short, in square units.', qs:[
      { q:'A rectangle is 6 cm by 4 cm. What is its area?', a:24, unit:'cm²', hint:'Length times width.', why:'6 × 4 = 24 cm².' },
      { q:'A rectangle is 12 cm by 7 cm. What is its area?', a:84, unit:'cm²', why:'12 × 7 = 84 cm².' },
      { q:'A square has sides of 9 m. What is its area?', a:81, unit:'m²', why:'9 × 9 = 81 m².' },
      { q:'A rectangle has an area of 48 cm² and is 6 cm long. How wide is it?', a:8, unit:'cm', why:'48 ÷ 6 = 8 cm.' },
      { q:'A square has an area of 100 cm². How long is one side?', a:10, unit:'cm', why:'10 × 10 = 100.' },
    ]},
    { n:6, name:'Area of Compound Shapes', strand:'Measurement · area', teach:'Cut it into rectangles and add them up.', qs:[
      { q:'An L-shape is made of a 4 cm × 3 cm rectangle and a 2 cm × 3 cm rectangle. What is the total area?', a:18, unit:'cm²', hint:'Work out each rectangle, then add.', why:'12 + 6 = 18 cm².' },
      { q:'A 10 m × 6 m garden has a 4 m × 3 m shed on it. How much garden is left?', a:48, unit:'m²', why:'60 − 12 = 48 m².' },
      { q:'Two rectangles, 5 cm × 2 cm and 5 cm × 4 cm, joined along a 5 cm side. Total area?', a:30, unit:'cm²', why:'10 + 20 = 30 cm².' },
      { q:'A 8 cm × 8 cm square has a 3 cm × 3 cm square cut out. What area is left?', a:55, unit:'cm²', why:'64 − 9 = 55 cm².' },
      { q:'An L-shape is a 6 m × 5 m rectangle with a 2 m × 2 m corner removed. What is its area?', a:26, unit:'m²', why:'30 − 4 = 26 m².' },
    ]},
    { n:7, name:'Comparing Lengths and Areas', strand:'Measurement · comparing length and area', teach:'Same perimeter does not mean same area.', qs:[
      { q:'A 6 cm × 2 cm rectangle and a 4 cm × 4 cm square both have a perimeter of 16 cm. Which has the BIGGER area?', pick:['The rectangle','The square'], a:1, hint:'Work out both areas.', why:'12 cm² against 16 cm² — the square wins. Squares hold the most area for a given perimeter.' },
      { q:'A 5 m × 1 m rectangle: what is its area?', a:5, unit:'m²', why:'5 × 1 = 5 m².' },
      { q:'A 3 m × 3 m square: what is its area?', a:9, unit:'m²', why:'3 × 3 = 9 m².' },
      { q:'Both shapes above have a perimeter of 12 m. Do equal perimeters mean equal areas?', pick:['Yes','No'], a:1, why:'No — 5 m² against 9 m², with the same fence round both.' },
      { q:'A 2 cm × 8 cm rectangle has what area?', a:16, unit:'cm²', why:'2 × 8 = 16 cm².' },
    ]},
    { n:8, name:'Volume of a Prism', strand:'Measurement · volume', teach:'Long times wide times tall.', qs:[
      { q:'A box is 4 cm × 3 cm × 2 cm. What is its volume?', a:24, unit:'cm³', hint:'Multiply all three.', why:'4 × 3 × 2 = 24 cm³.' },
      { q:'A cube has sides of 3 cm. What is its volume?', a:27, unit:'cm³', why:'3 × 3 × 3 = 27 cm³.' },
      { q:'A box is 10 cm × 5 cm × 2 cm. What is its volume?', a:100, unit:'cm³', why:'10 × 5 × 2 = 100 cm³.' },
      { q:'A box has a base area of 12 cm² and is 5 cm tall. What is its volume?', a:60, unit:'cm³', hint:'Base area times height.', why:'12 × 5 = 60 cm³.' },
      { q:'A cube has sides of 5 cm. What is its volume?', a:125, unit:'cm³', why:'5 × 5 × 5 = 125 cm³.' },
    ]},
    { n:9, name:'Volume and Capacity', strand:'Measurement · connecting volume and capacity', teach:'A cubic centimetre holds exactly one millilitre.', qs:[
      { q:'A container has a volume of 500 cm³. How many millilitres does it hold?', a:500, unit:'mL', hint:'1 cm³ is 1 mL.', why:'They are the same size, so 500 mL.' },
      { q:'A box is 10 cm × 10 cm × 10 cm. How many millilitres does it hold?', a:1000, unit:'mL', why:'1000 cm³ = 1000 mL = 1 litre.' },
      { q:'1000 cm³ is how many litres?', a:1, unit:'L', why:'1000 mL makes a litre.' },
      { q:'A tank is 20 cm × 10 cm × 15 cm. What is its volume?', a:3000, unit:'cm³', why:'20 × 10 × 15 = 3000 cm³.' },
      { q:'That tank holds how many litres?', a:3, unit:'L', why:'3000 cm³ = 3000 mL = 3 litres.' },
    ]},
    { n:10, name:'Angles on a Straight Line', strand:'Measurement · angles', teach:'They always add to 180°.', qs:[
      { q:'How many degrees in a straight line?', a:180, unit:'°', why:'Two right angles side by side.' },
      { q:'Two angles sit on a straight line. One is 60°. What is the other?', a:120, unit:'°', why:'180 − 60 = 120°.' },
      { q:'Two angles sit on a straight line. One is 115°. What is the other?', a:65, unit:'°', why:'180 − 115 = 65°.' },
      { q:'Two angles sit on a straight line. One is 47°. What is the other?', a:133, unit:'°', why:'180 − 47 = 133°.' },
      { q:'Three angles on a straight line are 50°, 60° and one more. What is it?', a:70, unit:'°', why:'180 − 50 − 60 = 70°.' },
    ]},
    { n:11, name:'Angles at a Point', strand:'Measurement · angles', teach:'All the way round is 360°.', qs:[
      { q:'How many degrees all the way round a point?', a:360, unit:'°', why:'Four right angles: 360°.' },
      { q:'Three angles meet at a point. Two are 120° and 150°. What is the third?', a:90, unit:'°', why:'360 − 120 − 150 = 90°.' },
      { q:'Four equal angles meet at a point. How big is each?', a:90, unit:'°', why:'360 ÷ 4 = 90°.' },
      { q:'Two angles at a point are 200° and one other. What is the other?', a:160, unit:'°', why:'360 − 200 = 160°.' },
      { q:'Three equal angles meet at a point. How big is each?', a:120, unit:'°', why:'360 ÷ 3 = 120°.' },
    ]},
    { n:12, name:'Vertically Opposite Angles', strand:'Measurement · angles', teach:'Cross two lines and the opposite corners match.', qs:[
      { q:'Two straight lines cross. One angle is 70°. What is the angle opposite it?', a:70, unit:'°', hint:'Opposite angles are always equal.', why:'Vertically opposite angles are equal, so 70°.' },
      { q:'Two straight lines cross. One angle is 70°. What is the angle NEXT to it?', a:110, unit:'°', why:'They sit on a straight line: 180 − 70 = 110°.' },
      { q:'Two lines cross making an angle of 125°. What is the opposite angle?', a:125, unit:'°', why:'Opposite angles are equal.' },
      { q:'Two lines cross. One angle is 90°. What are all the others?', a:90, unit:'°', why:'If one is a right angle they all are.' },
      { q:'Two lines cross making an angle of 38°. What is the angle next to it?', a:142, unit:'°', why:'180 − 38 = 142°.' },
    ]},
    { n:13, name:'Finding Unknown Angles', strand:'Measurement · angles', teach:'Putting the three rules together.', qs:[
      { q:'The three angles in a triangle add up to how many degrees?', a:180, unit:'°', why:'Always 180°.' },
      { q:'A triangle has angles of 90° and 35°. What is the third?', a:55, unit:'°', why:'180 − 90 − 35 = 55°.' },
      { q:'A triangle has angles of 60° and 60°. What is the third?', a:60, unit:'°', why:'180 − 120 = 60°. An equilateral triangle.' },
      { q:'Angles at a point are 90°, 90° and two equal ones. How big is each of those?', a:90, unit:'°', why:'360 − 180 = 180, shared between two: 90° each.' },
      { q:'A triangle has angles of 40° and 75°. What is the third?', a:65, unit:'°', why:'180 − 40 − 75 = 65°.' },
    ]},
    { n:14, name:'The Cartesian Plane', strand:'Space · the Cartesian plane', teach:'Across first, then up. Always.', qs:[
      { q:'A point is at (3, 5). What is its x-coordinate?', a:3, hint:'x comes first — across before up.', why:'The first number is x: 3.' },
      { q:'A point is at (3, 5). What is its y-coordinate?', a:5, why:'The second number is y: 5.' },
      { q:'Start at (0, 0) and move 4 right and 2 up. What is the x-coordinate?', a:4, why:'Four to the right from zero is x = 4.' },
      { q:'What is the y-coordinate of the origin?', a:0, why:'The origin is (0, 0).' },
      { q:'A point at (6, 0) sits where?', pick:['On the x-axis','On the y-axis','Nowhere'], a:0, why:'y is 0, so it sits on the x-axis.' },
    ]},
    { n:15, name:'The Four Quadrants', strand:'Space · the Cartesian plane', teach:'Negatives let you go left and down too.', qs:[
      { q:'A point is at (−3, 4). What is its x-coordinate?', a:-3, why:'The first number is x: −3, which is three to the left.' },
      { q:'A point is at (2, −5). What is its y-coordinate?', a:-5, why:'The second number is y: −5, which is five down.' },
      { q:'Is (−4, −2) above or below the x-axis?', pick:['Above','Below'], a:1, why:'y is negative, so it is below.' },
      { q:'Is (−4, 7) left or right of the y-axis?', pick:['Left','Right'], a:0, why:'x is negative, so it is to the left.' },
      { q:'In which quadrant are BOTH coordinates negative?', pick:['Top right','Bottom left','Bottom right'], a:1, why:'Left means negative x, down means negative y: bottom left.' },
    ]},
    { n:16, name:'Moving Points on the Plane', strand:'Space · describing changes to coordinates', teach:'What moving does to the two numbers.', qs:[
      { q:'A point at (2, 3) moves 5 right. What is its new x-coordinate?', a:7, why:'Moving right adds to x: 2 + 5 = 7.' },
      { q:'A point at (2, 3) moves 4 down. What is its new y-coordinate?', a:-1, hint:'Down takes away from y, and it can go below zero.', why:'3 − 4 = −1.' },
      { q:'A point at (−1, 5) moves 3 left. What is its new x-coordinate?', a:-4, why:'Left takes away from x: −1 − 3 = −4.' },
      { q:'A point moves from (4, 2) to (4, 9). How far did it move UP?', a:7, why:'x did not change; y went from 2 to 9, which is 7 up.' },
      { q:'A point at (0, 0) moves 6 left and 6 down. What is its y-coordinate?', a:-6, why:'Down six from zero is −6.' },
    ]},
    { n:17, name:'Cross-Sections and Prisms', strand:'Space · cross-sections of objects', teach:'Slice it and see what shape comes out.', qs:[
      { q:'You slice a cylinder straight across, parallel to its base. What shape is the cut face?', pick:['Circle','Square','Triangle'], a:0, why:'Every parallel slice of a cylinder is the same circle.' },
      { q:'You slice a cube parallel to one face. What shape is the cut face?', pick:['Square','Triangle','Circle'], a:0, why:'A square, the same as the face.' },
      { q:'A prism has the same cross-section all the way along. True or false?', pick:['True','False'], a:0, why:'That is exactly what makes something a prism.' },
      { q:'A triangular prism is sliced parallel to its end. What shape comes out?', pick:['Triangle','Rectangle','Circle'], a:0, why:'The cross-section of a prism matches its end face.' },
      { q:'How many faces does a triangular prism have?', a:5, hint:'Two ends and the sides.', why:'Two triangles and three rectangles: 5.' },
    ]},
    { n:18, name:'Transformations', strand:'Space · transformations and tessellations', teach:'Slide, flip and turn.', qs:[
      { q:'Sliding a shape without turning it is called a…', pick:['Translation','Reflection','Rotation'], a:0, why:'A translation is a straight slide.' },
      { q:'Flipping a shape over a line is called a…', pick:['Translation','Reflection','Rotation'], a:1, why:'A reflection, like in a mirror.' },
      { q:'Turning a shape about a point is called a…', pick:['Translation','Reflection','Rotation'], a:2, why:'A rotation.' },
      { q:'Does a translation change the size of a shape?', pick:['Yes','No'], a:1, why:'No — sliding, flipping and turning all keep the shape and size the same.' },
      { q:'Shapes that fit together with no gaps make a…', pick:['Tessellation','Rotation','Reflection'], a:0, why:'A tessellation — like floor tiles.' },
    ]},
    { n:19, name:'Timetables and Journeys', strand:'Measurement · timetables and duration', teach:'Working out how long things take.', qs:[
      { q:'Write 3:45 pm in 24-hour time', pick:['15:45','03:45','13:45'], a:0, why:'3 pm is 15:00, so 15:45.' },
      { q:'A bus leaves at 10:40 and arrives at 11:25. How many minutes is the journey?', a:45, hint:'Hop to 11:00 first.', why:'20 minutes to 11:00, then 25 more: 45.' },
      { q:'A train leaves at 14:20 and takes 1 hour 50 minutes. What time does it arrive?', pick:['16:10','15:70','16:50'], a:0, why:'14:20 + 1 hour = 15:20, + 50 min = 16:10.' },
      { q:'How many minutes between 09:15 and 11:00?', a:105, why:'45 minutes to 10:00, then 60 more: 105.' },
      { q:'A film starts at 7:40 pm and runs 95 minutes. When does it finish?', pick:['9:15 pm','9:05 pm','8:15 pm'], a:0, why:'7:40 + 1 hour = 8:40, + 35 min = 9:15 pm.' },
    ]},
    { n:20, name:'Stage 3 Check-up', strand:'Stage 3 review', checkup:true, teach:'Eight questions from everything in Stage 3.', qs:[
      { q:'Write 1750 g in kilograms', a:1.75, unit:'kg', why:'1750 ÷ 1000 = 1.75 kg.' },
      { q:'A rectangle is 9 cm by 4 cm. What is its area?', a:36, unit:'cm²', why:'9 × 4 = 36 cm².' },
      { q:'A box is 5 cm × 4 cm × 3 cm. What is its volume?', a:60, unit:'cm³', why:'5 × 4 × 3 = 60 cm³.' },
      { q:'That box holds how many millilitres?', a:60, unit:'mL', why:'1 cm³ is 1 mL.' },
      { q:'Two lines cross making an angle of 55°. What is the angle next to it?', a:125, unit:'°', why:'180 − 55 = 125°.' },
      { q:'A point at (3, −2) moves 5 up. What is its new y-coordinate?', a:3, why:'−2 + 5 = 3.' },
      { q:'Slicing a cylinder parallel to its base gives what shape?', pick:['Circle','Square','Triangle'], a:0, why:'A circle, every time.' },
      { q:'How many minutes between 13:50 and 15:05?', a:75, why:'10 minutes to 14:00, then 65 more: 75.' },
    ]},
  ],
},

// ══════════════════════════════════════════════════════════ STAGE 4 ══════
{
  id: 4,
  name: 'Algebra, Statistics and Chance',
  short: 'Algebra',
  year: 'Year 6 · Algebra, Statistics and Probability',
  shownYear: 'Year 4 · Algebra, Statistics and Probability',
  icon: '🧮',
  colour: '#e5484d',
  tint: '#ffe6e6',
  blurb: 'Patterns with rules, finding the missing number, and what the data actually says.',

  lessons: [
    { n:1, name:'Order of Operations', strand:'Algebra · order of operations', teach:'Times and divide before add and subtract.', qs:[
      { q:'3 + 4 × 2', a:11, big:true, hint:'Multiplying happens before adding.', why:'4 × 2 = 8 first, then 3 + 8 = 11.' },
      { q:'20 − 6 ÷ 2', a:17, big:true, why:'Divide first: 6 ÷ 2 = 3, then 20 − 3 = 17.' },
      { q:'10 + 2 × 5 − 3', a:17, big:true, why:'2 × 5 = 10 first, then 10 + 10 − 3 = 17.' },
      { q:'6 + 3 × 4', a:18, big:true, why:'3 × 4 = 12, then 6 + 12 = 18.' },
      { q:'4 + 5 × 3 − 2', a:17, big:true, why:'5 × 3 = 15, then 4 + 15 − 2 = 17.' },
    ]},
    { n:2, name:'Brackets First', strand:'Algebra · order of operations', teach:'Brackets beat everything.', qs:[
      { q:'(3 + 4) × 2', a:14, big:true, why:'Brackets first: 7 × 2 = 14.' },
      { q:'(8 + 4) ÷ 3', a:4, big:true, why:'Brackets first: 12 ÷ 3 = 4.' },
      { q:'5 × (6 − 2)', a:20, big:true, why:'Brackets first: 5 × 4 = 20.' },
      { q:'(12 − 4) × (2 + 3)', a:40, big:true, hint:'Do both brackets before anything else.', why:'8 × 5 = 40.' },
      { q:'100 ÷ (5 × 4)', a:5, big:true, why:'Brackets first: 100 ÷ 20 = 5.' },
    ]},
    { n:3, name:'Finding the Unknown: Adding', strand:'Algebra · unknown values in equations', teach:'Undo the adding to find the missing number.', qs:[
      { q:'? + 7 = 12', a:5, big:true, hint:'Take 7 off both sides.', why:'12 − 7 = 5.' },
      { q:'? − 4 = 9', a:13, big:true, why:'Add 4 to both sides: 13.' },
      { q:'23 + ? = 40', a:17, big:true, why:'40 − 23 = 17.' },
      { q:'? − 15 = 25', a:40, big:true, why:'25 + 15 = 40.' },
      { q:'50 − ? = 18', a:32, big:true, why:'50 − 18 = 32.' },
    ]},
    { n:4, name:'Finding the Unknown: Times', strand:'Algebra · unknown values in equations', teach:'Undo the multiplying instead.', qs:[
      { q:'3 × ? = 21', a:7, big:true, hint:'Divide both sides by 3.', why:'21 ÷ 3 = 7.' },
      { q:'? ÷ 2 = 8', a:16, big:true, why:'Multiply both sides by 2: 16.' },
      { q:'4 × ? = 36', a:9, big:true, why:'36 ÷ 4 = 9.' },
      { q:'? ÷ 5 = 6', a:30, big:true, why:'6 × 5 = 30.' },
      { q:'72 ÷ ? = 8', a:9, big:true, why:'72 ÷ 8 = 9, so the missing number is 9.' },
    ]},
    { n:5, name:'Unknowns with Brackets', strand:'Algebra · unknowns with brackets', teach:'Work the bracket out first, then undo.', qs:[
      { q:'2 × (? + 3) = 14', a:4, big:true, hint:'Halve both sides first: the bracket must be 7.', why:'14 ÷ 2 = 7, so ? + 3 = 7, so ? = 4.' },
      { q:'3 × (? − 1) = 12', a:5, big:true, why:'12 ÷ 3 = 4, so ? − 1 = 4, so ? = 5.' },
      { q:'(? + 2) ÷ 3 = 4', a:10, big:true, why:'4 × 3 = 12, so ? + 2 = 12, so ? = 10.' },
      { q:'5 × (2 + ?) = 30', a:4, big:true, why:'30 ÷ 5 = 6, so 2 + ? = 6, so ? = 4.' },
      { q:'(10 − ?) × 4 = 24', a:4, big:true, why:'24 ÷ 4 = 6, so 10 − ? = 6, so ? = 4.' },
    ]},
    { n:6, name:'Two-Step Unknowns', strand:'Algebra · unknowns with combinations of operations', teach:'Undo the adding first, then the times.', qs:[
      { q:'2 × ? + 1 = 11', a:5, big:true, hint:'Undo the +1 first, then the ×2.', why:'11 − 1 = 10, then 10 ÷ 2 = 5.' },
      { q:'5 × ? − 3 = 12', a:3, big:true, why:'12 + 3 = 15, then 15 ÷ 5 = 3.' },
      { q:'4 × ? + 3 = 31', a:7, big:true, why:'31 − 3 = 28, then 28 ÷ 4 = 7.' },
      { q:'? ÷ 3 − 2 = 4', a:18, big:true, why:'4 + 2 = 6, so ? ÷ 3 = 6, so ? = 18.' },
      { q:'3 × ? + 10 = 40', a:10, big:true, why:'40 − 10 = 30, then 30 ÷ 3 = 10.' },
    ]},
    { n:7, name:'Growing Patterns', strand:'Algebra · visually growing patterns', teach:'Patterns made of shapes, and how fast they grow.', qs:[
      { q:'A pattern uses 3 sticks, then 5, then 7. How many in the next one?', a:9, hint:'How many are added each time?', why:'It goes up by 2 each time: 7 + 2 = 9.' },
      { q:'Same pattern: 3, 5, 7, 9… how many in the 5th?', a:11, why:'Still adding 2: 9 + 2 = 11.' },
      { q:'A pattern of squares uses 4, 8, 12 tiles. How many in the 4th?', a:16, why:'Adding 4 each time.' },
      { q:'A pattern uses 1, 4, 9, 16 tiles. What comes next?', a:25, hint:'These are square numbers.', why:'1², 2², 3², 4², so next is 5² = 25.' },
      { q:'A pattern uses 2, 6, 10, 14. What comes next?', a:18, why:'Adding 4 each time: 14 + 4 = 18.' },
    ]},
    { n:8, name:'Number Patterns with Rules', strand:'Algebra · rules that generate patterns', teach:'Say the rule, then use it.', qs:[
      { q:'The rule is "add 6". Starting at 4: 4, 10, 16, ?', a:22, why:'16 + 6 = 22.' },
      { q:'The rule is "times 3". Starting at 2: 2, 6, 18, ?', a:54, why:'18 × 3 = 54.' },
      { q:'The rule is "subtract 7". Starting at 50: 50, 43, 36, ?', a:29, why:'36 − 7 = 29.' },
      { q:'The rule is "double". Starting at 3: 3, 6, 12, 24, ?', a:48, why:'24 × 2 = 48.' },
      { q:'The rule is "times 2 then add 1". Starting at 1: 1, 3, 7, ?', a:15, hint:'7 × 2 = 14, then add 1.', why:'7 × 2 + 1 = 15.' },
    ]},
    { n:9, name:'Patterns with Decimals and Fractions', strand:'Algebra · patterns involving rational numbers', teach:'The same rules, with trickier numbers.', qs:[
      { q:'0.5, 1.0, 1.5, ?', a:2, why:'Adding 0.5 each time.' },
      { q:'0.2, 0.4, 0.6, ?', a:0.8, why:'Adding 0.2 each time.' },
      { q:'10, 5, 2.5, ?', a:1.25, hint:'It halves each time.', why:'2.5 ÷ 2 = 1.25.' },
      { q:'1/4, 1/2, 3/4, ? — how many quarters is the next one?', a:4, why:'Adding a quarter each time: 4/4, which is 1.' },
      { q:'3.6, 3.3, 3.0, ?', a:2.7, why:'Subtracting 0.3 each time.' },
    ]},
    { n:10, name:'Describing a Rule', strand:'Algebra · describing rules', teach:'Spotting the rule from the numbers.', qs:[
      { q:'5, 9, 13, 17. What is the rule?', pick:['Add 4','Times 2','Add 5'], a:0, why:'Each step goes up by 4.' },
      { q:'80, 40, 20, 10. What is the rule?', pick:['Subtract 40','Halve it','Divide by 4'], a:1, why:'Each one is half the last.' },
      { q:'2, 5, 11, 23. What is the rule?', pick:['Add 3','Double then add 1','Times 2'], a:1, why:'2×2+1=5, 5×2+1=11, 11×2+1=23.' },
      { q:'100, 91, 82, 73. What is the rule?', pick:['Subtract 9','Subtract 10','Divide by 1.1'], a:0, why:'Each step drops by 9.' },
      { q:'Using "add 4" from 5, what is the 6th number? 5, 9, 13, 17, 21, ?', a:25, why:'21 + 4 = 25.' },
    ]},
    { n:11, name:'Divisibility Rules', strand:'Algebra · exploring divisibility', teach:'Shortcuts for telling what divides in.', qs:[
      { q:'A number is divisible by 2 if it ends in what kind of digit?', pick:['Even','Odd','Any'], a:0, why:'0, 2, 4, 6 or 8.' },
      { q:'Is 123 divisible by 3?', pick:['Yes','No'], a:0, hint:'Add its digits: 1 + 2 + 3.', why:'The digits add to 6, which divides by 3, so 123 does too.' },
      { q:'Is 445 divisible by 5?', pick:['Yes','No'], a:0, why:'It ends in 5, so yes.' },
      { q:'Is 234 divisible by 9?', pick:['Yes','No'], a:0, hint:'Add its digits.', why:'2 + 3 + 4 = 9, and if the digits add to a multiple of 9 so does the number. 234 = 9 × 26.' },
      { q:'Is 100 divisible by 4?', pick:['Yes','No'], a:0, why:'4 × 25 = 100.' },
    ]},
    { n:12, name:'Reading Data Displays', strand:'Statistics · interpreting data displays', teach:'Getting the numbers back out of a chart.', qs:[
      { q:'A column graph shows 4, 7, 2 and 9 milbils in four clubs. How many altogether?', a:22, why:'4 + 7 + 2 + 9 = 22.' },
      { q:'Same graph. What is the biggest club?', a:9, why:'The tallest column is 9.' },
      { q:'Same graph. How many more in the biggest than the smallest?', a:7, why:'9 − 2 = 7.' },
      { q:'A dot plot shows scores 3, 3, 4, 5, 5, 5. How many scores are there altogether?', a:6, why:'Count the dots: six.' },
      { q:'In that dot plot, which score appears most often?', a:5, why:'5 appears three times.' },
    ]},
    { n:13, name:'Comparing Two Data Sets', strand:'Statistics · comparing data sets', teach:'Two groups, side by side.', qs:[
      { q:'Class A scored 5, 6, 7. Class B scored 4, 6, 8. What is the total for Class A?', a:18, why:'5 + 6 + 7 = 18.' },
      { q:'And the total for Class B?', a:18, why:'4 + 6 + 8 = 18.' },
      { q:'Both totals are the same. Which class is more SPREAD OUT?', pick:['Class A','Class B'], a:1, hint:'Compare the biggest and smallest in each.', why:'Class B runs from 4 to 8; Class A only 5 to 7.' },
      { q:'What is the range of Class B?', a:4, why:'8 − 4 = 4.' },
      { q:'What is the range of Class A?', a:2, why:'7 − 5 = 2.' },
    ]},
    { n:14, name:'Mode and Range', strand:'Statistics · mode and range', teach:'The most common one, and how far it spreads.', qs:[
      { q:'Find the MODE of 3, 7, 7, 9, 14', a:7, hint:'Which turns up most often?', why:'7 appears twice, everything else once.' },
      { q:'Find the RANGE of 3, 7, 7, 9, 14', a:11, why:'Biggest take smallest: 14 − 3 = 11.' },
      { q:'Find the RANGE of 12, 3, 20, 8', a:17, why:'20 − 3 = 17.' },
      { q:'Find the MODE of 2, 4, 4, 4, 9, 9', a:4, why:'4 appears three times, 9 only twice.' },
      { q:'Find the RANGE of 5, 5, 5, 5', a:0, why:'Biggest and smallest are the same, so the range is 0.' },
    ]},
    { n:15, name:'The Shape of Data', strand:'Statistics · describing distributions', teach:'Where the numbers bunch up.', qs:[
      { q:'Scores: 1, 2, 2, 3, 3, 3, 4, 4, 5. Where do most of them sit?', pick:['At the low end','In the middle','At the high end'], a:1, why:'3 is the most common and they thin out either side.' },
      { q:'Scores: 1, 1, 1, 2, 2, 8. Where do most of them sit?', pick:['At the low end','In the middle','At the high end'], a:0, why:'Five of the six are 1 or 2.' },
      { q:'In 1, 1, 1, 2, 2, 8 — which value is unusually far from the rest?', a:8, why:'8 sits well away from the bunch. That is an outlier.' },
      { q:'What is the range of 1, 1, 1, 2, 2, 8?', a:7, why:'8 − 1 = 7.' },
      { q:'Does one very big value change the range a lot?', pick:['Yes','No'], a:0, why:'Yes — the range only looks at the biggest and smallest.' },
    ]},
    { n:16, name:'Statistics in the News', strand:'Statistics · critiquing statistical claims', teach:'Asking whether a claim is fair.', qs:[
      { q:'An advert says "9 out of 10 milbils prefer it". They asked 10 milbils. Is that a lot of milbils?', pick:['Yes','No'], a:1, why:'Ten is a very small sample to speak for everybody.' },
      { q:'A graph starts its scale at 90 instead of 0, making a small difference look huge. Is that fair?', pick:['Fair','Misleading'], a:1, why:'Cutting the bottom off a scale exaggerates differences.' },
      { q:'A survey about school lunches was only given to milbils in the queue at Billy’s. Is that a fair sample?', pick:['Yes','No'], a:1, why:'It misses everybody who brings lunch from home.' },
      { q:'"Average height is 140 cm" — if one milbil is 200 cm and the rest are 130, is the average typical?', pick:['Yes','No'], a:1, why:'One extreme value drags the mean away from what is typical.' },
      { q:'Which tells you more about a survey: how many were asked, or the colour of the graph?', pick:['How many were asked','The colour'], a:0, why:'Sample size matters; decoration does not.' },
    ]},
    { n:17, name:'Probability from 0 to 1', strand:'Probability · the 0–1 scale', teach:'Nothing is less likely than impossible.', qs:[
      { q:'Write the chance of something CERTAIN as a number', a:1, why:'Certain is 1, impossible is 0, everything else in between.' },
      { q:'What is the chance of rolling a 7 on a normal dice?', a:0, why:'There is no 7, so it is impossible.' },
      { q:'You roll a dice. What is the chance of a 3?', pick:['1/3','1/6','3/6'], a:1, why:'One face out of six.' },
      { q:'A bag has 2 red and 3 blue marbles. What is the chance of red?', pick:['2/5','2/3','3/5'], a:0, why:'2 red out of 5 altogether.' },
      { q:'Can a probability ever be bigger than 1?', pick:['Yes','No'], a:1, why:'No — 1 means certain, and nothing is more certain than that.' },
    ]},
    { n:18, name:'Chance as Fractions, Decimals and Percentages', strand:'Probability · describing probabilities', teach:'The same chance, written three ways.', qs:[
      { q:'As a percentage, what is the chance of heads on a coin?', a:50, unit:'%', why:'1/2 is 50%.' },
      { q:'As a decimal, what is the chance of heads on a coin?', a:0.5, why:'1/2 is 0.5.' },
      { q:'What is the chance of rolling an even number on a dice?', pick:['1/2','1/3','2/3'], a:0, why:'2, 4 and 6 — three faces out of six.' },
      { q:'As a percentage, what is the chance of rolling a number bigger than 4 on a dice?', pick:['about 33%','50%','about 17%'], a:0, hint:'Two faces out of six.', why:'2/6 is 1/3, which is about 33%.' },
      { q:'A 25% chance is the same as which fraction?', pick:['1/4','1/25','2/5'], a:0, why:'25 out of 100 is a quarter.' },
    ]},
    { n:19, name:'Chance Experiments', strand:'Probability · repeated chance experiments', teach:'What actually happens, against what should.', qs:[
      { q:'You flip a coin 100 times. Roughly how many heads would you EXPECT?', a:50, why:'Half of 100.' },
      { q:'You flip it 100 times and get 54 heads. Is that surprising?', pick:['Yes','No'], a:1, why:'No — real results wobble around the expected number.' },
      { q:'You roll a dice 60 times. Roughly how many 3s would you expect?', a:10, hint:'One sixth of 60.', why:'60 ÷ 6 = 10.' },
      { q:'Does doing MORE trials usually bring results closer to expected?', pick:['Yes','No'], a:0, why:'Yes — the more you do, the closer the results settle.' },
      { q:'You roll a dice 6 times and get no 4s at all. Is the dice broken?', pick:['Probably','Not necessarily'], a:1, why:'Six rolls is far too few to tell. Short runs are lumpy.' },
    ]},
    { n:20, name:'Stage 4 Check-up', strand:'Stage 4 review', checkup:true, teach:'Eight questions from everything in Stage 4 — the last lesson in MilMATHS.', qs:[
      { q:'(15 − 3) ÷ 4', a:3, big:true, why:'Brackets first: 12 ÷ 4 = 3.' },
      { q:'7 + 2 × 6', a:19, big:true, why:'2 × 6 = 12, then 7 + 12 = 19.' },
      { q:'3 × ? + 4 = 25', a:7, big:true, why:'25 − 4 = 21, then 21 ÷ 3 = 7.' },
      { q:'The rule is "add 7". 3, 10, 17, ?', a:24, why:'17 + 7 = 24.' },
      { q:'Find the RANGE of 8, 2, 11, 5', a:9, why:'11 − 2 = 9.' },
      { q:'Find the MODE of 6, 6, 7, 9, 9, 9', a:9, why:'9 appears three times.' },
      { q:'As a percentage, what is the chance of heads on a coin?', a:50, unit:'%', why:'1/2 is 50%.' },
      { q:'You roll a dice 30 times. Roughly how many 2s would you expect?', a:5, why:'30 ÷ 6 = 5.' },
    ]},
  ],
},

];

// ============================================================ stage tests ===
//
// One at the end of every stage, between you and the next one. Twelve
// questions, all on Year 6 material the stage has already taught but asked a
// step harder — bigger numbers, two steps instead of one, a fact turned round.
//
// A test is not a lesson. You get **one go** at each question, the only gadget
// allowed is the scratch pad, and **more than three wrong means doing the
// whole stage again**.

export const PASS_WRONG = 3;      // this many wrong is still a pass

export const TESTS = {

  1: { name:'Stage 1 Test', sub:'Integers, Primes and Place Value', qs:[
    { q:'−9 + 4', a:-5, big:true, why:'Four steps up from −9 is −5.' },
    { q:'The temperature falls from 2°C to −8°C. How many degrees did it fall?', a:10, unit:'°C', why:'2 down to 0 is 2, then 8 more below: 10.' },
    { q:'What is the highest common factor of 16 and 24?', a:8, hint:'List the factors of each and find the biggest they share.', why:'16 has 1,2,4,8,16 and 24 has 1,2,3,4,6,8,12,24. The biggest shared one is 8.' },
    { q:'What is the lowest common multiple of 6 and 9?', a:18, why:'6, 12, **18** … and 9, **18** …' },
    { q:'Which of these is prime?', pick:['39','41','49'], a:1, why:'39 = 3×13 and 49 = 7×7. Nothing divides 41.' },
    { q:'Is 1 prime, composite or neither?', pick:['Prime','Composite','Neither'], a:2, why:'1 has only one factor, so it is neither.' },
    { q:'13²', a:169, big:true, why:'13 × 13 = 169.' },
    { q:'The triangular numbers run 1, 3, 6, 10, 15, 21… What is the 7th?', a:28, why:'21 + 7 = 28.' },
    { q:'0.048 × 1000', a:48, big:true, why:'Three columns left: 0.048 → 0.48 → 4.8 → 48.' },
    { q:'7 ÷ 1000', a:0.007, why:'Three columns right: 7 → 0.7 → 0.07 → 0.007.' },
    { q:'2.4 × 300', a:720, big:true, hint:'Times by 3, then by 100.', why:'2.4 × 3 = 7.2, then × 100 = 720.' },
    { q:'Round 5.962 to two decimal places', a:5.96, why:'The thousandths digit is 2, which is small, so it rounds down.' },
  ]},

  2: { name:'Stage 2 Test', sub:'Fractions, Decimals and Percentages', qs:[
    { q:'Simplify 24/36', pick:['2/3','3/4','4/6'], a:0, why:'Both divide by 12: 2/3.' },
    { q:'2/3 + 1/6 = ?/6', a:5, why:'2/3 is 4/6, so 4/6 + 1/6 = 5/6.' },
    { q:'7/8 − 1/4 = ?/8', a:5, why:'1/4 is 2/8, so 7/8 − 2/8 = 5/8.' },
    { q:'5/8 of 72', a:45, big:true, why:'72 ÷ 8 = 9, and 9 × 5 = 45.' },
    { q:'Write 3/8 as a decimal', a:0.375, hint:'3 ÷ 8.', why:'3 ÷ 8 = 0.375.' },
    { q:'45% of 120', a:54, big:true, hint:'40% plus 5%.', why:'10% is 12, so 40% is 48; 5% is 6. Together 54.' },
    { q:'A $75 coat has 20% off. What do you pay?', a:60, money:true, why:'20% of 75 is 15, so $75 − $15 = $60.' },
    { q:'Which is biggest?', pick:['0.8','3/4','78%'], a:0, why:'0.8 is 80%, which beats 78% and 75%.' },
    { q:'4 × 3/5 — how many fifths is that?', a:12, why:'4 × 3 = 12 fifths.' },
    { q:'12.5 − 3.75', a:8.75, big:true, why:'Write 12.5 as 12.50: 12.50 − 3.75 = 8.75.' },
    { q:'6 pens cost $7.20. What does one cost?', a:1.2, money:true, why:'7.20 ÷ 6 = $1.20.' },
    { q:'Roughly, what is 51% of 400?', pick:['About 100','About 200','About 400'], a:1, why:'51% is just over a half, and half of 400 is 200.' },
  ]},

  3: { name:'Stage 3 Test', sub:'Measurement and Space', qs:[
    { q:'Write 3250 m in kilometres', a:3.25, unit:'km', why:'3250 ÷ 1000 = 3.25 km.' },
    { q:'Write 0.85 kg in grams', a:850, unit:'g', why:'0.85 × 1000 = 850 g.' },
    { q:'A rectangle is 15 cm by 6 cm. What is its area?', a:90, unit:'cm²', why:'15 × 6 = 90 cm².' },
    { q:'A rectangle has an area of 72 cm² and is 8 cm long. How wide is it?', a:9, unit:'cm', why:'72 ÷ 8 = 9 cm.' },
    { q:'A box is 6 cm × 5 cm × 4 cm. What is its volume?', a:120, unit:'cm³', why:'6 × 5 × 4 = 120 cm³.' },
    { q:'How many millilitres does that box hold?', a:120, unit:'mL', why:'1 cm³ is 1 mL, so 120 mL.' },
    { q:'Two angles sit on a straight line. One is 128°. What is the other?', a:52, unit:'°', why:'180 − 128 = 52°.' },
    { q:'Three angles meet at a point. Two are 140° and 95°. What is the third?', a:125, unit:'°', why:'360 − 140 − 95 = 125°.' },
    { q:'A triangle has angles of 55° and 65°. What is the third?', a:60, unit:'°', why:'180 − 55 − 65 = 60°.' },
    { q:'A point at (−5, 3) moves 4 right. What is its new x-coordinate?', a:-1, why:'−5 + 4 = −1.' },
    { q:'Slicing a triangular prism parallel to its end gives what shape?', pick:['Triangle','Rectangle','Circle'], a:0, why:'A prism has the same cross-section all the way along.' },
    { q:'A bus leaves at 08:45 and arrives at 10:20. How many minutes is the journey?', a:95, hint:'Hop to 09:00, then to 10:00.', why:'15 + 60 + 20 = 95 minutes.' },
  ]},

  4: { name:'Stage 4 Test', sub:'Algebra, Statistics and Chance', qs:[
    { q:'4 + 6 × 3 − 5', a:17, big:true, why:'6 × 3 = 18 first, then 4 + 18 − 5 = 17.' },
    { q:'(20 − 8) × (3 + 2)', a:60, big:true, why:'Both brackets first: 12 × 5 = 60.' },
    { q:'5 × ? − 7 = 28', a:7, big:true, why:'28 + 7 = 35, then 35 ÷ 5 = 7.' },
    { q:'2 × (? + 5) = 18', a:4, big:true, why:'18 ÷ 2 = 9, so ? + 5 = 9, so ? = 4.' },
    { q:'The rule is "times 3 then subtract 2". 2, 4, 10, ?', a:28, hint:'10 × 3 = 30, then take 2 off.', why:'10 × 3 − 2 = 28.' },
    { q:'1, 4, 9, 16, 25, ?', a:36, why:'These are square numbers: 6² = 36.' },
    { q:'Find the RANGE of 14, 6, 23, 9', a:17, why:'23 − 6 = 17.' },
    { q:'Find the MODE of 3, 8, 8, 2, 8, 5', a:8, why:'8 appears three times.' },
    { q:'Is 342 divisible by 9?', pick:['Yes','No'], a:0, why:'3 + 4 + 2 = 9, so yes — 342 = 9 × 38.' },
    { q:'What is the chance of rolling a number LESS than 3 on a dice?', pick:['1/3','1/2','1/6'], a:0, why:'Only 1 and 2 work — 2 faces out of 6, which is 1/3.' },
    { q:'You flip a coin 200 times. Roughly how many tails would you expect?', a:100, why:'Half of 200.' },
    { q:'A graph starts its scale at 90 instead of 0, making a tiny gap look enormous. Is that fair?', pick:['Fair','Misleading'], a:1, why:'Cutting the bottom off a scale exaggerates differences.' },
  ]},
};

export const getTest = (stage) => TESTS[stage] ? { ...TESTS[stage], stage, isTest: true, n: 21 } : null;
export const testKey = (stage) => `t${stage}`;

// ------------------------------------------------------------- lookups ---

export const STAGE = Object.fromEntries(STAGES.map(s => [s.id, s]));

/** Every lesson, flat, each tagged with the stage it belongs to. */
export const ALL_LESSONS = STAGES.flatMap(s => s.lessons.map(l => ({ ...l, stage: s.id })));

/** 'm2-7' — the id a lesson is saved under. */
export const lessonKey = (stage, n) => `m${stage}-${n}`;

export const getLesson = (stage, n) => STAGE[stage]?.lessons.find(l => l.n === n) || null;

export const TOTAL_LESSONS = ALL_LESSONS.length;
export const TOTAL_QUESTIONS = ALL_LESSONS.reduce((n, l) => n + l.qs.length, 0)
  + Object.values(TESTS).reduce((n, t) => n + t.qs.length, 0);
