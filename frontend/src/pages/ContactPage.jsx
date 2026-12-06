import { useState } from "react";
import MainLayout from "../layouts/MainLayout";
import { useSelector } from "react-redux";
import axios, { getApiErrorMessage } from "../api/axios";
import { useNavigate } from "react-router-dom";
import { BiEnvelope, BiShieldQuarter, BiTime } from "react-icons/bi";
import { LogoMark } from "../components/Logo";

const inputClass =
  "w-full rounded-xl px-3.5 py-2.5 text-sm bg-zinc-50 dark:bg-[#0B0B0F] border border-zinc-200/80 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:bg-white dark:focus:bg-[#14141A] focus:outline-none focus:ring-2 focus:ring-pink-500/25 focus:border-pink-400 disabled:opacity-60 transition";

const ContactPage = () => {
  const { currentUser } = useSelector((state) => state.user);
  const user = currentUser?.data;
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [formData, setFormData] = useState({
    name: user?.name || "",
    email: user?.email || "",
    subject: "",
    message: "",
  });

  const handleChange = (e) => {
    const { name, value } = e.target;
    setError("");
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      await axios.post("/contacts", formData);
      navigate("/");
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to send message."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <MainLayout page="contact">
      <div className="w-full space-y-6">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
            Contact Us
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Questions, collaborations, or gallery feedback? Send a note directly to Rady.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Brand & Info Panel */}
          <div className="lg:col-span-5 rounded-3xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#14141A] p-6 sm:p-8 space-y-6">
            <div className="flex items-center gap-3">
              <LogoMark className="h-11 w-11" />
              <div>
                <p className="font-bold text-base text-zinc-900 dark:text-zinc-100">
                  Picture{" "}
                  <span className="bg-gradient-to-r from-rose-500 to-pink-600 bg-clip-text text-transparent">
                    Pink
                  </span>
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Managed by Rady
                </p>
              </div>
            </div>

            <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
              Every message goes directly into the Picture Pink studio inbox
              managed by Rady. Reach out for photo submissions, account support,
              or creative partnerships.
            </p>

            <div className="space-y-3 pt-2 border-t border-zinc-200/80 dark:border-zinc-800">
              <div className="flex items-start gap-3">
                <span className="h-9 w-9 rounded-xl bg-pink-500/10 text-pink-600 dark:text-pink-400 flex items-center justify-center shrink-0">
                  <BiEnvelope className="text-lg" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    Direct Studio Inbox
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Reviewed personally by Rady&apos;s moderation team.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="h-9 w-9 rounded-xl bg-pink-500/10 text-pink-600 dark:text-pink-400 flex items-center justify-center shrink-0">
                  <BiTime className="text-lg" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    Quick Response
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    We typically respond within 24–48 hours.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="h-9 w-9 rounded-xl bg-pink-500/10 text-pink-600 dark:text-pink-400 flex items-center justify-center shrink-0">
                  <BiShieldQuarter className="text-lg" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    Community Care
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Report content concerns or copyright inquiries anytime.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Contact Form Card */}
          <div className="lg:col-span-7 rounded-3xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#14141A] shadow-sm p-6 sm:p-8">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
                    htmlFor="name"
                  >
                    Name
                  </label>
                  <input
                    type="text"
                    id="name"
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    disabled={Boolean(user?.name)}
                    placeholder="Your name"
                    className={inputClass}
                    required
                  />
                </div>
                <div>
                  <label
                    className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
                    htmlFor="email"
                  >
                    Email
                  </label>
                  <input
                    type="email"
                    id="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    disabled={Boolean(user?.email)}
                    placeholder="you@example.com"
                    className={inputClass}
                    required
                  />
                </div>
              </div>

              <div>
                <label
                  className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
                  htmlFor="subject"
                >
                  Subject
                </label>
                <input
                  type="text"
                  id="subject"
                  name="subject"
                  value={formData.subject}
                  onChange={handleChange}
                  placeholder="What's this about?"
                  className={inputClass}
                  required
                />
              </div>

              <div>
                <label
                  className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
                  htmlFor="message"
                >
                  Message
                </label>
                <textarea
                  id="message"
                  name="message"
                  value={formData.message}
                  onChange={handleChange}
                  rows={5}
                  placeholder="Write your message..."
                  className={inputClass}
                  required
                />
              </div>

              {error && (
                <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-pink-600 text-white text-sm font-semibold shadow-sm hover:opacity-95 transition disabled:opacity-50"
              >
                {loading ? "Sending..." : "Send Message"}
              </button>
            </form>
          </div>
        </div>
      </div>
    </MainLayout>
  );
};

export default ContactPage;
