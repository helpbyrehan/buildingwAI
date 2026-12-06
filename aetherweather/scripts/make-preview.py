"""Rebuild a single-file preview with the local renderer and textures embedded."""
from pathlib import Path
import base64
import json
root = Path(__file__).resolve().parents[1]
html = (root / 'index.html').read_text()
html = html.replace('<link rel="stylesheet" href="styles.css">', '<style>' + (root / 'styles.css').read_text() + '</style>')
assets = {}
for key, name, mime in [('day', 'earth-day.jpg', 'image/jpeg'), ('night', 'earth-night.png', 'image/png'), ('clouds', 'earth-clouds.png', 'image/png')]:
    assets[key] = 'data:' + mime + ';base64,' + base64.b64encode((root / 'assets' / name).read_bytes()).decode()
html = html.replace('  <script defer src="vendor/three.min.js"></script>', '')
for name in ['config.js', 'weather-core.js', 'globe.js', 'app.js']:
    html = html.replace(f'  <script defer src="{name}"></script>', '')
scripts = '<script>\n' + (root / 'vendor/three.min.js').read_text() + '\n</script>'
scripts += '<script>window.AETHER_ASSETS=' + json.dumps(assets) + ';</script>'
for name in ['config.js', 'weather-core.js', 'globe.js', 'app.js']:
    scripts += '<script>\n' + (root / name).read_text() + '\n</script>'
html = html.replace('</body>', scripts + '\n</body>')
favicon = 'data:image/svg+xml;base64,' + base64.b64encode((root / 'assets/favicon.svg').read_bytes()).decode()
html = html.replace('assets/favicon.svg', favicon)
(root / 'AetherWeather-preview.html').write_text(html)
print('Standalone preview rebuilt. Weather still requires an internet connection.')
