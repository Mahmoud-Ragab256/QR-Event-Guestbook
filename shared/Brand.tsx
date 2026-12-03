import React from "react";
import { NotebookPen } from "lucide-react";
export function Brand() {
  return (
    <a className="brand" href="/" aria-label="GatherNote home">
      <span className="mark">
        <NotebookPen size={23} />
      </span>
      GatherNote
    </a>
  );
}
