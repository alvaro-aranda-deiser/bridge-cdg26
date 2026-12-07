/**
 * The DISC point system, shared by backend and Custom UI. Everybody gets the same points to share out: Bridge
 * measures how someone behaves, not how capable they are, so nobody can score higher than anybody else.
 *
 * Twelve traits (three per colour), each from {@link MIN_TRAIT_POINTS} to {@link MAX_TRAIT_POINTS}, always add up
 * to {@link TOTAL_POINTS}. A colour's score is the sum of its three traits (3 to 99). An undefined profile sits in
 * the middle, about 17 per trait and 50 per colour, and no one can be high in all four colours.
 */
export const MIN_TRAIT_POINTS = 1;
export const MAX_TRAIT_POINTS = 33;
/** Roughly half of the 396 points the twelve traits could hold at most. */
export const TOTAL_POINTS = 200;
