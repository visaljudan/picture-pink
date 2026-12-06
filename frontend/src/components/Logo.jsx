import { Link } from "react-router-dom";

export const LogoMark = ({ className = "h-8 w-8" }) => (
  <svg
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    className={`shrink-0 ${className}`.trim()}
  >
    <defs>
      <linearGradient
        id="pp-rady-logo-bg"
        x1="6"
        y1="4"
        x2="58"
        y2="60"
        gradientUnits="userSpaceOnUse"
      >
        <stop offset="0%" stopColor="#FB7185" />
        <stop offset="50%" stopColor="#EC4899" />
        <stop offset="100%" stopColor="#BE185D" />
      </linearGradient>
    </defs>
    <rect x="2" y="2" width="60" height="60" rx="16" fill="url(#pp-rady-logo-bg)" />
    <path
      d="M15 21V16.5C15 15.67 15.67 15 16.5 15H21M43 15H47.5C48.33 15 49 15.67 49 16.5V21M49 43V47.5C49 48.33 48.33 49 47.5 49H43M21 49H16.5C15.67 49 15 48.33 15 47.5V43"
      stroke="#FFFFFF"
      strokeOpacity="0.55"
      strokeWidth="2.4"
      strokeLinecap="round"
    />
    <path
      d="M23.5 44V21.5H33.5C38.4 21.5 41.5 24.3 41.5 28.6C41.5 32.1 39.4 34.7 35.8 35.4L42 44H36.3L30.8 36H28.2V44H23.5ZM28.2 31.8H33C35.3 31.8 36.7 30.6 36.7 28.7C36.7 26.7 35.3 25.6 33 25.6H28.2V31.8Z"
      fill="#FFFFFF"
    />
    <circle cx="44.5" cy="19.5" r="2.7" fill="#FFF1F2" />
  </svg>
);

const Logo = ({ className = "", showByline = true, size = "md" }) => {
  const iconSize =
    size === "lg" ? "h-12 w-12" : size === "sm" ? "h-6 w-6" : "h-8 w-8";
  const titleSize =
    size === "lg" ? "text-xl" : size === "sm" ? "text-sm" : "text-base";

  return (
    <Link
      to="/"
      className={`inline-flex items-center gap-2.5 hover:opacity-90 transition ${className}`.trim()}
    >
      <LogoMark className={`${iconSize} shadow-sm rounded-xl`} />
      <span className="flex flex-col leading-tight">
        <span
          className={`font-bold tracking-tight text-zinc-900 dark:text-zinc-100 ${titleSize}`}
        >
          Picture{" "}
          <span className="bg-gradient-to-r from-rose-500 to-pink-600 bg-clip-text text-transparent">
            Pink
          </span>
        </span>
        {showByline && (
          <span className="text-[10px] font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            by Rady
          </span>
        )}
      </span>
    </Link>
  );
};

export default Logo;
