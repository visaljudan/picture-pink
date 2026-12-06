import Logo from "../components/Logo";
import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import { BiMoon, BiPlus, BiSun } from "react-icons/bi";
import { useTheme } from "../context/theme";
import { PAGE_CONTAINER_CLASS } from "./layoutConstants";

const Header = ({ page }) => {
  const { currentUser } = useSelector((state) => state.user);
  const user = currentUser?.data;
  const { theme, toggleTheme } = useTheme();

  const navLinkClass = (key) =>
    `px-3 py-1.5 rounded-full text-sm font-medium transition ${
      page === key
        ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
        : "text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800/70"
    }`;

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-200/80 dark:border-zinc-800/80 bg-white/80 dark:bg-[#0B0B0F]/80 backdrop-blur-md">
      <div className={`${PAGE_CONTAINER_CLASS} h-16 flex items-center justify-between gap-4`}>
        <div className="flex items-center gap-6">
          <Logo />
          <nav aria-label="Main navigation" className="hidden sm:flex items-center gap-1">
            <Link to="/" className={navLinkClass("home")}>
              Explore
            </Link>
            <Link to="/about" className={navLinkClass("about")}>
              About
            </Link>
            <Link to="/contact" className={navLinkClass("contact")}>
              Contact
            </Link>
          </nav>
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

          {user ? (
            <>
              <Link
                to="/create-post"
                className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-rose-500 to-pink-600 text-white text-xs sm:text-sm font-semibold px-3.5 py-2 shadow-sm hover:opacity-95 transition"
              >
                <BiPlus className="text-base" />
                <span>Create</span>
              </Link>
              <Link
                to="/account"
                className="inline-flex items-center gap-2 pl-1 pr-3 py-1 rounded-full border border-zinc-200/80 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800/80 transition"
              >
                <img
                  src={user.profile_image}
                  alt={user.name || "Profile"}
                  className="w-7 h-7 rounded-full object-cover ring-2 ring-pink-500/20"
                />
                <span className="hidden sm:inline text-sm font-medium text-zinc-800 dark:text-zinc-200 max-w-[110px] truncate">
                  {user.name}
                </span>
              </Link>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                to="/signin"
                className="text-sm font-medium text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white px-3 py-2 transition"
              >
                Sign In
              </Link>
              <Link
                to="/signup"
                className="rounded-full bg-gradient-to-r from-rose-500 to-pink-600 text-white text-sm font-semibold px-4 py-2 shadow-sm hover:opacity-95 transition"
              >
                Join
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Compact mobile nav bar */}
      <nav
        aria-label="Mobile navigation"
        className={`flex sm:hidden items-center justify-center gap-2 ${PAGE_CONTAINER_CLASS} pb-2.5`}
      >
        <Link to="/" className={navLinkClass("home")}>
          Explore
        </Link>
        <Link to="/about" className={navLinkClass("about")}>
          About
        </Link>
        <Link to="/contact" className={navLinkClass("contact")}>
          Contact
        </Link>
      </nav>
    </header>
  );
};

export default Header;
