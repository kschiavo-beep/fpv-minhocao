# Réveillon na Paulista (second map)

Built on top of `minhocao.html` (the Minhocão page): same engine, different data blocks plus a small module.

| file | what it does |
|---|---|
| `osm_buildings.csv` | OpenStreetMap buildings around Praça do Ciclista as boxes (u = along the avenue, v = across, metres) |
| `build_paulista.py` | makes the map data: ground types (asphalt, sidewalk, red bike lane, crosswalks), buildings, collision grid, trees, crowd, fireworks area → `paulista_data.json` |
| `paulista_module.js` | stage, LED panels (text in the game's bitmap font), video towers, stadium posts, street lamps, crowd, night sky, searchlights and fireworks |
| `make_paulista_html.py` | writes `paulista.html` from `minhocao.html` (night lighting, lit windows, no balloons, physics scaled to the map) and adds the map button to both pages |

    python build_paulista.py osm_buildings.csv paulista_data.json
    python make_paulista_html.py ../.. paulista_data.json paulista_module.js

Run `make_paulista_html.py` on a clean `minhocao.html` (it adds the map button to it). Environment variables for
`build_paulista.py`: `ESCALA` (world scale, default 2), `ALTURA` (extra building height, default 1.5), `PESSOAS`
(crowd size, default 9000).
