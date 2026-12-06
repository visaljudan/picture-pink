import { roleAdmin, roleUser } from "../source.js";

export const getSeedUsers = (env = process.env) => {
  const adminPassword = env.SEED_ADMIN_PASSWORD || "Admin@123";
  const userPassword = env.SEED_USER_PASSWORD || "User@123";

  return [
    {
      name: "Rady Admin",
      email: "admin@picturepink.com",
      role: roleAdmin,
      password: adminPassword,
      profile_image:
        "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80",
    },
    {
      name: "Mina Park",
      email: "mina@picturepink.com",
      role: roleUser,
      password: userPassword,
      profile_image:
        "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=400&q=80",
    },
    {
      name: "Liam Chen",
      email: "liam@picturepink.com",
      role: roleUser,
      password: userPassword,
      profile_image:
        "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80",
    },
    {
      name: "Sora Tanaka",
      email: "sora@picturepink.com",
      role: roleUser,
      password: userPassword,
      profile_image:
        "https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=400&q=80",
    },
    {
      name: "Nadia Kim",
      email: "nadia@picturepink.com",
      role: roleUser,
      password: userPassword,
      profile_image:
        "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=400&q=80",
    },
  ];
};

export const SEED_POSTS = [
  {
    authorEmail: "mina@picturepink.com",
    title: "Blush Concrete Curves",
    description:
      "Minimal pastel architecture catching soft late-afternoon sun shadows across travertine walls.",
    status: "active",
    approve: "approved",
    image:
      "https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=1000&q=80",
  },
  {
    authorEmail: "liam@picturepink.com",
    title: "Rose Dawn Over the Ridge",
    description:
      "Quiet morning mist drifting across an alpine valley illuminated by soft pink first light.",
    status: "active",
    approve: "approved",
    image:
      "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1000&q=80",
  },
  {
    authorEmail: "sora@picturepink.com",
    title: "Sakura Courtyard Stillness",
    description:
      "Spring cherry blossoms framing a peaceful stone path in early morning Kyoto light.",
    status: "active",
    approve: "approved",
    image:
      "https://images.unsplash.com/photo-1522383225653-ed111181a951?auto=format&fit=crop&w=1000&q=80",
  },
  {
    authorEmail: "nadia@picturepink.com",
    title: "Velvet Neon After Rain",
    description:
      "Warm magenta streetlights shimmering across wet pavement during a quiet midnight walk.",
    status: "active",
    approve: "approved",
    image:
      "https://images.unsplash.com/photo-1519608487953-e999c86e7455?auto=format&fit=crop&w=1000&q=80",
  },
  {
    authorEmail: "admin@picturepink.com",
    title: "Pastel Horizon Study",
    description:
      "Cotton-candy dusk clouds reflected over calm coastal water with minimalist composition.",
    status: "active",
    approve: "approved",
    image:
      "https://images.unsplash.com/photo-1502082553048-f009c37129b9?auto=format&fit=crop&w=1000&q=80",
  },
  {
    authorEmail: "mina@picturepink.com",
    title: "Ceramic Still Life No. 04",
    description:
      "Hand-thrown stoneware vessels arranged in diffused window light with crisp negative space.",
    status: "active",
    approve: "approved",
    image:
      "https://images.unsplash.com/photo-1490750967868-88aa4486c946?auto=format&fit=crop&w=1000&q=80",
  },
  {
    authorEmail: "liam@picturepink.com",
    title: "Desert Rose Dunes",
    description:
      "Wind-carved sand ridges glowing in soft terracotta and rose tones just before sunset.",
    status: "active",
    approve: "approved",
    image:
      "https://images.unsplash.com/photo-1509316975850-ff9c5deb0cd9?auto=format&fit=crop&w=1000&q=80",
  },
  {
    authorEmail: "sora@picturepink.com",
    title: "Glasshouse Botanical Glow",
    description:
      "Delicate blush petals framed against architectural steel and sunlit conservatory glass.",
    status: "active",
    approve: "approved",
    image:
      "https://images.unsplash.com/photo-1462275646964-a0e3386b89fa?auto=format&fit=crop&w=1000&q=80",
  },
  {
    authorEmail: "nadia@picturepink.com",
    title: "Rooftop Twilight Silhouette",
    description:
      "Pending moderation sample: twilight pink sky stretching over minimalist city rooftops.",
    status: "active",
    approve: "pending",
    image:
      "https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?auto=format&fit=crop&w=1000&q=80",
  },
  {
    authorEmail: "mina@picturepink.com",
    title: "Soft Linen Shadows",
    description:
      "Pending moderation sample: warm sunlight filtering through sheer curtains onto pale plaster.",
    status: "active",
    approve: "pending",
    image:
      "https://images.unsplash.com/photo-1513519245088-0e12902e5a38?auto=format&fit=crop&w=1000&q=80",
  },
  {
    authorEmail: "liam@picturepink.com",
    title: "Overexposed Test Frame",
    description:
      "Unapproved sample post demonstrating the admin rejection archive workflow.",
    status: "active",
    approve: "unapproved",
    image:
      "https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=1000&q=80",
  },
  {
    authorEmail: "sora@picturepink.com",
    title: "Studio Archive Draft",
    description:
      "Hidden creator draft post (inactive) for testing personal account status filters.",
    status: "inactive",
    approve: "approved",
    image:
      "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1000&q=80",
  },
];

export const SEED_SAVES = [
  { userEmail: "mina@picturepink.com", postTitle: "Sakura Courtyard Stillness" },
  { userEmail: "mina@picturepink.com", postTitle: "Velvet Neon After Rain" },
  { userEmail: "liam@picturepink.com", postTitle: "Blush Concrete Curves" },
  { userEmail: "liam@picturepink.com", postTitle: "Glasshouse Botanical Glow" },
  { userEmail: "sora@picturepink.com", postTitle: "Desert Rose Dunes" },
  { userEmail: "admin@picturepink.com", postTitle: "Blush Concrete Curves" },
  { userEmail: "admin@picturepink.com", postTitle: "Ceramic Still Life No. 04" },
];

export const SEED_CONTACTS = [
  {
    name: "Elena Vance",
    email: "elena@studio-editorial.com",
    subject: "Featured Photographer Collaboration",
    message:
      "Hi Picture Pink team! We would love to submit a curated series of pastel architecture shots for your monthly showcase.",
  },
  {
    name: "Marcus Rivera",
    email: "marcus@lenscraft.io",
    subject: "High-Resolution Upload Limit",
    message:
      "Is there a plan to support 5MB high-res JPEGs for landscape photographers in the future?",
  },
  {
    name: "Chloe Lin",
    email: "chloe@minimalpress.co",
    subject: "Press & Editorial Feature",
    message:
      "We are writing a roundup of minimalist visual inspiration platforms and would love to feature Picture Pink.",
  },
  {
    name: "Hannah Brooks",
    email: "hannah.brooks@example.com",
    subject: "Compliments on the Redesign",
    message:
      "Love the clean dark mode gallery and quick-save flow—browsing photography feels super calm now!",
  },
];
