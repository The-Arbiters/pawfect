"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { PawPrint } from "lucide-react";
import { getReportPhotoUrl } from "@/lib/api/community";

/** Fills its parent, which must be `relative` with a height. */
export default function ReportPhoto({ path, alt }: { path?: string; alt: string }) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (path) {
      getReportPhotoUrl(path)
        .then((next) => {
          if (active) setUrl(next);
        })
        .catch(() => {
          // The placeholder stays: a missing photo must not hide the report.
        });
    }
    return () => {
      active = false;
    };
  }, [path]);

  if (!url) {
    return (
      <div className="absolute inset-0 flex items-center justify-center bg-cream text-oxford/30">
        <PawPrint className="w-10 h-10" aria-hidden />
      </div>
    );
  }
  // Signed S3 URLs change every time, so the image optimizer cannot cache them.
  return <Image src={url} alt={alt} fill unoptimized className="object-cover" />;
}
