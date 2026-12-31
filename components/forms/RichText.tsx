"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import "react-quill-new/dist/quill.snow.css";

const ReactQuill = dynamic(() => import("react-quill-new"), { ssr: false });

const MODULES = {
  toolbar: [
    [{ header: [1, 2, 3, false] }],
    ["bold", "italic", "underline"],
    [{ list: "ordered" }, { list: "bullet" }],
    ["link", "blockquote"],
    ["clean"],
  ],
};

type Props = {
  value: string | null;
  onChange: (html: string) => void;
  placeholder?: string;
  disabled?: boolean;
};

/** The editor writes every space as &nbsp;, which would stop the published text from wrapping. */
const clean = (html: string) => (html === "<p><br></p>" ? "" : html.replaceAll("&nbsp;", " "));

export function RichText({ value, onChange, placeholder, disabled }: Props) {
  // The editor resets its cursor when it gets back anything but its own HTML, so keep that.
  const [raw, setRaw] = useState("");
  const current = value ?? "";
  return (
    <ReactQuill
      theme="snow"
      className="rich-text bg-background"
      value={current === clean(raw) ? raw : current}
      onChange={(html, _delta, source) => {
        // The editor also reports its own clean-up while it loads; that isn't an edit.
        if (source !== "user") return;
        setRaw(html);
        onChange(clean(html));
      }}
      placeholder={placeholder}
      modules={MODULES}
      readOnly={disabled}
    />
  );
}
