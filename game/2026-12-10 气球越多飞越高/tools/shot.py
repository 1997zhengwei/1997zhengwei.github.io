# copy a browser-pane screenshot into tools/shots/, cropping the pane's black margin
import sys
from PIL import Image
src, name = sys.argv[1], sys.argv[2]
im = Image.open(src).convert('RGB')
w, h = im.size
px = im.load()
def blackcol(x):
    return all(sum(px[x, y]) < 60 for y in range(0, h, 17))
def blackrow(y):
    return all(sum(px[x, y]) < 60 for x in range(0, w, 17))
right = w
while right > 1 and blackcol(right - 1):
    right -= 1
bottom = h
while bottom > 1 and blackrow(bottom - 1):
    bottom -= 1
im.crop((0, 0, right, bottom)).save(f'tools/shots/{name}.jpg', quality=88)
print(name, right, bottom)
