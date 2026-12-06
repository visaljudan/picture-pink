import { Link } from "react-router-dom";
import AdminLayout from "../../layouts/AdminLayout";
import {
  BiUser,
  BiBook,
  BiCategory,
  BiMailSend,
  BiTime,
  BiCheckCircle,
  BiXCircle,
} from "react-icons/bi";
import { useUsersHook } from "../../hooks/useUsers";
import { useSharedPosts } from "../../context/posts";
import { useContactsHook } from "../../hooks/useContact";
import { useCategoriesHook } from "../../hooks/useCategories";

const DashboardPage = () => {
  const { users } = useUsersHook();
  const totalUsers = users.filter((user) => user?.role !== "Admin").length;

  const { posts = [] } = useSharedPosts() || {};
  const totalApproved = posts.filter(
    (post) => post?.approve === "approved"
  ).length;
  const totalUnapproved = posts.filter(
    (post) => post?.approve === "unapproved"
  ).length;
  const totalPending = posts.filter(
    (post) => post?.approve === "pending"
  ).length;

  const { contacts } = useContactsHook();
  const { categories } = useCategoriesHook({ includeInactive: true });

  const stats = [
    {
      label: "Total Users",
      value: totalUsers,
      to: "/admin/users",
      Icon: BiUser,
      tint: "bg-pink-500/10 text-pink-600 dark:text-pink-400",
    },
    {
      label: "Total Posts",
      value: posts.length,
      to: "/admin/posts",
      Icon: BiBook,
      tint: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400",
    },
    {
      label: "Categories",
      value: categories.length,
      to: "/admin/categories",
      Icon: BiCategory,
      tint: "bg-fuchsia-500/10 text-fuchsia-600 dark:text-fuchsia-400",
    },
    {
      label: "Inbox Contacts",
      value: contacts.length,
      to: "/admin/contacts",
      Icon: BiMailSend,
      tint: "bg-sky-500/10 text-sky-600 dark:text-sky-400",
    },
    {
      label: "Approved Posts",
      value: totalApproved,
      to: "/admin/posts",
      Icon: BiCheckCircle,
      tint: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
    },
    {
      label: "Pending Review",
      value: totalPending,
      to: "/admin/request-posts",
      Icon: BiTime,
      tint: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
    },
    {
      label: "Unapproved Posts",
      value: totalUnapproved,
      to: "/admin/unapproved-posts",
      Icon: BiXCircle,
      tint: "bg-rose-500/10 text-rose-600 dark:text-rose-400",
    },
  ];

  return (
    <AdminLayout page="dashboard">
      <div className="space-y-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
            Dashboard
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Real-time overview of community activity and moderation queue.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {stats.map(({ label, value, to, Icon, tint }) => (
            <Link
              key={label}
              to={to}
              className="group rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#14141A] p-5 flex items-center justify-between hover:border-pink-300 dark:hover:border-pink-500/40 hover:shadow-sm transition"
            >
              <div>
                <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  {label}
                </p>
                <p className="text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100 mt-1">
                  {value}
                </p>
              </div>
              <div
                className={`h-12 w-12 rounded-2xl flex items-center justify-center text-2xl ${tint} group-hover:scale-105 transition-transform`}
              >
                <Icon />
              </div>
            </Link>
          ))}
        </div>
      </div>
    </AdminLayout>
  );
};

export default DashboardPage;
