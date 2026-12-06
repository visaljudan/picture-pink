import { lazy, Suspense } from "react";
import { Route, Routes, BrowserRouter } from "react-router-dom";
import HomePage from "./pages/HomePage";
import SignUpPage from "./pages/SignUpPage";
import SignInPage from "./pages/SignInPage";
import AboutPage from "./pages/AboutPage";
import ContactPage from "./pages/ContactPage";
import NotFoundPage from "./pages/NotFoundPage";
import { PrivateRoute, PrivateAdminRoute } from "./components/PrivateRoute";
import { AdminPostsProvider } from "./context/PostsContext";

const AccountPage = lazy(() => import("./pages/users/AccountPage"));
const FavouritePage = lazy(() => import("./pages/users/FavouritePage"));
const CreatePage = lazy(() => import("./pages/users/CreatePage"));
const SettingPage = lazy(() => import("./pages/users/SettingPage"));
const ProfilePage = lazy(() => import("./pages/ProfilePage"));

const DashboardPage = lazy(() => import("./pages/admin/DashboardPage"));
const UsersPage = lazy(() => import("./pages/admin/UsersPage"));
const PostsPage = lazy(() => import("./pages/admin/PostsPage"));
const CreatePostPage = lazy(() => import("./pages/admin/CreatePostPage"));
const RequestPostsPage = lazy(() => import("./pages/admin/RequestPostsPage"));
const UnapprovedPostsPage = lazy(() =>
  import("./pages/admin/UnapprovedPostsPage")
);
const ContactsPage = lazy(() => import("./pages/admin/ContactsPage"));
const CategoriesPage = lazy(() => import("./pages/admin/CategoriesPage"));

const PageLoader = () => (
  <div className="min-h-screen flex items-center justify-center bg-[#FAFAFB] dark:bg-[#0B0B0F]">
    <div className="flex items-center gap-2.5 text-sm font-medium text-zinc-500 dark:text-zinc-400">
      <span className="h-2.5 w-2.5 rounded-full bg-gradient-to-r from-rose-500 to-pink-500 animate-pulse" />
      <span>Loading...</span>
    </div>
  </div>
);

const App = () => {
  return (
    <BrowserRouter>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/signup" element={<SignUpPage />} />
          <Route path="/signin" element={<SignInPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/contact" element={<ContactPage />} />

          <Route element={<PrivateRoute />}>
            <Route path="/account" element={<AccountPage />} />
            <Route path="/setting" element={<SettingPage />} />
            <Route path="/favourite" element={<FavouritePage />} />
            <Route path="/profile/:id" element={<ProfilePage />} />
            <Route path="/create-post" element={<CreatePage />} />
          </Route>
          <Route element={<PrivateAdminRoute />}>
            <Route element={<AdminPostsProvider />}>
              <Route path="/admin" element={<DashboardPage />} />
              <Route path="/admin/dashboard" element={<DashboardPage />} />
              <Route path="/admin/users" element={<UsersPage />} />
              <Route path="/admin/posts" element={<PostsPage />} />
              <Route path="/admin/request-posts" element={<RequestPostsPage />} />
              <Route
                path="/admin/unapproved-posts"
                element={<UnapprovedPostsPage />}
              />
              <Route path="/admin/create-post" element={<CreatePostPage />} />
              <Route path="/admin/categories" element={<CategoriesPage />} />
              <Route path="/admin/contacts" element={<ContactsPage />} />
            </Route>
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
};

export default App;
