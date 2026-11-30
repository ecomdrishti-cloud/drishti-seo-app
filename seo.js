/* Drishti SEO: Yoast-style SEO and readability checks (same rules as the blog bot's seo_check.py). */
(function (root) {
  const GOOD = "good", OK = "ok", BAD = "bad";
  const TRANSITIONS = [
    "accordingly", "additionally", "afterward", "afterwards", "also", "although", "as a result", "because", "besides",
    "but", "consequently", "finally", "first", "firstly", "for example", "for instance", "furthermore", "hence",
    "however", "in addition", "in conclusion", "in fact", "in short", "in other words", "indeed", "instead",
    "lastly", "likewise", "meanwhile", "moreover", "nevertheless", "next", "nonetheless", "otherwise", "overall",
    "second", "secondly", "similarly", "since", "so", "still", "then", "therefore", "thus", "to sum up", "while",
    "as per", "before", "after", "once", "unless", "until", "whereas", "yet", "even though", "in case", "so that"];
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const PASSIVE = /\b(am|is|are|was|were|be|been|being|will be|has been|have been|had been)\s+(\w+ly\s+)?(\w+ed|built|done|given|held|known|made|paid|released|sent|shown|taken|written|seen|found|chosen|drawn|held|kept|left|met|put|read|run|set|told|thought|won)\b/i;
  const TW = new RegExp("\\b(" + [...TRANSITIONS].sort((a, b) => b.length - a.length).map(esc).join("|") + ")\\b", "i");

  function unescapeHtml(s) {
    if (typeof document !== "undefined") {
      const t = document.createElement("textarea");
      t.innerHTML = s;
      return t.value;
    }
    return s.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n));
  }
  const text = (h) => unescapeHtml((h || "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
  const words = (t) => (t ? t.split(" ").filter(Boolean) : []);

  function stripNoise(body) {
    return (body || "").replace(/<style\b[\s\S]*?<\/style>/gi, " ")
      .replace(/<(div|aside) class="dp-(review|seo-report)"[\s\S]*?<\/\1>/gi, " ");
  }
  function sentences(t) {
    return t.split(/(?<=[.!?])\s+(?=[A-Z0-9"'(])/).map((p) => p.trim()).filter((p) => words(p).length >= 3);
  }
  function syllables(word) {
    const w = word.toLowerCase().replace(/[^a-z]/g, "");
    if (!w) return 0;
    const g = w.match(/[aeiouy]+/g) || [];
    const n = g.length - (w.endsWith("e") && g.length > 1 && !w.endsWith("le") ? 1 : 0);
    return Math.max(1, n);
  }
  function flesch(t) {
    const ws = t.match(/[A-Za-z][A-Za-z'-]*/g) || [];
    const ss = sentences(t);
    if (!ws.length) return 0;
    const syl = ws.reduce((a, w) => a + syllables(w), 0);
    const v = 206.835 - 1.015 * (ws.length / (ss.length || 1)) - 84.6 * (syl / ws.length);
    return Math.round(v * 10) / 10;
  }
  const hasPhrase = (t, p) => !!p && (t || "").toLowerCase().includes(p.toLowerCase());
  const STOP = new Set(["the", "a", "an", "of", "for", "and", "to", "in", "on", "out", "is"]);
  const core = (p) => ((p || "").toLowerCase().match(/[a-z0-9]+/g) || []).filter((w) => !STOP.has(w));
  function mostlyHas(t, p, share = 1) {
    const ws = core(p), low = (t || "").toLowerCase();
    return ws.length > 0 && ws.filter((w) => new RegExp("\\b" + esc(w) + "\\b").test(low)).length >= share * ws.length;
  }
  const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;

  function analyse({ keyphrase, title, seoTitle, metaDescription, handle, body, url, imageAlt, siteHost }) {
    const clean = stripNoise(body);
    const t = text(clean);
    const nWords = words(t).length;
    const heads = [...clean.matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi)].map((m) => [+m[1], text(m[2])]);
    const sub = heads.filter(([l]) => l === 2 || l === 3).map(([, x]) => x);
    const paras = [...clean.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)].map((m) => text(m[1])).filter(Boolean);
    const links = [...clean.matchAll(/<a\b[^>]*href="([^"]+)"/gi)].map((m) => m[1]);
    const internal = links.filter((l) => (siteHost && l.includes(siteHost)) || l.startsWith("/"));
    const outbound = links.filter((l) => l.startsWith("http") && !internal.includes(l));
    const kw = (keyphrase || "").trim();
    const seo = [], rd = [];
    const add = (g, status, label, message) => g.push({ status, label, message });
    seoTitle = seoTitle || ""; metaDescription = metaDescription || "";

    if (!kw) add(seo, BAD, "Focus keyphrase", "Set a focus keyphrase to check this post against it.");
    const count = kw ? (t.toLowerCase().match(new RegExp(esc(kw.toLowerCase()), "g")) || []).length : 0;
    if (hasPhrase(seoTitle, kw)) {
      const start = seoTitle.toLowerCase().startsWith(kw.toLowerCase());
      add(seo, start ? GOOD : OK, "Keyphrase in SEO title", start ? "The exact keyphrase appears at the start of the SEO title."
        : "The keyphrase is in the SEO title, but not at the beginning.");
    } else add(seo, BAD, "Keyphrase in SEO title", "Add the exact keyphrase to the SEO title.");
    const tl = seoTitle.length;
    add(seo, tl >= 30 && tl <= 60 ? GOOD : (tl < 30 || tl <= 65) ? OK : BAD, "SEO title width",
      `${tl} characters (aim for 30–60 so Google does not cut it off).`);
    const ml = metaDescription.length;
    add(seo, ml >= 120 && ml <= 156 ? GOOD : ((ml >= 100 && ml < 120) || (ml > 156 && ml <= 170)) ? OK : BAD,
      "Meta description length", `${ml} characters (aim for 120–156).`);
    add(seo, hasPhrase(metaDescription, kw) ? GOOD : BAD, "Keyphrase in meta description",
      hasPhrase(metaDescription, kw) ? "The meta description contains the keyphrase." : "Use the keyphrase in the meta description.");
    const slugOk = mostlyHas((handle || "").replace(/-/g, " "), kw, 0.75);
    add(seo, slugOk ? GOOD : OK, "Keyphrase in slug",
      slugOk ? "The URL contains the keyphrase words." : "Most keyphrase words are missing from the URL slug.");
    const intro = paras[0] || "";
    add(seo, hasPhrase(intro, kw) ? GOOD : mostlyHas(intro, kw) ? OK : BAD, "Keyphrase in introduction",
      hasPhrase(intro, kw) ? "The first paragraph contains the keyphrase." : "Use the keyphrase in the first paragraph.");
    const per100 = count / Math.max(nWords / 100, 1);
    add(seo, per100 >= 0.5 && per100 <= 3 ? GOOD : ((per100 >= 0.3 && per100 < 0.5) || (per100 > 3 && per100 <= 4)) ? OK : BAD,
      "Keyphrase density", `The keyphrase appears ${plural(count, "time")} (${per100.toFixed(1)} per 100 words; aim for 0.5–3).`);
    const share = sub.length ? sub.filter((x) => mostlyHas(x, kw, 0.75)).length / sub.length : 0;
    add(seo, share >= 0.3 && share <= 0.75 ? GOOD : sub.length ? OK : BAD, "Keyphrase in subheadings",
      `${Math.round(share * 100)}% of H2/H3 subheadings reflect the keyphrase (aim for 30–75%).`);
    add(seo, nWords >= 300 ? GOOD : nWords >= 250 ? OK : BAD, "Text length", `${nWords} words (at least 300).`);
    add(seo, internal.length ? GOOD : BAD, "Internal links",
      internal.length ? `${plural(internal.length, "link")} to your own site.` : "Add links to your products or other posts.");
    add(seo, outbound.length ? GOOD : OK, "Outbound links",
      outbound.length ? `${plural(outbound.length, "link")} to other sites (official notice).` : "Link to the official source.");
    const altOk = imageAlt && mostlyHas(imageAlt, kw);
    add(seo, altOk ? GOOD : OK, "Image alt text",
      altOk ? "The featured image alt text contains the keyphrase." : "Add a featured image whose alt text contains the keyphrase.");
    const h1s = heads.filter(([l]) => l === 1);
    add(seo, h1s.length ? BAD : GOOD, "Single H1", h1s.length ? `The body has ${h1s.length} extra H1 heading(s); use H2 instead.`
      : "The theme shows the post title as the only H1.");
    const levels = heads.map(([l]) => l);
    const skips = [];
    [1, ...levels].slice(0, -1).forEach((a, i) => { if (levels[i] > a + 1) skips.push(`H${a}→H${levels[i]}`); });
    add(seo, levels.length && !skips.length ? GOOD : BAD, "Heading structure (H1–H6)",
      !skips.length ? "Headings follow H1 → H2 → H3 order without skipping levels." : `Skipped heading levels: ${skips.slice(0, 3).join(", ")}.`);
    const hl = (title || "").length;
    add(seo, hl <= 110 ? GOOD : OK, "Title (H1) length", `${hl} characters` + (hl <= 110 ? "" : "; consider shortening."));

    const prose = text(clean.replace(/<table\b[\s\S]*?<\/table>/gi, " "));
    const ss = sentences(prose);
    const longShare = ss.length ? ss.filter((s) => words(s).length > 20).length / ss.length : 0;
    add(rd, longShare <= 0.25 ? GOOD : longShare <= 0.3 ? OK : BAD, "Sentence length",
      `${Math.round(longShare * 100)}% of sentences have more than 20 words (keep it at or below 25%).`);
    const longParas = paras.filter((p) => words(p).length > 150);
    add(rd, longParas.length ? BAD : GOOD, "Paragraph length",
      longParas.length ? `${longParas.length} paragraph(s) over 150 words.` : "No paragraph is longer than 150 words.");
    const chunks = clean.split(/<h[2-6]\b[^>]*>[\s\S]*?<\/h[2-6]>/i).map(text);
    const longChunks = chunks.filter((c) => words(c).length > 300);
    add(rd, longChunks.length ? OK : GOOD, "Subheading distribution", longChunks.length
      ? `${longChunks.length} section(s) over 300 words without a subheading.` : "No section runs longer than 300 words without a subheading.");
    const passive = ss.length ? ss.filter((s) => PASSIVE.test(s)).length / ss.length : 0;
    add(rd, passive <= 0.10 ? GOOD : passive <= 0.15 ? OK : BAD, "Passive voice",
      `${Math.round(passive * 100)}% of sentences use the passive voice (keep it at or below 10%).`);
    const trans = ss.length ? ss.filter((s) => TW.test(s)).length / ss.length : 0;
    add(rd, trans >= 0.3 ? GOOD : trans >= 0.2 ? OK : BAD, "Transition words",
      `${Math.round(trans * 100)}% of sentences contain a transition word (aim for at least 30%).`);
    const firsts = ss.map((s) => s.split(" ")[0].toLowerCase());
    let run = 1, best = 1;
    for (let i = 1; i < firsts.length; i++) { run = firsts[i] === firsts[i - 1] ? run + 1 : 1; best = Math.max(best, run); }
    add(rd, best < 3 ? GOOD : BAD, "Consecutive sentences",
      best < 3 ? "Sentences start with varied words." : `${best} sentences in a row start with the same word.`);
    const fre = flesch(prose);
    add(rd, fre >= 60 ? GOOD : fre >= 50 ? OK : BAD, "Flesch reading ease", `Score ${fre} (60 or more is easy to read).`);

    const verdict = (g) => !g.some((c) => c.status === BAD) && g.filter((c) => c.status === OK).length <= 2 ? "Good"
      : !g.some((c) => c.status === BAD) ? "OK" : "Needs improvement";
    return { keyphrase: kw, seo, readability: rd, seoVerdict: verdict(seo), readabilityVerdict: verdict(rd),
      preview: { title: seoTitle, url, description: metaDescription }, stats: { words: nWords, keyphraseCount: count } };
  }

  const DOT = { good: "🟢", ok: "🟠", bad: "🔴" };
  const VERDICT_DOT = { Good: "🟢", OK: "🟠", "Needs improvement": "🔴" };
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  /** Same plain-text report the blog bot writes into the post's "SEO analysis" field. */
  function formatReport(rep, now = new Date()) {
    const d = `${String(now.getDate()).padStart(2, "0")} ${MONTHS[now.getMonth()]} ${now.getFullYear()}`;
    const order = { bad: 0, ok: 1, good: 2 };
    const lines = [`Checked ${d} · SEO: ${rep.seoVerdict} · Readability: ${rep.readabilityVerdict}`,
      `Focus keyphrase: ${rep.keyphrase || "(not set)"}`, "", "GOOGLE PREVIEW", rep.preview.title, rep.preview.url,
      rep.preview.description, "", "SEO"];
    [...rep.seo].sort((a, b) => order[a.status] - order[b.status]).forEach((c) => lines.push(`${DOT[c.status]} ${c.label}: ${c.message}`));
    lines.push("", "READABILITY");
    [...rep.readability].sort((a, b) => order[a.status] - order[b.status]).forEach((c) => lines.push(`${DOT[c.status]} ${c.label}: ${c.message}`));
    return lines.join("\n");
  }

  const api = { analyse, formatReport, flesch, text, sentences, mostlyHas, PASSIVE, TW, GOOD, OK, BAD, DOT, VERDICT_DOT };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.DPSEO = api;
})(this);
