# Outstanding: numbers not yet fully reconciled

The one list of what the app's ball-flight and yardage numbers still have open. Update it whenever an
item is settled or a new one turns up. Last updated 2026-12-24.

## A. Needs Mark's decision
1. **Pre-Shot terms Approach has no number for** keep their old size, sign corrected: flyer -5, side-hill
   +4 above / +2 below the feet, stinger +3, knockdown +8, high +2, flop +10. All presumed.
2. **Up/downhill stance at 10 / 20 yd** (Approach's figures, now on both pages) is a club-change estimate,
   the same for a wedge as for a long iron. Not derived from the flight.
3. **Driver panel "best"** is fixed at 12 degrees and the lowest spin; its own model keeps gaining to 16+.
4. **Stored apex heights** do not fit the stored launch and spin: the woods and long irons are stored at 90 ft where
   their launch and spin fly 120 to 150, and X at 69 ft where the flight gives about 45-50. The Lab scales its height
   to the stored number, so this shows there. Either the apexes or the launch and spin are off.

## B. Needs measuring (TrackMan or course)
5. **Crosswind drift.** No measured figures are published, only rules of thumb of 1 to 1.2 yd per mph. The
   model gives 1.3 (wedge) to 1.8 (driver). Check: a full 7-iron in a steady 10 mph crosswind should move ~15 yd.
6. **Driver in strong wind.** At 30 mph into, Ping's two published figures are -75 and -55 (model -60).
   Downwind the model is about 10% light on the driver.
7. **Part swings under ~70 yd in wind.** Distance change is a yard or two and its direction is not reliable;
   shown as 0 where the sign would be wrong. Their launch and spin are estimates.
8. **Part-swing rungs.** All but the S 9:00 are unmeasured; G 9:00 / 8:00 (76 / 50) are out of line with P and X.
   The Ladder Test measures them.
9. **7-iron Vert. Face 45** gives a launch near 30 against the stored 19.
10. **S wedge** Horiz. Face blank and path -5; **driver** Vert. Face 8 against a launch of 12.
11. **Stored spin and launch** for most clubs are estimates. They now decide each club's wind number, so
    measured ones improve the wind too.

## C. Known limits of the wind model
12. One steady wind for the whole flight (as TrackMan's tables): no gusts, no change with height, no shelter
    from trees. Head-height wind is usually about a third lighter than what the ball flies through.
13. Roll-out does not change with wind (into: steeper, less; down: shallower, more).
14. Dispersion does not widen into the wind (Ping: about 7% per 10 mph for a driver).
15. Short Game has no wind. Play, the round plan and the caddy book never will: Rule 4.3a.
16. Shot types on Pre-Shot: stinger and flop launch and spin are presumed.
17. Air density may still be a little strong around a mile up.

## D. Layout
18. Small buttons on Current Gamers; long Pre-Shot and App & Data pages; Sim Golf's old "Games tab" wording;
    a Ladder Test link from Approach.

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
