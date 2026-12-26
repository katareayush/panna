import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Panna Reader",
    short_name: "Panna",
    description: "Make reading a daily habit.",
    start_url: "/read",
    display: "standalone",
    background_color: "#fffaf2",
    theme_color: "#8c563b",
  };
}
