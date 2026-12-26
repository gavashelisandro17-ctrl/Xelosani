"""კაბინის ინტერიერები: python interior.py W H SPP OUTDIR [wall-floor,...]"""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from kit import *
W, H, SPP, OUT = *map(int, sys.argv[1:4]), sys.argv[4]
def walls(k):
    bz = lambda n, r=.24: metal(n, 'a88356', r); bt = lambda: metal('bt', 'c39a66', .12, None)
    return dict(
        steel=lambda: dict(),
        white=lambda: dict(wall=plain('lac', 'eef0ee', .12, coat=.6), cop=metal('cop', 'b9bbbc', .2)),
        oak=lambda: dict(wall=wood('oakw', 'a37c50', 'c09a6b', 'd8b78a'), trim=metal('blk', '35373a', .3, None), cop=metal('blkc', '3a3c3f', .28), front=metal('dkd', '55585b', .3)),
        bronze=lambda: dict(wall=bz('bzw', .27), trim=bt(), cop=bz('bzc', .18), front=bz('bzw', .27)))[k]()
def floors(k):
    return dict(granite=lambda: stone('granite', '3a3b3d', '232426', '77797b', 2.2, .14), terrazzo=lambda: terrazzo('tz', 'd4cfc4', ['8d8578', 'efece6', '5d5a55', 'b79f80', 'dcd6ca'], .14), wood=lambda: planks('pf', '9b7048', 'b18555', '8a6a4c'))[k]()
todo = sys.argv[5].split(',') if len(sys.argv) > 5 else [f'{a}-{b}' for a in ('steel', 'white', 'oak', 'bronze') for b in ('granite', 'terrazzo', 'wood')]
for t in todo:
    a, b = t.split('-'); reset(); P = pal(floor=floors(b), **walls(a)); w, d, dw = 1.35, 1.4, .9
    if a == 'bronze': P.update(door=P['wall'], door2=P['wall'])
    cabin(P, w, d, 2.3, dw, dict(mirror='full', ceil='spots', panels=3, back=3, floors=9, lit='5', grid=(2, 2), warm='fff0dc', light=1.25))
    # კაბინას შიგნიდან ვხედავთ: წინა კედელი კამერის უკანაა, ღიობიდან ფოიეს სინათლე შემოდის
    box(plain('lb', 'd9d5cc', .8), -3, 3, -4, -3.9, 0, 3, 0); box(plain('lf', 'b9b3a8', .3), -3, 3, -4, 0, -.03, 0, 0); area((0, -2.4, 2.7), (0, -.4, 1), 2.4, 60, (1, .95, .88))
    world('lobby', .4, 1); setup(W, H, SPP, .25); camera((-.34, .02, 1.45), (.22, 1.56, 1.45), 15.5, (0, -.12)); shoot(f'{OUT}/{t}.png')
