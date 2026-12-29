// What happens in a business: one a day, picked by the server (Jobs). a and b: [button, [[chance in percent, part of a day's
// income, what happened], ...]]. The page gets the text and the two buttons, never the chances.
export const EVENTS = {
  truck: [
    { text: 'The fryer makes a strange noise.', a: ['Repair It', [[100, -0.12, 'The fryer runs quietly again.']]], b: ['Keep Frying', [[60, 0.05, 'The noise stopped by itself.'], [40, -0.5, 'The fryer broke and you closed early.']]] },
    { text: 'A street festival asks for a food truck tonight.', a: ['Drive There', [[65, 0.6, 'The line never ended.'], [35, -0.2, 'It rained and nobody came.']]], b: ['Stay Here', [[100, 0.08, 'It was a normal evening.']]] },
    { text: 'The bakery offers yesterday\'s bread at half price.', a: ['Take It', [[55, 0.25, 'Toasted, nobody noticed.'], [45, -0.25, 'Guests complained and got their money back.']]], b: ['Buy Fresh Bread', [[100, 0.06, 'The guests liked it.']]] },
    { text: 'A food writer is standing in line.', a: ['Cook Something Special', [[70, 0.45, 'There is a good review in the paper.'], [30, -0.1, 'They only wrote about the price.']]], b: ['Treat Them Like Everyone', [[50, 0.25, 'They liked that and wrote about it.'], [50, 0, 'They didn\'t write anything.']]] },
    { text: 'Another truck parks right across from you.', a: ['Lower Your Prices', [[60, 0.2, 'The guests stayed with you.'], [40, -0.15, 'Both of you earned less.']]], b: ['Change Nothing', [[50, 0.15, 'The other truck left after an hour.'], [50, -0.15, 'Some guests tried the other one.']]] },
  ],
  print: [
    { text: 'A customer needs 5,000 posters by tomorrow.', a: ['Work Through the Night', [[70, 0.55, 'The posters were ready in time.'], [30, -0.2, 'They came out crooked and had to be printed again.']]], b: ['Say No', [[100, 0.03, 'You finished the other orders in peace.']]] },
    { text: 'A dealer offers very cheap paper.', a: ['Buy It', [[50, 0.4, 'The paper was fine.'], [50, -0.3, 'It jammed the machine all day.']]], b: ['Keep Your Supplier', [[100, 0.07, 'Everything printed as usual.']]] },
    { text: 'You find a typo in 2,000 finished flyers.', a: ['Print Them Again', [[80, 0.15, 'The customer was impressed and ordered more.'], [20, -0.2, 'The customer never noticed the work.']]], b: ['Deliver Them', [[55, 0.1, 'Nobody saw it.'], [45, -0.45, 'The customer saw it and didn\'t pay.']]] },
    { text: 'A school asks for a free newspaper print.', a: ['Print It', [[65, 0.3, 'Three parents became customers.'], [35, -0.12, 'It cost a day of paper.']]], b: ['Send a Price', [[40, 0.15, 'They found the money.'], [60, 0, 'They went somewhere else.']]] },
    { text: 'The big machine wants a cleaning.', a: ['Clean It Now', [[100, 0.05, 'The colors look sharp again.']]], b: ['Clean It Next Week', [[55, 0.15, 'It held out.'], [45, -0.4, 'It smeared a whole order.']]] },
  ],
  arcade: [
    { text: 'A collector sells an old racing machine.', a: ['Buy It', [[60, 0.5, 'People came just for this machine.'], [40, -0.25, 'The screen went black after two hours.']]], b: ['Pass', [[100, 0.05, 'You saved the money.']]] },
    { text: 'Twenty children want to hold a birthday party.', a: ['Close for the Party', [[75, 0.4, 'The parents booked the next one as well.'], [25, -0.2, 'Two machines got soda on them.']]], b: ['Stay Open for All', [[60, 0.15, 'It was loud, but full.'], [40, -0.1, 'Regular players left because of the noise.']]] },
    { text: 'Players say the claw machine never gives a prize.', a: ['Make It Easier', [[70, 0.3, 'Everyone wanted to try again.'], [30, -0.15, 'It was empty by noon.']]], b: ['Leave It', [[50, 0.15, 'They keep trying.'], [50, -0.2, 'Nobody plays it anymore.']]] },
    { text: 'A team wants to hold a tournament.', a: ['Give a Big Prize', [[60, 0.6, 'Every machine was taken until midnight.'], [40, -0.2, 'Only eight players came.']]], b: ['Give a Small Prize', [[80, 0.15, 'It was a nice evening.'], [20, -0.05, 'Few people came.']]] },
    { text: 'The token machine gives two tokens for one.', a: ['Switch It Off', [[100, -0.05, 'It was repaired in an hour.']]], b: ['Say Nothing', [[45, 0.3, 'The place was full all day.'], [55, -0.35, 'It gave away half a day of income.']]] },
  ],
  studio: [
    { text: 'The lead actor asks for more money.', a: ['Pay It', [[70, 0.35, 'They gave their best performance.'], [30, -0.25, 'They were late every day.']]], b: ['Find Somebody New', [[50, 0.45, 'The new face became a star.'], [50, -0.35, 'Half of the film had to be shot again.']]] },
    { text: 'A storm is coming, and today\'s scene is outside.', a: ['Shoot in the Storm', [[55, 0.55, 'It is the best scene of the film.'], [45, -0.4, 'A camera got wet.']]], b: ['Wait a Day', [[100, -0.05, 'The sun was back the next morning.']]] },
    { text: 'The test audience doesn\'t like the ending.', a: ['Shoot a New One', [[70, 0.3, 'They stood up and clapped.'], [30, -0.25, 'They liked the first one better.']]], b: ['Keep It', [[45, 0.3, 'The critics loved it.'], [55, -0.2, 'The film sold fewer tickets.']]] },
    { text: 'A streaming service wants to buy your film early.', a: ['Sell It', [[100, 0.2, 'The money came the same day.']]], b: ['Show It in Theaters', [[50, 0.6, 'It was sold out for weeks.'], [50, -0.2, 'A bigger film started the same day.']]] },
    { text: 'The stunt team wants to try a bigger jump.', a: ['Let Them', [[65, 0.4, 'The trailer was watched everywhere.'], [35, -0.3, 'The car didn\'t survive it.']]], b: ['Keep It Safe', [[100, 0.08, 'The scene was done before lunch.']]] },
  ],
};
