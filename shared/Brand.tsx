import React from "react";

export function Brand() {
  return (
    <a className="brand" href="/" aria-label="GatherNote home">
      <img
        className="mark"
        width={36}
        height={36}
        src="/gathernote.svg"
        alt=""
      />
      GatherNote
    </a>
  );
}
