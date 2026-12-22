"""Render one Greta's Space ad with Blender.

    Blender -b --factory-startup -P make_ad.py -- <game-id> [--out DIR] [--stills 1,4,7.5] [--samples N]

Without --stills it writes <game-id>.mp4 (with sound) and <game-id>.jpg (poster)
into --out. With --stills it writes PNG frames at those seconds, for checking.
"""
import glob
import importlib
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import adlib  # noqa: E402

# scenes_*.py first, then story_*.py: a 30 s story ad in a story file replaces
# the 15 s ad of the same game
for path in sorted(glob.glob(os.path.join(HERE, 'scenes_*.py'))) + sorted(glob.glob(os.path.join(HERE, 'story_*.py'))):
    importlib.import_module(os.path.splitext(os.path.basename(path))[0])

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
if not argv or argv[0] in ('-h', '--help'):
    print(__doc__)
    print('games:', ' '.join(sorted(adlib.REGISTRY)))
    sys.exit(0)

game = argv[0]
out = os.path.join(HERE, '..')
stills = None
samples = None
i = 1
while i < len(argv):
    if argv[i] == '--out':
        out = argv[i + 1]; i += 2
    elif argv[i] == '--stills':
        stills = [float(x) for x in argv[i + 1].split(',')]; i += 2
    elif argv[i] == '--samples':
        samples = int(argv[i + 1]); i += 2
    else:
        raise SystemExit('unknown argument: ' + argv[i])

if game not in adlib.REGISTRY:
    raise SystemExit('no ad called %r; games: %s' % (game, ' '.join(sorted(adlib.REGISTRY))))

adlib.render(game, out, mode='stills' if stills else 'video', frames=stills, samples=samples)
