import type { MetadataRoute } from "next";
import { topics } from "@/lib/quiz";

export default function sitemap(): MetadataRoute.Sitemap {
  const home = "https://genrank-brainwash.vercel.app";
  return [home + "/", ...topics.map(([key]) => home + "/quiz/" + key)].map(
    (url) => ({ url, changeFrequency: "weekly" }),
  );
}
