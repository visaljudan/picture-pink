import Header from "./Header";
import Footer from "./Footer";
import { PAGE_CONTAINER_CLASS } from "./layoutConstants";

const MainLayout = ({ children, page }) => {
  return (
    <div className="flex flex-col min-h-screen bg-[#FAFAFB] dark:bg-[#0B0B0F] text-zinc-900 dark:text-zinc-100 transition-colors duration-200">
      <Header page={page} />
      <main className={`flex-grow ${PAGE_CONTAINER_CLASS} py-6`}>
        {children}
      </main>
      <Footer />
    </div>
  );
};

export default MainLayout;
