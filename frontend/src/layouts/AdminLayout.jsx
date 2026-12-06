import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  BiHome,
  BiUser,
  BiBook,
  BiBookAdd,
  BiBookContent,
  BiCategory,
  BiLogOut,
  BiMailSend,
  BiMoon,
  BiSun,
} from "react-icons/bi";
import Logo from "../components/Logo";
import { useDispatch, useSelector } from "react-redux";
import { performSignOut } from "../api/auth";
import { useSharedPosts } from "../context/posts";
import { useTheme } from "../context/theme";
import { PAGE_CONTAINER_CLASS } from "./layoutConstants";

const AdminLayout = ({ children, page }) => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { currentUser } = useSelector((state) => state.user);
  const user = currentUser?.data;
  const { posts = [] } = useSharedPosts() || {};
  const { theme, toggleTheme } = useTheme();
  const [signingOut, setSigningOut] = useState(false);

  const pendingPosts = posts.filter(
    (post) => post?.approve === "pending"
  ).length;

  const handleSignOut = async (e) => {
    e.preventDefault();
    setSigningOut(true);
    await performSignOut(dispatch, navigate);
  };

  const navItems = [
    { key: "dashboard", to: "/admin/dashboard", label: "Dashboard", Icon: BiHome },
    { key: "users", to: "/admin/users", label: "Users", Icon: BiUser },
    { key: "posts", to: "/admin/posts", label: "Approved Posts", Icon: BiBook },
    {
      key: "request-posts",
      to: "/admin/request-posts",
      label: "Pending Review",
      Icon: BiBookContent,
      badge: pendingPosts,
    },
    {
      key: "unapproved-posts",
      to: "/admin/unapproved-posts",
      label: "Unapproved",
      Icon: BiBookContent,
    },
    {
      key: "create-post",
      to: "/admin/create-post",
      label: "Create Post",
      Icon: BiBookAdd,
    },
    {
      key: "categories",
      to: "/admin/categories",
      label: "Categories",
      Icon: BiCategory,
    },
    { key: "contacts", to: "/admin/contacts", label: "Contacts", Icon: BiMailSend },
  ];

  const navLinkClass = (key) =>
    `flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium transition whitespace-nowrap ${
      page === key
        ? "bg-pink-500/10 text-pink-600 dark:text-pink-400"
        : "text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800/70 hover:text-zinc-900 dark:hover:text-zinc-100"
    }`;

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFB] dark:bg-[#0B0B0F] text-zinc-900 dark:text-zinc-100 transition-colors duration-200">
      <header className="sticky top-0 z-30 border-b border-zinc-200/80 dark:border-zinc-800/80 bg-white/80 dark:bg-[#0B0B0F]/80 backdrop-blur-md">
        <div className={`${PAGE_CONTAINER_CLASS} h-16 flex justify-between items-center gap-4`}>
          <div className="flex items-center gap-3">
            <Logo />
            <span className="hidden sm:inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold bg-pink-500/10 text-pink-600 dark:text-pink-400">
              Studio
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              onClick={toggleTheme}
              className="h-9 w-9 rounded-full border border-zinc-200/80 dark:border-zinc-800 flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
            >
              {theme === "dark" ? <BiSun className="text-lg" /> : <BiMoon className="text-lg" />}
            </button>

            <Link
              to="/account"
              className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-zinc-200/80 dark:border-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
            >
              <span>{user?.name || "Admin"}</span>
            </Link>

            <button
              type="button"
              disabled={signingOut}
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-950/60 transition disabled:opacity-50"
            >
              <BiLogOut />
              <span>{signingOut ? "Signing out..." : "Sign Out"}</span>
            </button>
          </div>
        </div>

        {/* Mobile horizontal admin nav */}
        <nav
          aria-label="Mobile admin navigation"
          className={`flex lg:hidden items-center gap-1.5 ${PAGE_CONTAINER_CLASS} pb-3 overflow-x-auto`}
        >
          {navItems.map(({ key, to, label, badge }) => (
            <Link key={key} to={to} className={navLinkClass(key)}>
              <span>{label}</span>
              {badge > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-pink-600 text-white">
                  {badge}
                </span>
              )}
            </Link>
          ))}
        </nav>
      </header>

      <div className={`flex flex-1 ${PAGE_CONTAINER_CLASS}`}>
        <aside className="hidden lg:block w-60 shrink-0 py-6 pr-6 border-r border-zinc-200/80 dark:border-zinc-800/80">
          <nav aria-label="Admin navigation" className="space-y-1 sticky top-20">
            {navItems.map(({ key, to, label, Icon, badge }) => (
              <Link key={key} to={to} className={navLinkClass(key)}>
                <Icon className="text-lg shrink-0" />
                <span className="flex-1">{label}</span>
                {badge > 0 && (
                  <span className="px-2 py-0.5 text-[11px] font-semibold rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400">
                    {badge}
                  </span>
                )}
              </Link>
            ))}
          </nav>
        </aside>

        <main className="flex-1 py-6 lg:pl-8 min-w-0">{children}</main>
      </div>
    </div>
  );
};

export default AdminLayout;
