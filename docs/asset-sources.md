StayCompare travel imagery

- staycompare-paris-hero.jpg: original Paris hotel terrace illustration generated for StayCompare with OpenAI ImageGen, 2026-12-03.
- staycompare-destinations.jpg: original three-panel London, Paris, and Tokyo hotel scene illustration generated for StayCompare with OpenAI ImageGen, 2026-12-03.
- `frontend/public/images/hotels/hotel-1.jpg` through `hotel-32.jpg`: 32 distinct original illustrative hotel photographs generated with OpenAI ImageGen on 2026-12-04. The set depicts fictional heritage, boutique, modern bedroom, business, luxury resort, beach, tropical garden and mountain properties. Each contact-sheet tile was cropped and resized to 720 × 480 JPEG for local use.
- Homepage destination cards use eight distinct files from that local set (`hotel-1`, `3`, `7`, `10`, `15`, `20`, `25`, and `32`) as illustrative destination artwork.

No third-party imagery is used. Hotel card images are assigned deterministically by hotel index within the destination catalog, so the same canonical hotel gets the same image from both suppliers and the 15 hotels in any destination receive 15 different images. Hotel images lazy-load and fall back to the original local Paris hero artwork if an asset fails.

Typography fallback/source note: Playfair Display and DM Sans are requested from Google Fonts by the stylesheet; Georgia and system sans-serif stacks are fallbacks.
