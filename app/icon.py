from pathlib import Path
from PIL import Image
import fitz
base=Path(__file__).parent
doc=fitz.open(str(base/'dual.svg'))
pix=doc[0].get_pixmap(matrix=fitz.Matrix(8,8),alpha=True)
img=Image.frombytes('RGBa',(pix.width,pix.height),pix.samples).convert('RGBA')
img.save(base/'dual.ico',sizes=[(i,i) for i in (16,20,24,32,40,48,64,96,128,256)])
img.resize((256,256),Image.Resampling.LANCZOS).save(base/'dual.png')