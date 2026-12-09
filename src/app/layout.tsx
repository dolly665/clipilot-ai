import type { Metadata, Viewport } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Crumbs, Nav, SearchButton, TabBar, type NavCounts } from "@/components/Nav";
import { Icon } from "@/components/ui/icons";
import { AuroraToggle, ThemeToggle } from "@/components/ui/theme";
import { THEME_INIT_SCRIPT } from "@/components/ui/theme-script";
import { prisma } from "@/server/app";
import "./globals.css";

export const metadata: Metadata = {
  title: "清清 · 时予清工作台",
  description: "时予清自媒体全平台一键发布工作台",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F5F9F9" },
    { media: "(prefers-color-scheme: dark)", color: "#0B1416" },
  ],
};

// 页面都读本机数据库，不做静态预渲染
export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: { children: ReactNode }) {
  const [review, publish, publishFailed] = await Promise.all([
    prisma.source.count({ where: { status: "review" } }),
    prisma.publishJob.count({ where: { status: { in: ["failed", "awaiting_click"] } } }),
    prisma.publishJob.count({ where: { status: "failed" } }),
  ]);
  const counts: NavCounts = { review, publish, publishFailed };
  return (
    // data-theme / data-aurora 由下面的内联脚本在首屏前写上，和服务端渲染的不一致是预期的
    <html lang="zh-CN" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>
        <a className="sr skip" href="#main">跳到正文</a>
        <div className="app">
          <aside className="side" aria-label="侧栏">
            <Link className="brand" href="/">
              <span className="logo" aria-hidden="true">清</span>
              <span><b>清清</b><span className="sub">发布工作台</span></span>
            </Link>
            <Nav counts={counts} />
            <div className="side-foot">
              <AuroraToggle />
              <p>本机运行<br />没有你批准，什么都不会发出去</p>
            </div>
          </aside>
          <div className="col">
            <header className="topbar">
              <Link className="brand" href="/">
                <span className="logo" aria-hidden="true">清</span>
                <span><b>清清</b></span>
              </Link>
              <span className="tb-btn ws" title="工作区">
                <Icon name="layers" />
                时予清
              </span>
              <Crumbs />
              <span className="spacer" />
              <SearchButton />
              <ThemeToggle />
              <span className="me">
                <span className="avatar" aria-hidden="true">予</span>
                <span className="who"><b>时予清</b><span>创作者 · 唯一审核人</span></span>
              </span>
            </header>
            <main id="main" tabIndex={-1}>{children}</main>
          </div>
        </div>
        <TabBar counts={counts} />
      </body>
    </html>
  );
}
