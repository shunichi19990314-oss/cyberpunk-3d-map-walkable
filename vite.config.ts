import path from "path";
import { fileURLToPath } from "url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // The default build (used on Render) emits every image and font as its own
  // content-hashed file, byte-for-byte identical to the source asset, so the
  // CDN can cache them immutably. The original single-file build remains
  // available with `npm run build:singlefile`.
  const singleFile = mode === "singlefile";

  return {
    plugins: [
      react(),
      tailwindcss(),
      ...(singleFile ? [viteSingleFile()] : []),
    ],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "src"),
      },
    },
    build: {
      // Never base64-inline assets into JS/CSS on Render: inlining inflates
      // them by ~33%, blocks parallel loading, and defeats HTTP caching.
      assetsInlineLimit: singleFile ? 100_000_000 : 0,
    },
  };
});
