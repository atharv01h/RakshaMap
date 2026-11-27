# Safety Methodology (`v1.0.0-explainable`)

Creator: **Atharv Hatwar** ([github.com/atharv01h](https://github.com/atharv01h))

Implemented in `src/lib/risk/engine.ts`.

## Key Rules

- **Separate Modes**: Women's Safety (`womens_safety`) and General Public Safety (`general_public_safety`) are scored independently. Environmental infrastructure (streetlights, footways, transit) is displayed separately and never mixed into crime totals.
- **No Fabrication / Missing Data = Grey**: If 0 verified records match the requested location and precision, `riskBand` is `"grey"` (`"Insufficient reliable data"`). A location is never marked `"green"` for having zero records.
- **Documented Risk Index (0–100)**: Combines official rate per lakh (or population-normalized count) weighted by severity, exponential recency decay (half-life 3.0 years), and source reliability.
- **Independent Confidence Score (0–1)**: Combines source reliability (`0.45`), recency × geographical precision (`0.35`), and multi-period coverage (`0.20`). If confidence < `0.35`, classification falls back to `"grey"`.
- **No Probability Claims**: Classifications describe historical documented records only and explicitly note underreporting and police registration bias.

