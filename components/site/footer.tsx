"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { ZapIcon } from "lucide-react";

export function SiteFooter() {
  const t = useTranslations();
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-white/8 bg-[#05060a]">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-12 md:flex-row md:items-start md:justify-between">
        <div className="max-w-sm">
          <div className="flex items-center gap-2 font-black">
            <ZapIcon className="size-4 text-amber-300" />
            {t("brand.full")}
          </div>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            {t("footer.tagline")}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-8 text-sm sm:grid-cols-3">
          <div className="flex flex-col gap-2">
            <span className="font-medium text-foreground">{t("footer.product")}</span>
            <Link className="inline-flex min-h-10 items-center text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-amber-300" href="/generate">
              {t("nav.generate")}
            </Link>
            <Link className="inline-flex min-h-10 items-center text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-amber-300" href="/explore">
              {t("nav.explore")}
            </Link>
            <Link className="inline-flex min-h-10 items-center text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-amber-300" href="/assets">
              {t("nav.assets")}
            </Link>
          </div>
          <div className="flex flex-col gap-2">
            <span className="font-medium text-foreground">{t("footer.business")}</span>
            <Link className="inline-flex min-h-10 items-center text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-amber-300" href="/pricing">
              {t("nav.pricing")}
            </Link>
            <Link className="inline-flex min-h-10 items-center text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-amber-300" href="/about">
              {t("nav.about")}
            </Link>
            <Link className="inline-flex min-h-10 items-center text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-amber-300" href="/changelog">
              {t("nav.changelog")}
            </Link>
          </div>
          <div className="flex flex-col gap-2">
            <span className="font-medium text-foreground">{t("footer.support")}</span>
            <Link className="inline-flex min-h-10 items-center text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-amber-300" href="/login">
              {t("nav.login")}
            </Link>
            <a
              className="inline-flex min-h-10 items-center text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-amber-300"
              href="mailto:support@coverfast.app"
            >
              <span className="break-all">support@coverfast.app</span>
            </a>
          </div>
        </div>
      </div>
      <div className="border-t border-white/8 py-4 text-center text-xs text-muted-foreground">
        {t("footer.copyright", { year })}
      </div>
    </footer>
  );
}
