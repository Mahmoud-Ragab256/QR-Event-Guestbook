import React, { useState } from "react";
export async function preparePhoto(file: File) {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 16 * 1024 * 1024
  )
    throw Error("Choose JPEG, PNG or WebP photos under 16 MB each.");
  const image = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 1200 / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    canvas
      .getContext("2d")!
      .drawImage(image, 0, 0, canvas.width, canvas.height);
    const data = canvas.toDataURL("image/jpeg", 0.7).split(",")[1];
    if (data.length > 520000)
      throw Error("This photo is too detailed. Choose a smaller version.");
    return data;
  } finally {
    image.close();
  }
}
export function Photos({ id, count }: { id: string; count: number }) {
  const [all, setAll] = useState(false);
  if (!count) return null;
  return (
    <div className="album">
      <div className={all ? "gallery" : "photoStack"}>
        {Array.from({ length: all ? count : Math.min(3, count) }, (_, i) => (
          <img
            key={i}
            loading="lazy"
            src={"/api/memories/" + id + "/photos/" + i}
            alt={"Memory photo " + (i + 1) + " of " + count}
            style={{ "--i": i, zIndex: count - i } as React.CSSProperties}
          />
        ))}
      </div>
      {count > 1 && (
        <button onClick={() => setAll(!all)}>
          {all ? "Close gallery" : "View all " + count + " photos"}
        </button>
      )}
    </div>
  );
}
