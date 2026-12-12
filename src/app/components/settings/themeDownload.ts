import { loadImage } from "../../../theme/background";
import { customImageKey, MAX_IMAGE_CHARS, type CustomTheme } from "../../../theme/themeFile";

export function download(text: string, fileName: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}

const read = (blob: Blob) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result as string);
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(blob);
});

/** The stored background image as a data URL, re-encoded smaller if it would not fit in a theme file. */
export async function imageDataUrl(key?: string): Promise<string | undefined> {
  const blob = await loadImage(key);
  if (!blob) return undefined;
  let url = await read(blob);
  for (let scale = 0.8; url.length > MAX_IMAGE_CHARS && scale > 0.2; scale -= 0.2) {
    const bitmap = await createImageBitmap(blob);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    url = canvas.toDataURL("image/webp", 0.75);
  }
  return url.length > MAX_IMAGE_CHARS ? undefined : url;
}

export async function downloadCustomTheme({ id, theme }: CustomTheme, fileName: string) {
  const needsImage = theme.background.type === "image";
  const image = needsImage ? await imageDataUrl(customImageKey(id)) : undefined;
  const background = needsImage && !image ? { type: "none", blur: 0, dim: 0 } : theme.background;
  download(JSON.stringify({ ...theme, background, ...(image ? { image } : {}) }, null, 2), fileName);
}
