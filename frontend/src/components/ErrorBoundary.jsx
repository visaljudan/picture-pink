import { Component } from "react";

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    if (import.meta.env.DEV) {
      console.error("Unhandled UI error:", error);
    }
  }

  handleReload = () => {
    this.setState({ hasError: false });
    window.location.assign("/");
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#FAFAFB] dark:bg-[#0B0B0F] p-6">
          <div className="max-w-md w-full bg-white dark:bg-[#14141A] border border-zinc-200/80 dark:border-zinc-800 rounded-3xl shadow-xl p-8 text-center space-y-4">
            <h1 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
              Something went wrong
            </h1>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              An unexpected error occurred while rendering this page.
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="rounded-full bg-gradient-to-r from-rose-500 to-pink-600 text-white text-sm font-semibold px-5 py-2.5 shadow-sm hover:opacity-95 transition"
            >
              Return Home
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
