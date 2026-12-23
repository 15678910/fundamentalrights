import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";
import remarkGfm from "remark-gfm";

export default defineConfig({
  // Custom domain (GitHub Pages, repo github.com/15678910/fundamentalrights)
  site: "https://fundamentalrights.kr",
  base: "/",
  integrations: [sitemap({ filter: (page) => !page.includes("/admin") })],
  markdown: {
    // "1~3단계 / 4~5단계"처럼 물결표가 두 번 나오면 그 사이가 취소선이 되는 것을 막는다.
    // Astro의 gfm은 켜고 끄기만 되므로, 끄고 같은 플러그인을 옵션과 함께 다시 넣는다.
    // 표·각주 등은 그대로이고, 취소선은 물결표 두 개(~~글~~)로만 된다.
    gfm: false,
    remarkPlugins: [[remarkGfm, { singleTilde: false }]],
  },
});
