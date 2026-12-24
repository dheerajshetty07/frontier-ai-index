"use client";
import { useEffect, useState } from "react";
import { date } from "@/lib/format";

/** Relative time, worked out in the reader's browser because pages are prebuilt. */
export function Ago({ iso }: { iso: string }) {
  const [text, setText] = useState(`on ${date(iso)}`);
  useEffect(() => {
    const update = () => {
      const min = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
      const [n, unit] = min < 60 ? [min, "minute"] : min < 2880 ? [Math.round(min / 60), "hour"] : [Math.round(min / 1440), "day"];
      setText(min < 2 ? "just now" : `${n} ${unit}${n === 1 ? "" : "s"} ago`);
    };
    update();
    const t = setInterval(update, 60000);
    return () => clearInterval(t);
  }, [iso]);
  return <time dateTime={iso} title={new Date(iso).toUTCString()}>{text}</time>;
}
