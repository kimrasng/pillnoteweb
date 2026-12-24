import { createServer, defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

class HomePrerenderError extends Error {
  readonly name = "HomePrerenderError";
}

function staticHome(): Plugin {
  return {
    name: "pillnote-static-home",
    apply: "build",
    transformIndexHtml: {
      order: "post",
      async handler(html, { filename }) {
        if (filename.split(/[/\\]/).at(-1) !== "index.html") return html;

        const marker = "<!--prerender-home-->";
        if (!html.includes(marker))
          throw new HomePrerenderError(
            "Home HTML is missing its render marker.",
          );

        const renderer = await createServer({
          configFile: false,
          appType: "custom",
          esbuild: { jsx: "automatic" },
          server: { middlewareMode: true, watch: null, ws: false },
        });
        try {
          const { prerenderHome }: { readonly prerenderHome?: unknown } =
            await renderer.ssrLoadModule("/src/prerenderHome.tsx");
          if (typeof prerenderHome !== "function")
            throw new HomePrerenderError("Home renderer export is missing.");
          const content: unknown = prerenderHome();
          if (typeof content !== "string")
            throw new HomePrerenderError("Home renderer did not return HTML.");
          return html.replace(marker, () => content);
        } finally {
          await renderer.close();
        }
      },
    },
  };
}

export default defineConfig({
  plugins: [react(), staticHome()],
  build: {
    rollupOptions: { input: { main: "index.html", privacy: "privacy.html" } },
  },
});
