// ヘッダーのメニュー（スマートフォンの開閉と「機能」のドロップダウン）だけを扱う。
(() => {
  const toggles = [...document.querySelectorAll("[data-toggle]")];

  const close = (button) => {
    button.setAttribute("aria-expanded", "false");
    document.getElementById(button.getAttribute("aria-controls"))?.setAttribute("data-open", "false");
  };

  toggles.forEach((button) => {
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      const open = button.getAttribute("aria-expanded") !== "true";
      // 自分を中に含むパネル（スマートフォンのメニュー内の「機能」など）は閉じない
      toggles
        .filter((other) => other !== button && !document.getElementById(other.getAttribute("aria-controls"))?.contains(button))
        .forEach(close);
      button.setAttribute("aria-expanded", String(open));
      document.getElementById(button.getAttribute("aria-controls"))?.setAttribute("data-open", String(open));
    });
  });

  document.addEventListener("click", (event) => {
    toggles.forEach((button) => {
      const panel = document.getElementById(button.getAttribute("aria-controls"));
      if (panel && !panel.contains(event.target)) close(button);
    });
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    toggles.forEach((button) => {
      if (button.getAttribute("aria-expanded") === "true") {
        close(button);
        button.focus();
      }
    });
  });

  // メニュー内のリンクを押したら閉じる（ページ内移動のあとに開いたまま残さない）
  document.querySelectorAll(".site-nav a").forEach((link) => {
    link.addEventListener("click", () => toggles.forEach(close));
  });
})();

// ③ 主な機能：左のカードと画面上のタブで、選んでいる機能を共有して切り替える。
(() => {
  const root = document.querySelector("[data-fx]");
  if (!root) return;
  const cards = [...root.querySelectorAll(".fx-card")];
  const tabs = [...root.querySelectorAll(".fx-tab")];
  const panels = [...root.querySelectorAll(".fx-panel")];
  const navItems = [...root.querySelectorAll(".fx-side__nav [data-nav]")];

  const select = (feature, { focusTab = false } = {}) => {
    cards.forEach((card) => card.setAttribute("aria-pressed", String(card.dataset.feature === feature)));
    tabs.forEach((tab) => {
      const on = tab.dataset.feature === feature;
      tab.setAttribute("aria-selected", String(on));
      tab.tabIndex = on ? 0 : -1;
      if (on && focusTab) tab.focus();
      // スマートフォンでは横にスクロールするタブなので、選んだタブを見える位置へ（ページは縦に動かさない）
      const list = tab.parentElement;
      if (on && list.scrollWidth > list.clientWidth) {
        const offset = tab.getBoundingClientRect().left - list.getBoundingClientRect().left + list.scrollLeft;
        list.scrollLeft = offset - (list.clientWidth - tab.offsetWidth) / 2;
      }
    });
    panels.forEach((panel) => { panel.hidden = panel.id !== `fx-panel-${feature}`; });
    navItems.forEach((item) => item.classList.toggle("is-active", item.dataset.nav === feature));
    root.dataset.selected = feature;
  };

  cards.forEach((card) => card.addEventListener("click", () => select(card.dataset.feature)));
  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => select(tab.dataset.feature));
    // タブの左右キーで移動（WAI-ARIA のタブの操作）
    tab.addEventListener("keydown", (event) => {
      const keys = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: tabs.length - 1 };
      if (!(event.key in keys)) return;
      event.preventDefault();
      const next = tabs[(keys[event.key] + tabs.length) % tabs.length];
      select(next.dataset.feature, { focusTab: true });
    });
  });

  root.dataset.selected = "customer";
})();

