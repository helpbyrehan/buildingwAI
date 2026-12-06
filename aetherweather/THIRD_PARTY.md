# Sources and attribution

- **Open-Meteo weather:** https://open-meteo.com/ — weather data under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Documentation: https://open-meteo.com/en/docs. Free hosted API is for noncommercial use within its limits; consult https://open-meteo.com/en/terms before commercial use. “Live” in this interface means the latest model estimate fetched, not a live station observation. We round temperatures, convert display units, and summarize weather codes.
- **Place search:** Open-Meteo Geocoding, https://open-meteo.com/en/docs/geocoding-api, using GeoNames place data, https://www.geonames.org/, CC BY. Place labels are formatted for display.
- **Three.js 0.160.1:** https://github.com/mrdoob/three.js, MIT. Bundled unmodified in `vendor/three.min.js`; license in `vendor/THREE-LICENSE.txt`.
- **Earth images:** bundled unchanged from the Three.js r160 example collection, https://github.com/mrdoob/three.js/tree/r160/examples/textures/planets : `earth_atmos_2048.jpg`, `earth_lights_2048.png`, `earth_clouds_1024.png`. Earth imagery originates from NASA Blue Marble / Earth at Night composites; these are historical/static textures, not today's imagery. NASA imagery policy: https://www.nasa.gov/nasa-brand-center/images-and-media/. Collection files are distributed in the MIT-licensed Three.js repository. Retain the collection attribution and bundled license when redistributing. NASA does not endorse this project.
- **Design inspiration:** AetherWeather's user-selected navy/mint pixel concept; World Monitor layer-control pattern; https://earth.nullschool.net/ particle visualization. No World Monitor or Nullschool code, live grids, branding, or data are copied. Wind, heat, and rain are original illustrative simulations.
- Interface, weather icons, solar calculation implementation, and simulation code are original project code under the root MIT license. The solar calculation approximates the fractional-year formula described by NOAA: https://gml.noaa.gov/grad/solcalc/solareqns.PDF.

Texture URLs used for the downloaded files:

- https://raw.githubusercontent.com/mrdoob/three.js/r160/examples/textures/planets/earth_atmos_2048.jpg
- https://raw.githubusercontent.com/mrdoob/three.js/r160/examples/textures/planets/earth_lights_2048.png
- https://raw.githubusercontent.com/mrdoob/three.js/r160/examples/textures/planets/earth_clouds_1024.png

External providers have their own privacy and service terms. No credentials, analytics, external fonts, or user accounts are required by this starter.
