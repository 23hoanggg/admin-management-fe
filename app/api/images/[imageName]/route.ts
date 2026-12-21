import path from "path";
import fs from "fs/promises";
import sharp from "sharp";

const IMAGES_DIR = path.join(process.cwd(), "storage", "images");

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ imageName: string }> },
) {
  const { imageName } = await params;

  if (imageName !== path.basename(imageName) || imageName.includes("..")) {
    return new Response("Invalid image name", { status: 400 });
  }

  try {
    const imagePath = path.join(IMAGES_DIR, imageName);
    await fs.access(imagePath);

    const image = await sharp(imagePath)
      .resize({ width: 1200 })
      .avif({ quality: 50 })
      .toBuffer();

    return new Response(new Uint8Array(image), {
      headers: {
        "Content-Type": "image/avif",
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch (error) {
    console.error("Image processing error:", error);
    return new Response("Image not found or processing error", { status: 404 });
  }
}
