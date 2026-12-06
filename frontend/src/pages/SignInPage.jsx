import { useState } from "react";
import MainLayout from "../layouts/MainLayout";
import { FaEye, FaEyeSlash } from "react-icons/fa";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  signInFailure,
  signInStart,
  signInSuccess,
} from "../app/user/userSlice";
import axios, { getApiErrorMessage } from "../api/axios";
import { LogoMark } from "../components/Logo";

const inputClass =
  "w-full rounded-xl px-3.5 py-2.5 text-sm bg-zinc-50 dark:bg-[#0B0B0F] border border-zinc-200/80 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:bg-white dark:focus:bg-[#14141A] focus:outline-none focus:ring-2 focus:ring-pink-500/25 focus:border-pink-400 transition";

const SignInPage = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { currentUser, loading } = useSelector((state) => state.user);
  const existingUser = currentUser?.data;
  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });
  const [errors, setErrors] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  if (existingUser) {
    return (
      <Navigate
        to={existingUser.role === "Admin" ? "/admin" : "/"}
        replace
      />
    );
  }

  const handleChange = (e) => {
    const { name, value } = e.target;
    setErrors("");
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrors("");
    dispatch(signInStart());
    try {
      const response = await axios.post("/auth/signin", formData);
      const data = response.data;
      dispatch(signInSuccess(data));
      if (data?.data?.role === "Admin") {
        navigate("/admin");
      } else {
        navigate("/");
      }
    } catch (err) {
      const message = getApiErrorMessage(err, "Failed to sign in.");
      setErrors(message);
      dispatch(signInFailure(message));
    }
  };

  return (
    <MainLayout>
      <div className="w-full py-4">
        <div className="rounded-3xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#14141A] shadow-sm overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          {/* Brand Panel */}
          <div className="lg:col-span-5 bg-gradient-to-br from-rose-500 via-pink-600 to-fuchsia-700 text-white p-8 sm:p-10 flex flex-col justify-between gap-8">
            <div className="inline-flex items-center gap-3">
              <LogoMark className="h-10 w-10 ring-2 ring-white/30 rounded-xl" />
              <div className="leading-tight">
                <p className="font-bold text-lg tracking-tight">Picture Pink</p>
                <p className="text-[11px] uppercase tracking-wider text-rose-100">
                  by Rady
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                Discover &amp; curate visual stories.
              </h2>
              <p className="text-sm text-rose-100/90 leading-relaxed">
                Sign in to publish your photography, organize your favourite
                shots, and manage your gallery profile.
              </p>
            </div>

            <p className="text-xs text-rose-100/80">
              Curated &amp; managed by Rady.
            </p>
          </div>

          {/* Form Panel */}
          <div className="lg:col-span-7 p-6 sm:p-10 lg:p-12 flex flex-col justify-center">
            <div className="w-full max-w-md mx-auto space-y-6">
              <div className="space-y-1">
                <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
                  Welcome back
                </h1>
                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                  Sign in to continue to Picture Pink
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label
                    className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
                    htmlFor="email"
                  >
                    Email
                  </label>
                  <input
                    type="email"
                    name="email"
                    id="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={formData.email}
                    onChange={handleChange}
                    required
                    className={inputClass}
                  />
                </div>
                <div>
                  <label
                    className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
                    htmlFor="password"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      name="password"
                      id="password"
                      autoComplete="current-password"
                      placeholder="••••••••"
                      value={formData.password}
                      onChange={handleChange}
                      required
                      className={`${inputClass} pr-10`}
                    />
                    <button
                      type="button"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
                    >
                      {showPassword ? <FaEyeSlash /> : <FaEye />}
                    </button>
                  </div>
                </div>

                {errors && (
                  <p className="text-xs text-rose-600 dark:text-rose-400">
                    {errors}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-pink-600 text-white text-sm font-semibold shadow-sm hover:opacity-95 transition disabled:opacity-50"
                >
                  {loading ? "Signing in..." : "Sign In"}
                </button>
              </form>

              <p className="text-center text-xs text-zinc-500 dark:text-zinc-400">
                Don&apos;t have an account?{" "}
                <Link
                  to="/signup"
                  className="font-semibold text-pink-600 dark:text-pink-400 hover:underline"
                >
                  Sign Up
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </MainLayout>
  );
};

export default SignInPage;
