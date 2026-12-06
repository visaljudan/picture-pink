import { LogoMark } from "../components/Logo";
import { PAGE_CONTAINER_CLASS } from "./layoutConstants";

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
        <p>&copy; {currentYear} Picture Pink. All rights reserved by Rady.</p>
      </div>
    </footer>
  );
};

export default Footer;
