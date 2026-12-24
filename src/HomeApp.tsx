import { StrictMode } from "react";
import App from "./App";
import { LocaleProvider } from "./LocaleProvider";

export function HomeApp() {
  return (
    <StrictMode>
      <LocaleProvider>
        <App />
      </LocaleProvider>
    </StrictMode>
  );
}