// お問い合わせフォーム（contact.html）。ビズ採用の contact.html と同じ確認の流れ:
// 二重送信を防ぐ → 見えない欄（ロボット）なら送らずに完了表示 → 必須とメールの形式を確認 → 送信 → 完了表示。
(() => {
  const form = document.getElementById("bk-contact-form");
  if (!form) return;

  // 送信先。ビズセールスナビ用の HubSpot フォームを作ったら値を入れる（ビズ採用の値を流用しない）
  const BK_CONTACT = { portalId: "", formGuid: "", serviceName: "ビズセールスナビ" };
  const LIMITS = { company: 200, department: 100, fullName: 100, email: 254, message: 4000 };
  const params = new URLSearchParams(location.search);
  const submit = form.querySelector(".bk-form__submit");

  // 「デモを申し込む」から来たとき（漫画の読み終わりからも）は、書いてほしいことを入力欄の例に出す
  if (["demo", "manga"].includes(params.get("source"))) {
    form.elements.message.placeholder = "デモをご希望の旨と、ご都合のよい日時の候補があればご記入ください。";
  }

  const read = (fd, name) => String(fd.get(name) || "").trim().slice(0, LIMITS[name] || 200);
  const readParam = (key) => (params.get(key) || "").slice(0, 80);

  const showMessage = (text, kind = "error") => {
    let box = form.querySelector(".bk-form__message");
    if (!box) {
      box = document.createElement("p");
      box.setAttribute("role", "alert");
      form.insertBefore(box, submit);
    }
    box.className = `bk-form__message bk-form__message--${kind}`;
    box.textContent = text;
  };

  const showThanks = () => {
    const thanks = document.createElement("div");
    thanks.className = "bk-form__thanks";
    thanks.setAttribute("role", "status");
    const h = document.createElement("p");
    h.className = "bk-form__thanks-h";
    h.textContent = "お問い合わせありがとうございます。";
    const s = document.createElement("p");
    s.className = "bk-form__thanks-s";
    s.textContent = "内容を確認のうえ、担当者よりご連絡いたします。";
    thanks.append(h, s);
    form.after(thanks);
    form.hidden = true;
  };

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (submit.disabled) return;
    const fd = new FormData(form);

    if (String(fd.get("website") || "") !== "") { showThanks(); return; }

    const values = Object.fromEntries(Object.keys(LIMITS).map((name) => [name, read(fd, name)]));
    if (Object.values(values).some((v) => !v)) { showMessage("必須項目が未入力です。ご確認ください。"); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) { showMessage("メールアドレスの形式をご確認ください。"); return; }

    // 送信先：HubSpot（本線）と CRM の受信箱（contact.html の末尾の inbound-v1.js。data-auto="false" でここからだけ送る）。
    // HubSpot が未設定のあいだは CRM の受信箱だけに送る。どちらも無ければ送らない（送ったように見せない）
    const crm = window.BizcarteInbound;
    const hasHubSpot = Boolean(BK_CONTACT.portalId && BK_CONTACT.formGuid);
    const hasCrm = typeof crm?.sendForm === "function";
    if (!hasHubSpot && !hasCrm) {
      // 貼り付けコードはあるのに読み込みが終わっていない（回線が遅い・読み込めなかった）
      if (document.querySelector('script[src*="/embed/inbound-v1.js"]')) {
        showMessage("送信の準備ができていません。少し待ってから、もう一度お試しください。");
        return;
      }
      showMessage("送信先がまだ設定されていないため、この試作ページからは送信されません。", "notice");
      return;
    }

    submit.disabled = true;
    submit.classList.add("is-sending");
    const tracking = [`[${BK_CONTACT.serviceName}経由のお問い合わせ]`];
    for (const [key, label] of [["utm_source", "流入元"], ["utm_medium", "媒体"], ["utm_campaign", "キャンペーン"], ["source", "参照ページ"]]) {
      if (readParam(key)) tracking.push(`${label}: ${readParam(key)}`);
    }
    tracking.push(`ページ: ${location.href.slice(0, 300)}`);

    // HubSpot が未設定：CRM の受信箱だけに送る。inbound-v1.js は応答を読まない作りなので、送り出せたら完了にする
    if (!hasHubSpot) {
      let sent = false;
      try { sent = crm.sendForm(form) === true; } catch (err) { console.error("CRM inbound failed:", err); }
      if (sent) { showThanks(); return; }
      submit.disabled = false;
      submit.classList.remove("is-sending");
      showMessage("送信に失敗しました。お手数ですが、もう一度お試しください。");
      return;
    }

    // CRM の受信箱へも写しを送る（失敗しても本線の HubSpot は止めない）
    if (hasCrm) {
      try { crm.sendForm(form); } catch (err) { console.warn("CRM inbound failed (ignored):", err); }
    }

    try {
      const res = await fetch(`https://api.hsforms.com/submissions/v3/integration/submit/${BK_CONTACT.portalId}/${BK_CONTACT.formGuid}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fields: [
            { name: "company", value: values.company },
            { name: "busyo", value: values.department },
            { name: "lastname", value: values.fullName },
            { name: "firstname", value: values.fullName },
            { name: "email", value: values.email },
            { name: "message", value: `${values.message}\n\n---\n${tracking.join("\n")}` },
          ],
          context: { pageUri: location.href, pageName: `${BK_CONTACT.serviceName} - お問い合わせ` },
        }),
      });
      if (!res.ok) throw new Error(await res.text());
      showThanks();
    } catch (err) {
      console.error("Contact submission error:", err);
      submit.disabled = false;
      submit.classList.remove("is-sending");
      showMessage("送信に失敗しました。お手数ですが、もう一度お試しください。");
    }
  });
})();

// 漫画の読み画面（index.html の <dialog id="mangaViewer">）。ビズ採用の js/works-viewer.js と同じ動き:
// 表紙か「漫画を読む」を押すと全画面で開き、全ページを縦に並べて読む。
// 閉じる: × / 最後の「閉じる」/ Esc（dialog 標準）/ 左右の暗い所 / スマホの「戻る」（開くときに履歴を1つ積む）
(() => {
  const dialog = document.getElementById("mangaViewer");
  const openers = document.querySelectorAll("[data-manga-open]");
  if (!dialog || !openers.length || typeof dialog.showModal !== "function") return;

  // ページ画像（1ページ目から順に。実寸はすべて 1080×1508）
  const PAGES = Array.from({ length: 12 }, (_, i) => `assets/img/manga/p${String(i + 1).padStart(2, "0")}.webp`);
  const TITLE = "漫画";
  const scroller = dialog.querySelector(".manga-viewer__scroll");
  const list = dialog.querySelector(".manga-viewer__pages");
  let opener = null;
  let active = false; // 開いていて、後片付けがまだ
  let pushed = false; // 開くときに履歴を積んだか
  let skipPop = false; // 自分で history.back() したときの popstate は無視する

  const open = (button) => {
    opener = button;
    list.textContent = "";
    PAGES.forEach((src, i) => {
      const li = document.createElement("li");
      li.className = "manga-viewer__page";
      const img = document.createElement("img");
      img.loading = i < 2 ? "eager" : "lazy"; // src より先に指定する
      img.decoding = "async";
      img.width = 1080;
      img.height = 1508;
      img.alt = `${TITLE}（${i + 1}ページ目）`;
      img.src = src;
      li.append(img);
      list.append(li);
    });
    active = true;
    document.documentElement.classList.add("is-manga-open");
    dialog.showModal();
    scroller.scrollTop = 0;
    scroller.focus({ preventScroll: true });
    try { history.pushState({ mangaViewer: true }, ""); pushed = true; } catch { pushed = false; }
  };

  // 後片付け。閉じるボタンからはその場で呼び、Esc で閉じたときは close イベントから呼ぶ（2回呼ばれても1回分だけ動く）。
  // close イベントは非同期で、環境によって遅れることがあるので、それだけには頼らない
  const cleanup = () => {
    if (!active) return;
    active = false;
    document.documentElement.classList.remove("is-manga-open");
    list.textContent = ""; // 読み込み途中の画像を止める
    opener?.focus({ preventScroll: true });
    opener = null;
    // 開くときに積んだ履歴を戻しておく（スマホの「戻る」で閉じたときは、もう戻っている）
    if (pushed) { pushed = false; skipPop = true; history.back(); }
  };
  const close = () => {
    if (dialog.open) dialog.close();
    cleanup();
  };
  dialog.addEventListener("close", cleanup);
  // Esc：押した瞬間に出る cancel で、その場で閉じて片付ける（close イベントを待たない）
  dialog.addEventListener("cancel", (event) => { event.preventDefault(); close(); });

  // スマホの「戻る」：ホームから離れず、読み画面だけを閉じる
  window.addEventListener("popstate", () => {
    if (skipPop) { skipPop = false; return; }
    if (!active) return;
    pushed = false; // 履歴はもう戻っている
    close();
  });

  dialog.querySelector(".manga-viewer__close").addEventListener("click", close);
  dialog.querySelector(".manga-viewer__end-close").addEventListener("click", close);
  // 「デモを申し込む」でページを移るときは、積んだ履歴を戻さずにそのまま移動する
  dialog.querySelector(".manga-viewer__end a").addEventListener("click", () => { pushed = false; });
  // ページの左右の暗い所（スクロール領域そのもの）を押したら閉じる。ページの上を押しても閉じない
  scroller.addEventListener("click", (event) => { if (event.target === scroller) close(); });
  openers.forEach((button) => button.addEventListener("click", () => open(button)));
})();

// 動き（2026-10-17 追加）：ヘッダーの縮み、スクロールで現れる。動きの有無は <head> のスクリプトが html に付ける js-motion で決まる
(() => {
  const root = document.documentElement;
  root.classList.add("motion-ready"); // 3秒の保険（head のスクリプト）を止める

  // ヘッダー：少しでもスクロールしたら縮めて影を付ける。ファーストビューの矢印は 40px で消す
  const header = document.querySelector(".site-header");
  const onScroll = () => {
    header?.classList.toggle("is-scrolled", window.scrollY > 8);
    root.classList.toggle("is-past-top", window.scrollY > 40);
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // 「SCROLL」：画面が低くて、ファーストビューのボタン・特徴・注記とぶつかるときは出さない
  const cue = document.querySelector(".scroll-cue");
  const fitCue = () => {
    if (!cue) return;
    cue.classList.remove("is-cramped");
    const c = cue.getBoundingClientRect();
    if (!c.width) return;
    const cramped = [".hero__actions", ".points", ".hero__caption"].some((sel) => {
      const b = document.querySelector(sel)?.getBoundingClientRect();
      return b && !(c.right <= b.left || b.right <= c.left || c.bottom + 12 <= b.top || b.bottom + 12 <= c.top);
    });
    cue.classList.toggle("is-cramped", cramped);
  };
  window.addEventListener("resize", fitCue, { passive: true });
  window.addEventListener("load", fitCue);
  fitCue();

  if (!root.classList.contains("js-motion")) return;

  // スクロールで現れる。⚠️ 一覧は style.css の「① スクロールで現れる」と同じにする
  const REVEAL = [
    ".section-label", ".change__title", ".change__lead", ".features__title", ".features__lead",
    ".manga__title", ".manga__lead", ".grow__title", ".grow__lead", ".start__title", ".start__lead",
    ".contact__eyebrow", ".contact__title", ".contact__lead",
    ".issues__title", ".roles__title", ".works__title", ".works-steps", ".about-sec__title",
    ".change__cards > li", ".fx-cards > li", ".fx-visual", ".case-card", ".grow-steps > li", ".grow-visual",
    ".start-steps > li", ".issues__cards > li", ".role-card", ".roles__arrow", ".roles__loop", ".work", ".cta-band", ".bk-form",
    ".compare-table", ".target-cards > li", ".about-sec__more", ".faq-list > .faq-item", ".next-read__list > li",
    ".cost-cards > li", ".plan-cards > li", ".price-band",
  ].join(",");
  const targets = [...document.querySelectorAll(REVEAL)];
  // 同じ親の中では、上から順に 0.09秒ずつ遅らせて出す（最大 0.45秒）
  const count = new Map();
  targets.forEach((el) => {
    const n = count.get(el.parentElement) ?? 0;
    count.set(el.parentElement, n + 1);
    el.style.setProperty("--reveal-delay", `${Math.min(n, 5) * 90}ms`);
  });
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-inview");
      io.unobserve(entry.target);
    });
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });
  targets.forEach((el) => io.observe(el));
})();

// 固定の「お問い合わせ」（右下）：ファーストビューのボタンが見えなくなったら出す。最後の CTA 帯かフッターが見えている間は隠す（ボタンが重ならないように）
(() => {
  const cta = document.querySelector("[data-float-cta]");
  if (!cta) return;
  const sentinel = document.querySelector(".hero__actions");
  if (!sentinel || !("IntersectionObserver" in window)) { cta.classList.add("is-shown"); return; }
  let pastHero = false;
  const covering = new Set();
  const update = () => cta.classList.toggle("is-shown", pastHero && covering.size === 0);
  new IntersectionObserver(([entry]) => {
    pastHero = !entry.isIntersecting && entry.boundingClientRect.top < 0;
    update();
  }).observe(sentinel);
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => (entry.isIntersecting ? covering.add(entry.target) : covering.delete(entry.target)));
    update();
  });
  document.querySelectorAll(".cta-band, .site-footer").forEach((el) => io.observe(el));
})();

// 舞台（②〜⑤）：画面の上から40%の線にあるセクションの番号を、左上の薄い大きな番号として出す。
// 下へ進むと新しい番号は下から、上へ戻ると上から入る（今より前のセクションの番号は上、後ろは下に控えさせる）
(() => {
  const stage = document.querySelector("[data-stage]");
  if (!stage) return;
  const sections = [...stage.querySelectorAll(":scope > section[data-stage-num]")];
  const nums = new Map([...stage.querySelectorAll(".stage__num")].map((el) => [el.dataset.for, el]));
  const LINE = 0.4;
  let current = null;
  let raf = 0;
  const update = () => {
    raf = 0;
    const y = window.innerHeight * LINE;
    const index = sections.findIndex((s) => {
      const r = s.getBoundingClientRect();
      return r.top <= y && r.bottom > y;
    });
    const next = index === -1 ? null : sections[index].id;
    if (next === current) return;
    current = next;
    sections.forEach((s, i) => {
      const el = nums.get(s.id);
      if (!el) return;
      el.classList.toggle("is-current", i === index);
      // 番号が出ていないとき（舞台の外）は、上にあるか下にあるかを舞台の位置で決める
      const above = index === -1 ? stage.getBoundingClientRect().bottom <= y : i < index;
      el.classList.toggle("is-above", i !== index && above);
    });
  };
  const schedule = () => { if (!raf) raf = requestAnimationFrame(update); };
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule, { passive: true });
  window.addEventListener("pageshow", schedule);
  schedule();
})();
