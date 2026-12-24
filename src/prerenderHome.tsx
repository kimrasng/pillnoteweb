import { renderToString } from "react-dom/server";
import { HomeApp } from "./HomeApp";

export function prerenderHome() {
  return renderToString(<HomeApp />);
}
