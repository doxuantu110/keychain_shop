import React from "react";

declare global {
  namespace JSX {
    interface IntrinsicElements {
      "model-viewer": React.DetailedHTMLProps<
        React.HTMLAttributes<HTMLElement> & {
          src?: string;
          "ios-src"?: string;
          alt?: string;
          ar?: boolean | string;
          "ar-modes"?: string;
          "ar-scale"?: string;
          "camera-controls"?: boolean | string;
          "auto-rotate"?: boolean | string;
          "shadow-intensity"?: string | number;
          "tone-mapping"?: string;
          "interaction-prompt"?: string;
          loading?: "auto" | "lazy" | "eager";
          poster?: string;
          "environment-image"?: string;
          exposure?: string | number;
        },
        HTMLElement
      >;
    }
  }
}

export {};
