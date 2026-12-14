interface Env {
  ASSETS: Fetcher;
}

const worker = {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const isBlog = url.pathname === "/blog" || url.pathname.startsWith("/blog/");
    const isLab = url.pathname === "/lab" || url.pathname.startsWith("/lab/");
    if (isBlog || isLab) {
      url.pathname = "/";
      return env.ASSETS.fetch(new Request(url, request));
    }
    return env.ASSETS.fetch(request);
  },
};

export default worker;
