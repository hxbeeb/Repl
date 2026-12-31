"use client";

import { useState } from "react";

const TINTS = ["#CFE8D5", "#FFD9C7", "#CFE3F5", "#FFE7A8", "#E5D8F0", "#F0DDC8"];

/** Screenshot of the project, or a coloured tile with its initial while there is none. */
export function ProjectCover({ id, name }: { id: string; name: string }) {
  const [photo, setPhoto] = useState<"wide" | "phone" | null>(null);
  const hash = [...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);
  return (
    <span className="cover" data-photo={photo ?? undefined} style={{ background: TINTS[hash % TINTS.length] }} aria-hidden="true">
      {(name.trim()[0] ?? "?").toUpperCase()}
      {/* next/image fetches without the visitor's cookies, and these pictures are private. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`/api/projects/${encodeURIComponent(id)}/image`}
        alt=""
        loading="lazy"
        onLoad={(e) => setPhoto(e.currentTarget.naturalHeight > e.currentTarget.naturalWidth ? "phone" : "wide")}
      />
    </span>
  );
}
