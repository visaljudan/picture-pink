import { Link } from "react-router-dom";
import { BiCamera, BiCheckShield, BiCodeAlt, BiEnvelope, BiImages, BiLinkExternal } from "react-icons/bi";
import { useUsersHook } from "../hooks/useUsers";
import { LogoMark } from "../components/Logo";
import MainLayout from "../layouts/MainLayout";
import { developerCredit } from "../config/site";

const AboutPage = () => {
  const { users, loading } = useUsersHook();
  const adminUsers = users.filter((user) => user?.role === "Admin");
  const radyAccount =
    adminUsers.find((admin) =>
      String(admin?.name || "").toLowerCase().includes("rady")
    ) || adminUsers[0];

  const pillars = [
    {
      Icon: BiImages,
      title: "Curated Gallery",
      description:
        "Every featured photo on Picture Pink is reviewed and curated under Rady's quality guidelines.",
    },
    {
      Icon: BiCheckShield,
      title: "Safe Community",
      description:
        "Active moderation and clear approval standards keep the gallery inspiring and welcoming.",
    },
    {
      Icon: BiCamera,
      title: "Creator First",
      description:
        "Built so photographers and artists can share visual stories without clutter or distractions.",
    },
  ];

  return (
    <MainLayout page="about">
      <div className="w-full space-y-6">
        {/* Brand hero */}
        <div className="rounded-3xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#14141A] p-6 sm:p-10 text-center space-y-5">
          <div className="flex justify-center">
            <div className="inline-flex items-center gap-3 px-4 py-2 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-zinc-50 dark:bg-[#0B0B0F] shadow-sm">
              <LogoMark className="h-10 w-10" />
              <div className="text-left leading-tight">
                <p className="text-base font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
                  Picture{" "}
                  <span className="bg-gradient-to-r from-rose-500 to-pink-600 bg-clip-text text-transparent">
                    Pink
                  </span>
                </p>
                <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                  Managed by Rady
                </p>
              </div>
            </div>
          </div>

          <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold bg-pink-500/10 text-pink-600 dark:text-pink-400">
            About Us
          </span>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
            Visual storytelling, managed by Rady.
          </h1>
          <div className="max-w-3xl mx-auto space-y-3">
            <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400 leading-relaxed">
              Welcome to Picture Pink—a curated photography and visual art
              platform independently managed by{" "}
              <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                Rady
              </span>
              . Our mission is to bring photographers, artists, and visual
              enthusiasts together to discover, save, and share inspiring imagery.
            </p>
            <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400 leading-relaxed">
              From quiet landscapes and studio portraits to minimal abstract art,
              every submission is thoughtfully managed via Rady to keep the focus
              where it belongs—on the photography.
            </p>
          </div>
        </div>

        {/* Management pillars */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {pillars.map(({ Icon, title, description }) => (
            <div
              key={title}
              className="rounded-3xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#14141A] p-6 space-y-2.5"
            >
              <div className="h-10 w-10 rounded-xl bg-pink-500/10 text-pink-600 dark:text-pink-400 flex items-center justify-center text-xl">
                <Icon />
              </div>
              <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                {title}
              </h2>
              <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                {description}
              </p>
            </div>
          ))}
        </div>

        {/* Managed by Rady card */}
        <div className="rounded-3xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#14141A] p-8 sm:p-10 text-center space-y-6">
          <div className="space-y-1">
            <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-pink-500/10 text-pink-600 dark:text-pink-400">
              Platform Management
            </span>
            <h2 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
              Managed by Rady
            </h2>
          </div>

          {loading ? (
            <p className="text-sm text-zinc-500">Loading manager profile...</p>
          ) : (
            <div className="flex flex-col items-center gap-3">
              {radyAccount?.profile_image ? (
                <img
                  src={radyAccount.profile_image}
                  alt={radyAccount.name || "Rady"}
                  className="w-24 h-24 object-cover rounded-full ring-4 ring-pink-500/20"
                />
              ) : (
                <LogoMark className="h-20 w-20 rounded-2xl shadow-md" />
              )}
              <div className="space-y-1">
                <p className="font-bold text-lg text-zinc-900 dark:text-zinc-100">
                  {radyAccount?.name || "Rady"}
                </p>
                <p className="text-xs font-medium text-pink-600 dark:text-pink-400">
                  Founder &amp; Manager &middot; Picture Pink
                </p>
                <p className="text-sm text-zinc-500 dark:text-zinc-400 max-w-xl mx-auto pt-1 leading-relaxed">
                  Overseeing platform curation, community approvals, and product
                  direction for Picture Pink.
                </p>
              </div>
              <Link
                to="/contact"
                className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-rose-500 to-pink-600 text-white text-sm font-semibold px-5 py-2.5 shadow-sm hover:opacity-95 transition"
              >
                <BiEnvelope className="text-base" />
                <span>Contact Rady</span>
              </Link>
            </div>
          )}
        </div>

        {/* Developer Credit */}
        <div className="rounded-3xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#14141A] p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-4 text-center sm:text-left">
            <div className="h-11 w-11 rounded-2xl bg-pink-500/10 text-pink-600 dark:text-pink-400 flex items-center justify-center text-xl shrink-0">
              <BiCodeAlt />
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Developer Credit
              </p>
              <p className="text-base font-bold text-zinc-900 dark:text-zinc-100">
                Built &amp; Developed by {developerCredit.name}
              </p>
            </div>
          </div>

          <a
            href={developerCredit.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200/80 dark:border-zinc-800 bg-zinc-50 dark:bg-[#0B0B0F] px-4 py-2 text-xs font-semibold text-zinc-800 dark:text-zinc-200 hover:border-pink-400 hover:text-pink-600 dark:hover:text-pink-400 transition"
          >
            <span>View Portfolio</span>
            <BiLinkExternal className="text-sm" />
          </a>
        </div>
      </div>
    </MainLayout>
  );
};

export default AboutPage;
