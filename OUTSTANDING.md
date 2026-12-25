# Outstanding: numbers not yet fully reconciled

The one list of what the app's ball-flight and yardage numbers still have open. Update it whenever an
item is settled or a new one turns up. Last updated 2026-12-25.

## A. Needs Mark's decision
1. **Shot types** (stinger, knockdown, flop): the launch and spin are presumed, and the distance follows from them.
2. **Sand and bare lies**: bunker 8, hardpan 4 (and sitting down 8, plugged 12 in sand) are still one presumed size at
   150, in proportion to the shot. Their lower spin is not counted. The rough is now a range instead (item 16).

## B. Needs measuring (TrackMan or course)
3. **Crosswind drift.** No measured figures are published, only rules of thumb of 1 to 1.2 yd per mph. The
   model gives 1.3 (wedge) to 1.8 (driver). Check: a full 7-iron in a steady 10 mph crosswind should move ~15 yd.
4. **Driver in strong wind.** At 30 mph into, Ping's two published figures are -75 and -55 (model -60).
   Downwind the model is about 10% light on the driver.
5. **Part swings under ~70 yd in wind.** Distance change is a yard or two and its direction is not reliable;
   shown as 0 where the sign would be wrong. Their launch and spin are estimates.
6. **Part-swing rungs.** All but the S 9:00 are unmeasured; G 9:00 / 8:00 (76 / 50) are out of line with P and X.
   The Ladder Test measures them.
7. **Stock ball speed, launch, spin, apex and Vert. Face** are worked back from carry, not measured (marked fitted). Driver
   attack 3 up is what its launch and spin imply. A TrackMan import replaces them, and sharpens the wind numbers too.
8. **S wedge** Horiz. Face blank and path -5.
9. **Woods' roll** (25 / 20 / 15 yd) needs a firm fairway: the Lab's own estimate, a green's, is 10 / 7 / 6.

## C. Known limits of the wind model
10. One steady wind for the whole flight (as TrackMan's tables): no gusts, no change with height, no shelter
    from trees. Head-height wind is usually about a third lighter than what the ball flies through.
11. The roll part of every number is the Lab's green estimate from landing angle and spin, not measured.
12. Dispersion does not widen into the wind (Ping: about 7% per 10 mph for a driver).
13. Short Game has no wind. Play, the round plan and the caddy book never will: Rule 4.3a.
14. Slope assumes you swing with the hill. Ball below the feet is counted at half of ball above (presumed).
15. Air density may still be a little strong around a mile up.
16. **The rough's ranges are presumed** until enough shots are logged from it: ball speed and spin per lie, the 50/40/10
    split between sitting up, down and buried, and 20% more left-right spread. Buried 7-iron and 5-iron run 2 to 4 yd
    shorter at the short end than the figures Mark approved. Only finished rounds count, and the lie is not recorded in
    Play, so his own shots move all three lies together.

## Settled
- 2026-12-24 Approach options match the Distance Matrix. Air density 0.65 -> 0.50. Curve 0.62 -> 0.43.
- 2026-12-24 Wind from the flight model on Approach and Pre-Shot (was 1% / 0.5% / 2 yd per mph): 32 published
  figures, mean error 2.7 yd, tested in trajectory_validation.mjs.
- 2026-12-24 Elevation from the same flight on both pages, club by club (Pre-Shot downhill was 2/3 of uphill).
- 2026-12-24 Pre-Shot lie, stance and shot type were backwards (heavy rough gave less club). Signs fixed; lie and
  up/downhill stance read Approach's tables. Tested in trajectory_validation.mjs.
- 2026-12-24 One flight model. The D-Plane Lab now flies the same ball as the rest of the app (its own was up to
  ~14 yd longer on the long clubs and landed 3-4 degrees shallower). Curve added to the main model and fitted to
  TrackMan's published figures; tested.
- 2026-12-24 Driver panel "best" rebuilt: searched for at your ball speed and attack, along launch and spin a driver
  can produce; matches TrackMan's optimizer within 0.8 degrees and 190 rpm on six rows. Tested.
- 2026-12-24 Stock shots worked back from Mark's carries and totals: launch, spin and ball speed now fly each club its
  carry and peak at 93-106 ft from driver to P (woods and hybrids had been flying 113-133). Model height corrected
  for its 9% over-read against TrackMan. 7-iron face fixed (was 45, 13 yd right). Tested.
- 2026-12-24 7-iron Vert. Face stays 28: Mark confirmed his 35 was an estimate.
- 2026-12-25 Slope, lie and shot type from the flight model, with wind and elevation in the same flight (were flat
  yards: a hill 10 or 20 for every club). Approach takes the slope in degrees; Pre-Shot's dial edge is 10 degrees. Ball
  above or below the feet starts and curves by geometry. Roll counted. Both pages tested to agree. The strategy
  engine's rough and sand cost is in proportion to the shot too.
- 2026-12-25 High shot set to 3.5 degrees above stock, about one more club (Mark). It was a third more launch.
- 2026-12-25 Shape Nine judges low, stock and high by launch angle, 2 degrees either side of stock (was 12% of height).
- 2026-12-25 Layout: long cards on Pre-Shot and App & Data fold to one line that says what is set (ui/fold.js), Backup and
  Restore first on App & Data, buttons at least 38 px on Your Clubs, Pre-Shot and App & Data, a Ladder Test link under
  Approach's Distance Matrix, and the old "Games tab" wording gone.
- 2026-12-25 G, S and X stay at 82, 72 and 44 ft: Mark is happy with lower wedge apexes.
- 2026-12-25 The rough is a range, not a yardage (Mark; physics/rough.js): sitting up, sitting down, buried or not sure,
  each a spread of ball speeds and spins that is flown. Approach and Pre-Shot pick the club for the middle and show short
  and long; a flyer is the long end. The strategy engine's pattern from the rough is lopsided short, and it may aim up to
  12 yd past the middle of the green when that saves 0.03 strokes or more. Replaced rough 6, sitting down 8, buried 12
  and the separate flyer. Tested.
