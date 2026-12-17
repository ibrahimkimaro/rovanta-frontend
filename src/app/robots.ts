import type { MetadataRoute } from "next";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://rovanta-kappa.vercel.app").replace(/\/+$/, "");

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/explore", "/cars/", "/fleet/", "/hire-driver", "/contact", "/legal"],
        disallow: [
          "/admin",
          "/owner",
          "/renter",
          "/driver",
          "/support",
          "/auth",
          "/api/",
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
