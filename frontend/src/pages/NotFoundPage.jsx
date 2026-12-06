import MainLayout from "../layouts/MainLayout";
import { Link } from "react-router-dom";

const NotFoundPage = () => {
  return (
    <MainLayout>
      <div className="w-full rounded-3xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#14141A] py-20 px-6 text-center space-y-4">
        <p className="text-6xl font-extrabold bg-gradient-to-r from-rose-500 to-pink-600 bg-clip-text text-transparent">
          404
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
          Page not found
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          The page you are looking for might have been moved or removed.
        </p>
        <div className="pt-2">
          <Link
            to="/"
            className="inline-flex items-center rounded-full bg-gradient-to-r from-rose-500 to-pink-600 text-white text-sm font-semibold px-6 py-2.5 shadow-sm hover:opacity-95 transition"
          >
            Back to Explore
          </Link>
        </div>
      </div>
    </MainLayout>
  );
};

export default NotFoundPage;
