// Sentiment header (as the app, owner, 2026-11-30): the action row's shortening steps, as a rule on its own so it can be
// tested. 0: everything. 1: Re-analyze without "· paid run". 2: also the engine filter as a dropdown.
// wrapped: the row has dropped under the title (SentimentPage.jsx useHeaderFit measures it). A step is only undone by a
// change of the header's width, which starts again from 0.
export const HEADER_FIT_STEPS = 2
export const nextHeaderFit = (fit, wrapped) => (wrapped && fit < HEADER_FIT_STEPS ? fit + 1 : fit)
