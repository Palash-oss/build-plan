"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Bell } from "@/components/app/Bell";
import { RoleContext } from "@/components/app/role";
import { Wordmark } from "@/components/landing/Wordmark";
import { enterView, slideNav, type NavBox } from "@/lib/motion/dom";
import { homeOf, isView, menuHas, NAV, ROLE_COOKIE, ROLES, roleFor, type Role } from "@/lib/nav";
import { SAMPLE } from "@/lib/sample";
import { useDemo } from "@/lib/demo/store";
import { navCount } from "@/lib/demo/state";

/**
 * The app frame: sidebar (a top bar on phones) and the page. The role is the demo's "Viewing as"
 * switch; opening a page from the other role's menu switches role, as in the mockup.
 */
export function Shell({
  initialRole,
  demo,
  children,
}: {
  initialRole: Role;
  demo: boolean;
  children: ReactNode;
}) {
  const t = useTranslations("app");
  const router = useRouter();
  const seg = usePathname().split("/")[1];
  const view = isView(seg) ? seg : undefined;
  const [role, setRole] = useState<Role>(() => roleFor(initialRole, view));
  const { state, setRole: signInAs } = useDemo();
  const count = (v: Parameters<typeof navCount>[2]) => navCount(state, role, v);

  // Opening a page from the other role's menu switches role.
  useEffect(() => setRole((r) => roleFor(r, view)), [view]);
  useEffect(() => {
    document.cookie = `${ROLE_COOKIE}=${role}; path=/; max-age=31536000; samesite=lax`;
    signInAs(role);
  }, [role, signInAs]);

  const nav = useRef<HTMLElement>(null);
  const prev = useRef<NavBox | null>(null);
  useLayoutEffect(() => {
    if (nav.current) prev.current = slideNav(nav.current, prev.current);
  }, [view, role]);

  const main = useRef<HTMLElement>(null);
  useEffect(() => {
    if (main.current) enterView(main.current);
  }, [view]);

  const pick = (r: Role) => {
    setRole(r);
    if (view && !menuHas(r, view)) router.push(`/${homeOf(r)}`);
  };

  return (
    <div id="app" className="vr">
      <aside className="side">
        <div className="sidetop">
          <Wordmark hideNameOnPhone />
          <Bell role={role} />
        </div>
        <div className="proj">
          <b>{SAMPLE.project.flat}</b>
          <span className="sm muted">{SAMPLE.project.site}</span>
          <span className="sm muted num">
            {t("projSize", { bhk: SAMPLE.project.bhk, area: SAMPLE.project.carpet })}
          </span>
        </div>
        <nav id="nav" aria-label={t("nav.label")} ref={nav}>
          <i className="nind" aria-hidden="true" />
          {NAV[role].map((e) =>
            "group" in e ? (
              <span key={e.group} className="ngrp">
                {t(`nav.groups.${e.group}`)}
              </span>
            ) : (
              <Link
                key={e.view}
                href={`/${e.view}`}
                className={e.view === view ? "on" : undefined}
                aria-current={e.view === view ? "page" : undefined}
              >
                <span>{t(`nav.views.${e.view}`)}</span>
                {count(e.view) > 0 && <span className="n">{count(e.view)}</span>}
              </Link>
            ),
          )}
        </nav>
        <Link className="homebtn" href="/">
          <svg
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            aria-hidden="true"
          >
            <path d="M10 3 5 8l5 5" />
          </svg>
          {t("home")}
        </Link>
        {demo && (
          <div className="foot">
            <label className="f">
              {t("viewingAs")}
              <select id="roleSel" value={role} onChange={(e) => pick(e.target.value as Role)}>
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {t("as", { name: SAMPLE.people[r], role: t(`roles.${r}`) })}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
      </aside>
      <main id="view" ref={main}>
        <RoleContext.Provider value={role}>{children}</RoleContext.Provider>
      </main>
    </div>
  );
}
