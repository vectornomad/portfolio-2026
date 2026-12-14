import { useEffect } from "react";
import type { CSSProperties } from "react";
import { ArrowLeft, ArrowUpRight, Download } from "lucide-react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Footer } from "./Footer";
import { SiteNav } from "./SiteNav";
import { posts, type Post } from "../data/posts";
import { initReveal } from "../lib/reveal";

function Article({ post }: { post: Post }) {
  return (
    <article className="article">
      <a className="text-link article-back" href="/blog/">
        <ArrowLeft size={16} aria-hidden="true" /> All field notes
      </a>
      <p className="article-meta">
        <time dateTime={post.date}>{post.date}</time>
        {!post.published && <span className="status-pill is-dev">Draft preview</span>}
      </p>
      <h1>{post.title}</h1>
      <p className="article-lead">{post.excerpt}</p>
      {post.download && (
        <p className="article-download">
          <a className="button button-primary" href={post.download} download>
            <Download size={16} aria-hidden="true" /> {post.downloadLabel}
          </a>
        </p>
      )}
      <div className="prose">
        <Markdown
          remarkPlugins={[remarkGfm]}
          components={{
            table: ({ children }) => (
              <div className="prose-table">
                <table>{children}</table>
              </div>
            ),
            a: ({ href, children }) =>
              href?.startsWith("http") ? (
                <a href={href} target="_blank" rel="noreferrer">
                  {children}
                </a>
              ) : (
                <a href={href}>{children}</a>
              ),
          }}
        >
          {post.body}
        </Markdown>
      </div>
    </article>
  );
}

export function Blog() {
  const slug = window.location.pathname.split("/").filter(Boolean)[1];
  const post = slug ? posts.find((item) => item.slug === slug) : undefined;

  useEffect(() => {
    document.title = post ? `${post.title} | Taahirah Denmark` : "Field notes | Taahirah Denmark";
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute(
        "content",
        post?.excerpt ?? "Field notes on software engineering, local-first AI and experiments by Taahirah Denmark.",
      );
    document
      .querySelector('link[rel="canonical"]')
      ?.setAttribute("href", `https://vectornomad.xyz/blog/${post ? `${post.slug}/` : ""}`);
  }, [post]);

  useEffect(() => initReveal(), []);

  return (
    <>
      <SiteNav variant="blog" />
      <main id="content" className="page blog-page" tabIndex={-1}>
        {slug ? (
          post ? (
            <Article post={post} />
          ) : (
            <section className="blog-heading">
              <p className="section-kicker">
                <span>404</span>
                Field notes
              </p>
              <h1>
                Note <em>not found.</em>
              </h1>
              <p className="section-lede">
                This entry isn't in the archive.{" "}
                <a className="inline-link" href="/blog/">
                  Browse all notes
                </a>
                .
              </p>
            </section>
          )
        ) : (
          <>
            <section className="blog-heading" data-reveal>
              <p className="section-kicker">
                <span>06</span>
                Field notes
              </p>
              <h1>
                Ideas worth <em>writing down.</em>
              </h1>
              <p className="section-lede">
                Working notes from the intersection of code, intelligence, systems thinking, and things I couldn't
                resist building.
              </p>
            </section>

            <section className="blog-index" aria-labelledby="notes-heading">
              <div className="blog-index-head">
                <h2 id="notes-heading">All entries</h2>
                <span>{String(posts.length).padStart(2, "0")} notes</span>
              </div>
              {posts.length ? (
                posts.map((item, index) => (
                  <article className="blog-entry" key={item.slug} data-reveal style={{ "--d": index } as CSSProperties}>
                    <time dateTime={item.date}>
                      {item.date}
                      {!item.published ? " · Draft" : ""}
                    </time>
                    <div>
                      <h3>
                        <a href={`/blog/${item.slug}/`}>{item.title}</a>
                      </h3>
                      <p>{item.excerpt}</p>
                    </div>
                    <ArrowUpRight size={18} aria-hidden="true" className="blog-entry-arrow" />
                  </article>
                ))
              ) : (
                <div className="blog-empty">
                  <p className="section-kicker">
                    <span>001</span>
                    Pending
                  </p>
                  <h3>The notebook is open.</h3>
                  <p>The first published field note is on its way. In the meantime, explore the systems I'm building.</p>
                  <a className="text-link" href="/#work">
                    Explore selected systems <ArrowUpRight size={14} aria-hidden="true" />
                  </a>
                </div>
              )}
            </section>
          </>
        )}
        <Footer />
      </main>
    </>
  );
}
