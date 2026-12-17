import type { MetadataRoute } from "next";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://rovanta-kappa.vercel.app").replace(/\/+$/, "");
const BACKEND_URL = (
  process.env.BACKEND_INTERNAL_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "https://revanta-backend.onrender.com"
).replace(/\/+$/, "");

interface SitemapVehicle {
  slug?: string;
  updated_at?: string;
  owner?: { username?: string };
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${SITE_URL}/`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 1.0,
    },
    {
      url: `${SITE_URL}/explore`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/hire-driver`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/contact`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${SITE_URL}/legal/protection`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: `${SITE_URL}/legal`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.6,
    },
  ];

  // Dynamically include live indexable vehicle listing URLs (/cars/{slug}) and public owner fleets (/fleet/{username})
  const dynamicRoutes: MetadataRoute.Sitemap = [];
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(`${BACKEND_URL}/api/vehicles`, {
      next: { revalidate: 3600 },
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (res.ok) {
      const vehicles = (await res.json()) as SitemapVehicle[];
      const seenOwners = new Set<string>();
      for (const v of Array.isArray(vehicles) ? vehicles : []) {
        if (v.slug) {
          dynamicRoutes.push({
            url: `${SITE_URL}/cars/${encodeURIComponent(v.slug)}`,
            lastModified: v.updated_at ? new Date(v.updated_at) : now,
            changeFrequency: "daily",
            priority: 0.8,
          });
        }
        const handle = v.owner?.username;
        if (handle && !seenOwners.has(handle)) {
          seenOwners.add(handle);
          dynamicRoutes.push({
            url: `${SITE_URL}/fleet/${encodeURIComponent(handle)}`,
            lastModified: now,
            changeFrequency: "weekly",
            priority: 0.7,
          });
        }
      }
    }
  } catch {
    // Return static routes cleanly if backend is cold-starting
  }

  return [...staticRoutes, ...dynamicRoutes];
}
