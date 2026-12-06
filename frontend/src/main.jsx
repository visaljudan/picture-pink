import React from "react";
import ReactDOM from "react-dom/client";
import { Provider } from "react-redux";
import { PersistGate } from "redux-persist/integration/react";
import App from "./App.jsx";
import "./index.css";
import { store, persistor } from "./app/store";
import { signOutSuccess } from "./app/user/userSlice";
import { configureApiInterceptors } from "./api/axios";
import { syncSocketAuth } from "./api/socket";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./context/ThemeContext";

configureApiInterceptors(store, () => {
  store.dispatch(signOutSuccess());
});

// Keep Socket.IO room auth synchronized with Redux auth state (login, rehydrate, signout)
const syncCurrentToken = () => {
  const token = store.getState()?.user?.currentUser?.data?.token || null;
  syncSocketAuth(token);
};
syncCurrentToken();
store.subscribe(syncCurrentToken);

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <ErrorBoundary>
      <ThemeProvider>
        <Provider store={store}>
          <PersistGate loading={null} persistor={persistor}>
            <App />
          </PersistGate>
        </Provider>
      </ThemeProvider>
    </ErrorBoundary>
  </React.StrictMode>
);
