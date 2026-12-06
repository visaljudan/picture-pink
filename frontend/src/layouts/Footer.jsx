import { LogoMark } from "../components/Logo";
import { PAGE_CONTAINER_CLASS } from "./layoutConstants";
import { developerCredit } from "../config/site";

const Footer = () => {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="border-t border-zinc-200/80 dark:border-zinc-800/80 py-6 mt-12">
      <div
        className={`${PAGE_CONTAINER_CLASS} flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-zinc-500 dark:text-zinc-400`}
      >
        <div className="flex items-center gap-2">
          <LogoMark className="h-5 w-5" />
          <span className="font-semibold text-zinc-800 dark:text-zinc-200">
            Picture Pink
          </span>
          <span className="text-zinc-400 dark:text-zinc-600">&middot;</span>
          <span>Managed by Rady</span>
        </div>

        <div className="flex flex-wrap items-center justify-center sm:justify-end gap-x-3 gap-y-1 text-center">
          <p>&copy; {currentYear} Picture Pink. All rights reserved by Rady.</p>
          <span className="hidden sm:inline text-zinc-300 dark:text-zinc-700">
            |
          </span>
          <p>
            Developed by{" "}
            <a
              href={developerCredit.url}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-pink-600 dark:text-pink-400 hover:underline"
            >
              {developerCredit.name}
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
