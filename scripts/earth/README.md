# Terra map data

Terra worlds read elevation live from Terrain Tiles on AWS (through the `/api/earth/tile` route, cached by Cloudflare and by the browser). Two small files ship with the game in `public/earth/`:

- `climate.bin`: Köppen-Geiger classes for 1991-2020 at 0.025 degrees, in 10-degree tiles that load on demand.
- `water.bin`: Natural Earth 1:10m rivers and lakes.

To rebuild them:

```
# Köppen-Geiger V2 (Beck et al. 2023, CC BY 4.0): koppen_geiger_tif.zip from figshare article 21789074
python3 scripts/earth/build-climate.py 1991_2020/koppen_geiger_0p00833333.tif public/earth/climate.bin

# Natural Earth (public domain)
python3 scripts/earth/build-water.py ne_10m_rivers_lake_centerlines.geojson ne_10m_lakes.geojson public/earth/water.bin
```

Both scripts need Python 3 with numpy and Pillow. Credits for every source are on the in-game Credits screen.
