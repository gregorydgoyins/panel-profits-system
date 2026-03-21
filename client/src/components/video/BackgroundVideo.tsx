import React from "react";
import { getBackgroundVideoURL } from "../../lib/backgroundEngine";

export default function BackgroundVideo() {
  const url = getBackgroundVideoURL();

  return (
    <video
      autoPlay
      muted
      loop
      playsInline
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        width: "100%",
        height: "100%",
        objectFit: "cover",
        zIndex: -1,
      }}
      src={url}
    />
  );
}
