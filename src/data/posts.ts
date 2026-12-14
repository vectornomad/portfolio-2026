import markdownPosts from "virtual:posts";

export type Post = {
  slug: string;
  title: string;
  date: string;
  excerpt: string;
  published: boolean;
  download?: string;
  downloadLabel?: string;
  body: string;
};

export const posts = markdownPosts as Post[];
