import type { Metadata } from "next";
import { headers } from "next/headers";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const requestHeaders = await headers();
  const host = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host");
  const protocol = requestHeaders.get("x-forwarded-proto") ?? (host?.includes("localhost") ? "http" : "https");
  const imageUrl = host ? `${protocol}://${host}/og.png` : undefined;
  return {
    title: "ONE MOUSE INC.｜全公司只有一支滑鼠",
    description: "2–6 人瀏覽器派對遊戲：一起救公司，偷偷害同事，在老闆發現前假裝一切正常。",
    icons: { icon: "/favicon.svg", shortcut: "/favicon.svg" },
    openGraph: {
      title: "ONE MOUSE INC.｜全公司只有一支滑鼠",
      description: "一起救公司。偷偷害同事。",
      type: "website",
      images: imageUrl ? [{ url: imageUrl, width: 1674, height: 941, alt: "ONE MOUSE INC. 遊戲預覽" }] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title: "ONE MOUSE INC.｜全公司只有一支滑鼠",
      description: "一起救公司。偷偷害同事。",
      images: imageUrl ? [imageUrl] : undefined,
    },
  };
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="zh-Hant"><body>{children}</body></html>;
}
