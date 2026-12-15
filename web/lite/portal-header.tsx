"use client";
import { Menu, X } from "lucide-react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button } from "../src/components/ui/button";
import { useRubyToggle } from "../src/lib/rubyful/use-ruby-toggle";
import { latestFlash, type Period, type Portal } from "./portal-utils";

export function PortalHeader({
  config,
  sessions,
}: {
  config: Portal["config"];
  sessions: Pick<Period, "id" | "slug" | "name" | "questions" | "bills">[];
}) {
  const { base, city, logo, budget, themes, dual, level } = config;
  const path = usePathname();
  const current = sessions.find(
    (s) =>
      path.startsWith("/sessions/" + s.slug + "/") ||
      path === "/sessions/" + s.slug
  );
  const latest = latestFlash(config.flash, current?.id);
  const scope = base + (current ? "/sessions/" + current.slug : "");
  const { rubyEnabled, handleRubyToggle } = useRubyToggle();
  const [large, setLarge] = useState(false);
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    const enabled = localStorage.getItem("lite-large") === "true";
    setLarge(enabled);
    document.documentElement.classList.toggle("lite-large", enabled);
  }, []);
  useEffect(() => {
    if (!open) return;
    const outside = (e: Event) => {
      if (
        e.target instanceof Node &&
        (!panel.current?.contains(e.target) ||
          (e.type === "click" &&
            e.target instanceof Element &&
            e.target.closest("a"))) &&
        !toggle.current?.contains(e.target)
      )
        setOpen(false);
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        toggle.current?.focus();
      }
    };
    document.addEventListener("click", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("click", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);
  return (
    <div className="lp">
      <header>
        <div className="wrap">
          <a href={base + "/"} className="brand">
            {logo && (
              <Image unoptimized src={logo} width={40} height={40} alt="" />
            )}
            みらい議会
            <span>{city}</span>
          </a>
          <Button
            variant="ghost"
            className="setting"
            role="switch"
            aria-checked={rubyEnabled}
            onClick={() => {
              window.dispatchEvent(new Event("lite:before-ruby-reload"));
              handleRubyToggle(!rubyEnabled);
            }}
          >
            ふりがな
            <i />
          </Button>
          <Button
            variant="ghost"
            className="setting"
            role="switch"
            aria-checked={large}
            onClick={() => {
              setLarge(!large);
              document.documentElement.classList.toggle("lite-large", !large);
              localStorage.setItem("lite-large", String(!large));
            }}
          >
            文字を大きく
            <i />
          </Button>
          <Button
            variant="ghost"
            id="toggle"
            ref={toggle}
            aria-controls="menu"
            aria-expanded={open}
            aria-label={open ? "メニューを閉じる" : "メニューを開く"}
            onClick={() => setOpen(!open)}
          >
            {open ? <X /> : <Menu />}
          </Button>
          <nav id="menu" ref={panel} hidden={!open}>
            {current && <a href={scope + "/"}>{current.name}</a>}
            {(!current || current.bills > 0) && (
              <a href={scope + "/bills/"}>議案</a>
            )}
            {(!current || current.questions > 0) && (
              <a href={scope + "/questions/"}>一般質問</a>
            )}
            <a href={current ? scope + "/#committees" : base + "/committees/"}>
              委員会
            </a>
            {latest && (
              <a href={base + "/flash/" + latest.id + "/"}>議会速報</a>
            )}
            <a href={base + "/members/"}>議員</a>
            <a href={base + "/sessions/"}>過去の会期</a>
            {budget && <a href={base + "/budget/"}>予算の推移</a>}
            {themes && <a href={base + "/themes/"}>テーマ別</a>}
            {dual && (
              <a
                onClick={(e) => {
                  e.currentTarget.hash = window.location.hash;
                }}
                href={
                  (level === "normal" ? base + "/hard" : base.slice(0, -5)) +
                  path
                }
              >
                {level === "normal" ? "説明をもっと詳しく" : "通常の説明に戻す"}
              </a>
            )}
          </nav>
        </div>
      </header>
    </div>
  );
}
