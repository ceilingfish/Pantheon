export const MAX_PICTURES = 3;

const MAX_SIDE = 1024;

/**
 * Turns any picture the browser can open into a small JPEG. Redrawing it also
 * drops hidden details such as where a photo was taken.
 */
export async function shrinkPicture(file: File) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Can't draw pictures");
  // JPEGs have no transparency, which would otherwise turn black.
  context.fillStyle = "white";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.85),
  );
  if (!blob) throw new Error("Can't save the picture");
  return new File([blob], "picture.jpg", { type: "image/jpeg" });
}
