"""把产品截图（PNG）压缩成详情页用的两档 WebP。

用法：
    python scripts/media/prepare-product-media.py <slug> <源图1> [<源图2> ...]

每张源图生成：
    apps/portal-web/public/images/products/<slug>/<源文件名>.webp      宽 ≤ 1600，放大查看
    apps/portal-web/public/images/products/<slug>/<源文件名>-800.webp  宽 ≤ 800，缩略图
并打印宽高，填进 apps/portal-web/src/features/product/media.ts。

需要 Pillow（pip install pillow）。
"""
import pathlib
import sys

from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parents[2]
PUBLIC = ROOT / 'apps' / 'portal-web' / 'public' / 'images' / 'products'


def save(img: Image.Image, width: int, path: pathlib.Path) -> tuple[int, int]:
    if img.width > width:
        img = img.resize((width, round(img.height * width / img.width)), Image.LANCZOS)
    img.save(path, 'WEBP', quality=82, method=6)
    return img.size


def main() -> None:
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    slug, sources = sys.argv[1], sys.argv[2:]
    out_dir = PUBLIC / slug
    out_dir.mkdir(parents=True, exist_ok=True)
    for src in map(pathlib.Path, sources):
        img = Image.open(src).convert('RGB')
        name = src.stem
        w, h = save(img, 1600, out_dir / f'{name}.webp')
        save(img, 800, out_dir / f'{name}-800.webp')
        kb = (out_dir / f'{name}.webp').stat().st_size // 1024
        kb_thumb = (out_dir / f'{name}-800.webp').stat().st_size // 1024
        print(f"images/products/{slug}/{name}\t{w}x{h}\t{kb} KB / {kb_thumb} KB")


if __name__ == '__main__':
    main()
